import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Google Drive backup is only wired up for Android right now (no iOS OAuth
// client exists yet). Gate the UI on this instead of letting sign-in fail.
export const isGoogleDriveSupported = Platform.OS === 'android';

// Fully separate from GoogleDriveService/BackupService/RestoreService — this
// file owns the entire lifecycle of the Google session and exposes nothing
// but connect()/disconnect()/isConnected()/getAccessToken()/getAccountInfo().
// Nothing outside this file ever touches the Google Sign-In SDK directly.
//
// Session model: unlike a hand-rolled browser-redirect OAuth flow (which
// this app used previously and which Google increasingly rejects for
// installed Android apps with "Custom URI scheme is not enabled for your
// Android client"), this uses Google Play Services' own native sign-in —
// there is no browser tab, no redirect URI, and therefore none of that
// class of error can occur. Play Services itself persists the signed-in
// account across app restarts and handles access-token refresh
// transparently; `connect()` is the only time the user ever sees an
// interactive sign-in sheet.
//
// IMPORTANT: the package is loaded lazily via require() below, never via a
// static top-level `import`. Its native module spec calls
// TurboModuleRegistry.getEnforcing(...) the instant it's evaluated — in
// Expo Go, or any build compiled before this package was added, that throws
// immediately at *import* time, before any of our own code runs. A static
// import at the top of this file would crash every screen that transitively
// imports GoogleAuthService (this previously took down the entire Settings
// tab). Loading it inside a try/catch, only when actually needed, means the
// rest of the app — including the rest of Settings — keeps working, and
// only Google Drive features themselves show a clear "requires a
// development build" message instead of a hard crash.
type GoogleSigninModule = typeof import('@react-native-google-signin/google-signin');

let googleSigninModule: GoogleSigninModule | null = null;
let unavailableReason: string | null = null;

function loadGoogleSignin(): GoogleSigninModule {
  if (googleSigninModule) return googleSigninModule;
  if (unavailableReason) throw new GoogleAuthError(unavailableReason);
  
  // Suppress React Native's console.error during require() - the module's own
  // spec file calls TurboModuleRegistry.getEnforcing which logs as ERROR before
  // we can catch it
  const originalError = console.error;
  console.error = (...args: any[]) => {
    // Only suppress the specific TurboModule error
    const msg = String(args[0]);
    if (msg.includes('RNGoogleSignin') || msg.includes('TurboModuleRegistry')) {
      return; // Silently ignore
    }
    originalError(...args);
  };
  
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    googleSigninModule = require('@react-native-google-signin/google-signin') as GoogleSigninModule;
    console.error = originalError; // Restore
    return googleSigninModule;
  } catch (error) {
    console.error = originalError; // Restore
    unavailableReason = 'Google Drive requires a custom development build of LiftDesk — it is not available in Expo Go.';
    // Don't log as error - this is expected in many scenarios
    console.debug('[GoogleAuth] Native module not available:', unavailableReason);
    throw new GoogleAuthError(unavailableReason);
  }
}

const CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID as string;
const SCOPES = ['https://www.googleapis.com/auth/drive.file', 'email', 'profile'];

const KEY_CONNECTED_AT = 'liftdesk_google_connected_at';

let configured = false;
function ensureConfigured(mod: GoogleSigninModule): void {
  if (configured) return;
  mod.GoogleSignin.configure({ webClientId: CLIENT_ID, scopes: SCOPES });
  configured = true;
}

export class GoogleAuthError extends Error {}

export interface GoogleAccountInfo {
  email: string | null;
  googleUserId: string | null;
  /** ISO 8601 — when connect() last succeeded. */
  connectedAt: string | null;
}

