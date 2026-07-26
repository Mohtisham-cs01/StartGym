import * as Application from 'expo-application';
import {
  AuthRequest, ResponseType, CodeChallengeMethod,
  exchangeCodeAsync, refreshAsync, revokeAsync, makeRedirectUri,
} from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

WebBrowser.maybeCompleteAuthSession();

// Google Drive backup is only wired up for Android right now (no iOS OAuth
// client exists yet). Gate the UI on this instead of letting sign-in fail.
export const isGoogleDriveSupported = Platform.OS === 'android';

// Fully separate from GoogleDriveService/BackupService/RestoreService — this
// file owns the entire lifecycle of the Google session (one-time interactive
// sign-in, secure persistence, silent refresh) and exposes nothing but
// connect()/disconnect()/isConnected()/getAccessToken()/getAccountInfo().
// Nothing outside this file ever touches expo-auth-session, SecureStore, or
// a raw token directly.
//
// Session model: Google issues a long-lived `refresh_token` alongside the
// first `access_token` when an installed-app (Android/iOS OAuth client, no
// client secret) authorization request includes `access_type=offline` +
// `prompt=consent`. That refresh_token is stored in SecureStore
// (Keystore-backed) and is what "being connected" actually means — the
// access_token itself is short-lived (~1hr) and is silently exchanged for a
// new one via the refresh_token whenever it's stale, with no browser/user
// interaction. The user only ever sees the interactive consent screen once,
// on connect() — every subsequent backup/restore calls getAccessToken(),
// which refreshes transparently.
//
// IMPORTANT — verification status: this refresh_token behavior is Google's
// documented behavior for installed-app OAuth clients (access_type=offline +
// prompt=consent), not something confirmed by a live test in this
// environment (no device/browser access here). See the masked diagnostic
// log in connect() below, which prints exactly which fields Google's token
// response actually contained (never the token values themselves) —
// checking that log on a real device is the way to confirm this for real.
const discovery = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
  userInfoEndpoint: 'https://openidconnect.googleapis.com/v1/userinfo',
};

const CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID as string;
// openid+email+profile are only used to label the connected account in
// Settings ("Account: owner@gmail.com") — Drive access itself only ever
// uses drive.file.
const SCOPES = ['https://www.googleapis.com/auth/drive.file', 'openid', 'email', 'profile'];

const KEY_REFRESH_TOKEN = 'liftdesk_google_refresh_token';
const KEY_ACCESS_TOKEN = 'liftdesk_google_access_token';
const KEY_ACCESS_EXPIRES_AT = 'liftdesk_google_access_expires_at';
const KEY_ACCOUNT_EMAIL = 'liftdesk_google_account_email';
const KEY_ACCOUNT_USER_ID = 'liftdesk_google_account_user_id';
const KEY_CONNECTED_AT = 'liftdesk_google_connected_at';

// A token refresh is attempted this many seconds before actual expiry, so a
// slow network call never races past the real expiry moment.
const REFRESH_SAFETY_MARGIN_SECONDS = 120;

export class GoogleAuthError extends Error {}

interface TokenState {
  refreshToken: string | null;
  accessToken: string | null;
  /** Epoch seconds. */
  accessExpiresAt: number;
}

export interface GoogleAccountInfo {
  email: string | null;
  googleUserId: string | null;
  /** ISO 8601 — when connect() last succeeded. */
  connectedAt: string | null;
}

// In-memory cache so repeated getAccessToken() calls within one app session
// don't hit SecureStore's (relatively slow, encrypted) storage every time.
// Loaded lazily on first use and kept in sync with every write.
let cache: TokenState | null = null;
let accountCache: GoogleAccountInfo | null = null;

async function loadState(): Promise<TokenState> {
  if (cache) return cache;
  const [refreshToken, accessToken, expiresRaw] = await Promise.all([
    SecureStore.getItemAsync(KEY_REFRESH_TOKEN),
    SecureStore.getItemAsync(KEY_ACCESS_TOKEN),
    SecureStore.getItemAsync(KEY_ACCESS_EXPIRES_AT),
  ]);
  cache = { refreshToken, accessToken, accessExpiresAt: expiresRaw ? Number(expiresRaw) : 0 };
  return cache;
}

