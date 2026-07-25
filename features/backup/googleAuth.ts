import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];

const REDIRECT_URI_OPTIONS = { native: 'liftdesk:/oauthredirect' };

// Wraps expo-auth-session's Google provider with this app's OAuth client
// config. The native Android flow uses PKCE (response_type=code +
// code_verifier), which needs no client secret — the secret kept in .env
// is intentionally never read anywhere in app code.
//
// We don't request offline access, so there's no refresh_token: once the
// access token expires, the user has to sign in again interactively. See
// DriveAuthError in driveApi.ts for how callers detect that and re-prompt.
export function useGoogleAuth() {
  return Google.useAuthRequest(
    {
      androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      scopes: DRIVE_SCOPES,
      selectAccount: true,
    },
    REDIRECT_URI_OPTIONS
  );
}

export type GoogleAuthResponse = ReturnType<typeof useGoogleAuth>[1];

// Pulls the access token out of a completed auth session, if any.
export function getAccessToken(response: GoogleAuthResponse): string | null {
  if (response?.type === 'success' && response.authentication?.accessToken) {
    return response.authentication.accessToken;
  }
  return null;
}