// One-time interactive sign-in — shows Google Play Services' own account
// picker/consent sheet. Everything after this is silent.
export async function connect(): Promise<void> {
  const { GoogleSignin, isSuccessResponse } = loadGoogleSignin();
  ensureConfigured(googleSigninModule!);

  const hasPlayServices = await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true }).catch(() => false);
  if (!hasPlayServices) {
    throw new GoogleAuthError('Google Play Services is required and was not found on this device.');
  }

  const response = await GoogleSignin.signIn();

  if (!isSuccessResponse(response)) {
    // response.type === 'cancelled'
    throw new GoogleAuthError('Sign-in was cancelled.');
  }

  await SecureStore.setItemAsync(KEY_CONNECTED_AT, new Date().toISOString());
}

// Revokes Drive access with Google and signs out locally. After this,
// isConnected() is false and getAccessToken() throws until connect() is
// called again.
export async function disconnect(): Promise<void> {
  try {
    const { GoogleSignin } = loadGoogleSignin();
    ensureConfigured(googleSigninModule!);
    await GoogleSignin.revokeAccess().catch(() => {});
    await GoogleSignin.signOut().catch(() => {});
  } catch {
    // Native module unavailable — nothing to sign out of.
  }
  await SecureStore.deleteItemAsync(KEY_CONNECTED_AT);
}

// Whether a Google session is on file — a fast, local, no-network check
// backed by Play Services' own cached account state. Never throws: if the
// native module isn't available, there's simply no session, which is
// exactly what `false` means to every caller.
export async function isConnected(): Promise<boolean> {
  try {
    const { GoogleSignin } = loadGoogleSignin();
    ensureConfigured(googleSigninModule!);
    return GoogleSignin.hasPreviousSignIn();
  } catch (error) {
    // Silently return false if module is unavailable - this is expected in Expo Go
    // and development builds without the native module
    console.debug('[GoogleAuth] Module unavailable, returning false for isConnected');
    return false;
  }
}

// Account label + connection metadata for display in Settings — never
// includes a token. Degrades to all-nulls (never throws) if the native
// module isn't available, matching isConnected()'s false in that case.
export async function getAccountInfo(): Promise<GoogleAccountInfo> {
  const connectedAt = await SecureStore.getItemAsync(KEY_CONNECTED_AT);
  try {
    const { GoogleSignin } = loadGoogleSignin();
    ensureConfigured(googleSigninModule!);
    const current = GoogleSignin.getCurrentUser();
    return { email: current?.user.email ?? null, googleUserId: current?.user.id ?? null, connectedAt };
  } catch (error) {
    // Silently return empty account info if module is unavailable
    console.debug('[GoogleAuth] Module unavailable, returning null account info');
    return { email: null, googleUserId: null, connectedAt: null };
  }
}

// Returns a currently-valid access token. Play Services handles refreshing
// the underlying credential transparently — this never shows UI as long as
// the session is still valid. Throws GoogleAuthError if there's no session,
// the native module isn't available, or Google access has been
// revoked/expired — callers (BackupService/RestoreService) should catch
// this specifically and prompt the user to reconnect, never surface it as a
// generic failure.
export async function getAccessToken(): Promise<string> {
  const { GoogleSignin } = loadGoogleSignin();
  ensureConfigured(googleSigninModule!);

  if (!GoogleSignin.hasPreviousSignIn()) {
    throw new GoogleAuthError('Not connected to Google Drive.');
  }

  try {
    // Restores the native session for this process — required after a cold
    // app start, cheap/idempotent otherwise.
    await GoogleSignin.signInSilently();
    const tokens = await GoogleSignin.getTokens();
    return tokens.accessToken;
  } catch {
    // The cached session itself is invalid — access was revoked
    // externally, or Play Services could not silently restore it. Sign out
    // locally so isConnected() correctly reports disconnected, then surface
    // a reconnect-specific error.
    await GoogleSignin.signOut().catch(() => {});
    await SecureStore.deleteItemAsync(KEY_CONNECTED_AT);
    throw new GoogleAuthError('Your Google session has expired. Please connect again.');
  }
}