async function saveState(state: TokenState): Promise<void> {
  cache = state;
  await Promise.all([
    state.refreshToken ? SecureStore.setItemAsync(KEY_REFRESH_TOKEN, state.refreshToken) : SecureStore.deleteItemAsync(KEY_REFRESH_TOKEN),
    state.accessToken ? SecureStore.setItemAsync(KEY_ACCESS_TOKEN, state.accessToken) : SecureStore.deleteItemAsync(KEY_ACCESS_TOKEN),
    state.accessExpiresAt ? SecureStore.setItemAsync(KEY_ACCESS_EXPIRES_AT, String(state.accessExpiresAt)) : SecureStore.deleteItemAsync(KEY_ACCESS_EXPIRES_AT),
  ]);
}

async function loadAccountInfo(): Promise<GoogleAccountInfo> {
  if (accountCache) return accountCache;
  const [email, googleUserId, connectedAt] = await Promise.all([
    SecureStore.getItemAsync(KEY_ACCOUNT_EMAIL),
    SecureStore.getItemAsync(KEY_ACCOUNT_USER_ID),
    SecureStore.getItemAsync(KEY_CONNECTED_AT),
  ]);
  accountCache = { email, googleUserId, connectedAt };
  return accountCache;
}

async function saveAccountInfo(info: GoogleAccountInfo): Promise<void> {
  accountCache = info;
  await Promise.all([
    info.email ? SecureStore.setItemAsync(KEY_ACCOUNT_EMAIL, info.email) : SecureStore.deleteItemAsync(KEY_ACCOUNT_EMAIL),
    info.googleUserId ? SecureStore.setItemAsync(KEY_ACCOUNT_USER_ID, info.googleUserId) : SecureStore.deleteItemAsync(KEY_ACCOUNT_USER_ID),
    info.connectedAt ? SecureStore.setItemAsync(KEY_CONNECTED_AT, info.connectedAt) : SecureStore.deleteItemAsync(KEY_CONNECTED_AT),
  ]);
}

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

async function buildRedirectUri(): Promise<string> {
  return makeRedirectUri({ native: `${Application.applicationId}:/oauthredirect` });
}

// Shows only the shape of a token response, never a usable value — safe to
// leave enabled in dev builds. `sk` = "starts-with/ends-with + length", e.g.
// "ya29****Ab12 (len 187)"; still enough to eyeball that a value looks like
// a real Google token vs. empty/undefined, without exposing anything
// someone could replay.
function maskToken(value: string | undefined | null): string {
  if (!value) return '(none)';
  if (value.length <= 8) return `(present, len ${value.length})`;
  return `${value.slice(0, 4)}****${value.slice(-4)} (len ${value.length})`;
}

function logTokenResponseShape(label: string, response: { accessToken?: string; refreshToken?: string; expiresIn?: number; scope?: string; idToken?: string }) {
  if (!__DEV__) return;
  console.log(`[GoogleAuthService] ${label} — response field presence (values masked):`, {
    accessToken: maskToken(response.accessToken),
    refreshToken: maskToken(response.refreshToken),
    idToken: maskToken(response.idToken),
    expiresIn: response.expiresIn ?? '(none)',
    scope: response.scope ?? '(none)',
  });
}

// One-time interactive sign-in. Always forces the Google consent screen
// (`prompt=consent`) so a refresh_token is issued even if the user had
// previously connected, disconnected, and is reconnecting — Google only
// issues a refresh_token by default on a user's very first consent for a
// given client, not on subsequent silent approvals.
export async function connect(): Promise<void> {
  const redirectUri = await buildRedirectUri();
  const request = new AuthRequest({
    clientId: CLIENT_ID,
    scopes: SCOPES,
    redirectUri,
    responseType: ResponseType.Code,
    usePKCE: true,
    codeChallengeMethod: CodeChallengeMethod.S256,
    extraParams: { access_type: 'offline', prompt: 'consent' },
  });

  const result = await request.promptAsync(discovery);

  if (result.type === 'cancel' || result.type === 'dismiss') {
    throw new GoogleAuthError('Sign-in was cancelled.');
  }
  if (result.type !== 'success' || !result.params?.code) {
    throw new GoogleAuthError('Google sign-in failed. Please try again.');
  }

  const tokenResponse = await exchangeCodeAsync(
    {
      clientId: CLIENT_ID,
      code: result.params.code,
      redirectUri,
      extraParams: { code_verifier: request.codeVerifier ?? '' },
    },
    discovery
  );

  // Dev-only, masked — the concrete way to confirm on a real device whether
  // Google actually returned a refresh_token for this client, instead of
  // taking the documentation's word for it. Check Metro logs after a
  // connect() attempt.
  logTokenResponseShape('connect() token exchange', tokenResponse);

  if (!tokenResponse.refreshToken) {
    // Documented fallback when Google doesn't grant offline access: fail
    // loudly and leave nothing persisted, rather than silently keeping a
    // short-lived access-token-only session that would quietly break the
    // "sign in once" promise a few minutes later with no explanation. The
    // user can simply try Connect again — prompt=consent makes this
    // reliable in practice, per Google's docs, though see the log above for
    // confirmation on this specific setup.
    throw new GoogleAuthError('Google did not grant offline access (no refresh token was returned). Please try connecting again.');
  }

  await saveState({
    refreshToken: tokenResponse.refreshToken,
    accessToken: tokenResponse.accessToken,
    accessExpiresAt: nowSeconds() + (tokenResponse.expiresIn ?? 3600),
  });

  // Best-effort — a failure fetching profile info should never fail the
  // connection itself, since Drive access doesn't depend on it. Only used
  // to label the account in Settings.
  try {
    const userInfoResponse = await fetch(discovery.userInfoEndpoint, {
      headers: { Authorization: `Bearer ${tokenResponse.accessToken}` },
    });
    if (userInfoResponse.ok) {
      const userInfo = await userInfoResponse.json();
      await saveAccountInfo({
        email: typeof userInfo.email === 'string' ? userInfo.email : null,
        googleUserId: typeof userInfo.sub === 'string' ? userInfo.sub : null,
        connectedAt: new Date().toISOString(),
      });
      return;
    }
  } catch {
    // fall through to the connectedAt-only save below
  }
  await saveAccountInfo({ email: null, googleUserId: null, connectedAt: new Date().toISOString() });
}

