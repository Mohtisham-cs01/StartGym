import { Platform } from 'react-native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];

// Wraps expo-auth-session's Google provider with this app's OAuth client
// config. The native Android flow uses PKCE (response_type=code +
// code_verifier), which needs no client secret — the secret kept in .env
// is intentionally never read anywhere in app code.
//
// Deliberately NOT overriding the native redirect URI here. Google's
// Android OAuth client validates the redirect against the app's actual
// package name (it expects `${applicationId}:/oauthredirect`, which is
// expo-auth-session's own default) — an arbitrary custom scheme like
// `liftdesk:/oauthredirect` gets rejected with "doesn't comply with
// Google's OAuth 2.0 policy". app.json's `scheme` array must include the
// package name so Android actually has an intent filter to catch it.
//
// We don't request offline access, so there's no refresh_token: once the
// access token expires, the user has to sign in again interactively. See
// DriveAuthError in driveApi.ts for how callers detect that and re-prompt.
// No iOS OAuth client has been created yet (only Android + Web). The
// library throws synchronously if `iosClientId` is missing on iOS, which
// would crash the whole Settings screen — so we pass the web client id as
// a harmless placeholder just to satisfy that check. It is NOT a working
// iOS sign-in config; BackupSettings hides the Drive buttons on iOS
// (see isGoogleDriveSupported) so this placeholder is never actually used
// to start a real sign-in.
export function useGoogleAuth() {
  return Google.useAuthRequest({
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    scopes: DRIVE_SCOPES,
    selectAccount: true,
  });
}

// Google Drive backup is only wired up for Android right now (no iOS OAuth
// client exists yet). Gate the UI on this instead of letting sign-in fail.
export const isGoogleDriveSupported = Platform.OS === 'android';

export type GoogleAuthResponse = ReturnType<typeof useGoogleAuth>[1];

// Pulls the access token out of a completed auth session, if any.
export function getAccessToken(response: GoogleAuthResponse): string | null {
  if (response?.type === 'success' && response.authentication?.accessToken) {
    return response.authentication.accessToken;
  }
  return null;
}