// Revokes the token with Google (best-effort — an offline revoke failure
// shouldn't prevent the local session from being cleared) and forgets all
// stored credentials, including account info. After this, isConnected() is
// false and getAccessToken() throws until connect() is called again.
export async function disconnect(): Promise<void> {
  const state = await loadState();
  const tokenToRevoke = state.refreshToken ?? state.accessToken;
  if (tokenToRevoke) {
    await revokeAsync({ clientId: CLIENT_ID, token: tokenToRevoke }, discovery).catch(() => {});
  }
  await saveState({ refreshToken: null, accessToken: null, accessExpiresAt: 0 });
  await saveAccountInfo({ email: null, googleUserId: null, connectedAt: null });
}

// Whether a Google session is on file — does not verify it's still valid
// with Google (that's only discoverable when actually using it via
// getAccessToken(), to avoid an extra network round-trip just to check).
export async function isConnected(): Promise<boolean> {
  const state = await loadState();
  return !!state.refreshToken;
}

// Account label + connection metadata for display in Settings — never
// includes a token. Returns nulls for fields that couldn't be fetched (e.g.
// the one-time userinfo call failed) even while genuinely connected.
export async function getAccountInfo(): Promise<GoogleAccountInfo> {
  return loadAccountInfo();
}

// Returns a currently-valid access token, refreshing silently via the stored
// refresh_token if the cached one is stale or missing. Throws GoogleAuthError
// if there's no session, or if the refresh_token itself has been revoked/
// expired — callers (BackupService/RestoreService) should catch this
// specifically and prompt the user to reconnect, never surface it as a
// generic failure.
export async function getAccessToken(): Promise<string> {
  const state = await loadState();
  if (!state.refreshToken) {
    throw new GoogleAuthError('Not connected to Google Drive.');
  }

  if (state.accessToken && state.accessExpiresAt - REFRESH_SAFETY_MARGIN_SECONDS > nowSeconds()) {
    return state.accessToken;
  }

  try {
    const refreshed = await refreshAsync({ clientId: CLIENT_ID, refreshToken: state.refreshToken }, discovery);
    logTokenResponseShape('getAccessToken() silent refresh', refreshed);
    await saveState({
      // Google does not always return a new refresh_token on refresh — keep
      // the existing one when it doesn't.
      refreshToken: refreshed.refreshToken ?? state.refreshToken,
      accessToken: refreshed.accessToken,
      accessExpiresAt: nowSeconds() + (refreshed.expiresIn ?? 3600),
    });
    return refreshed.accessToken;
  } catch {
    // The refresh_token itself is invalid — Google access was revoked
    // externally, or the token expired from long disuse. Clear local state
    // (including account info) so isConnected() correctly reports
    // disconnected, then surface a reconnect-specific error.
    await saveState({ refreshToken: null, accessToken: null, accessExpiresAt: 0 });
    await saveAccountInfo({ email: null, googleUserId: null, connectedAt: null });
    throw new GoogleAuthError('Your Google session has expired. Please connect again.');
  }
}
