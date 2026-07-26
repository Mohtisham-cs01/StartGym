import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Crypto from 'expo-crypto';

const PIN_HASH_KEY = 'liftdesk_pin_hash';
const PIN_SALT_KEY = 'liftdesk_pin_salt';
const LOCKOUT_KEY = 'liftdesk_pin_lockout';

const MAX_ATTEMPTS_BEFORE_LOCKOUT = 5;
const LOCKOUT_DURATION_MS = 30 * 1000; // 30s, doubles per repeated lockout

interface LockoutState {
  failedAttempts: number;
  lockedUntil: number | null; // epoch ms
}

async function readLockoutState(): Promise<LockoutState> {
  const raw = await SecureStore.getItemAsync(LOCKOUT_KEY);
  if (!raw) return { failedAttempts: 0, lockedUntil: null };
  try {
    return JSON.parse(raw) as LockoutState;
  } catch {
    return { failedAttempts: 0, lockedUntil: null };
  }
}

async function writeLockoutState(state: LockoutState): Promise<void> {
  await SecureStore.setItemAsync(LOCKOUT_KEY, JSON.stringify(state));
}

function randomSalt(): string {
  const bytes = Crypto.getRandomBytes(16);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPin(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

// Deliberately checked before ever locking the app: `settings.pinEnabled` is
// a normal DB column (restored by a backup/restore), but the actual PIN
// hash+salt live in SecureStore (device Keystore), which is intentionally
// NEVER included in a portable backup zip — shipping a PIN hash inside a
// shareable file would let anyone who gets the zip brute-force a 4-8 digit
// PIN offline. The unavoidable consequence is that `pinEnabled` and "a real
// hash exists" can disagree after a restore; callers must treat that as
// "no PIN", never as a permanent lockout.
export async function hasPin(): Promise<boolean> {
  const hash = await SecureStore.getItemAsync(PIN_HASH_KEY);
  return !!hash;
}

export async function setPin(pin: string): Promise<void> {
  const salt = randomSalt();
  const hash = await hashPin(pin, salt);
  await SecureStore.setItemAsync(PIN_SALT_KEY, salt);
  await SecureStore.setItemAsync(PIN_HASH_KEY, hash);
  // A new/changed PIN clears any prior lockout.
  await SecureStore.deleteItemAsync(LOCKOUT_KEY);
}

export interface VerifyPinResult {
  success: boolean;
  /** Set when locked out; caller should disable the PIN field until this passes. */
  lockedUntil?: number;
  /** Attempts remaining before the next lockout kicks in. */
  attemptsRemaining?: number;
}

// Verifies a PIN with a lockout that backs off exponentially (30s, 60s, 120s...)
// after every MAX_ATTEMPTS_BEFORE_LOCKOUT wrong guesses, to make a 4-8 digit
// PIN resistant to rapid brute-forcing from the unlock screen.
export async function verifyPin(pin: string): Promise<VerifyPinResult> {
  const lockout = await readLockoutState();
  if (lockout.lockedUntil && lockout.lockedUntil > Date.now()) {
    return { success: false, lockedUntil: lockout.lockedUntil };
  }

  const salt = await SecureStore.getItemAsync(PIN_SALT_KEY);
  const storedHash = await SecureStore.getItemAsync(PIN_HASH_KEY);
  const candidateHash = salt ? await hashPin(pin, salt) : null;
  const ok = !!storedHash && !!candidateHash && storedHash === candidateHash;

  if (ok) {
    await writeLockoutState({ failedAttempts: 0, lockedUntil: null });
    return { success: true };
  }

  const failedAttempts = lockout.failedAttempts + 1;
  if (failedAttempts >= MAX_ATTEMPTS_BEFORE_LOCKOUT) {
    const priorLockouts = Math.floor(failedAttempts / MAX_ATTEMPTS_BEFORE_LOCKOUT) - 1;
    const duration = LOCKOUT_DURATION_MS * 2 ** Math.max(0, priorLockouts);
    const lockedUntil = Date.now() + duration;
    await writeLockoutState({ failedAttempts, lockedUntil });
    return { success: false, lockedUntil };
  }

  await writeLockoutState({ failedAttempts, lockedUntil: null });
  return { success: false, attemptsRemaining: MAX_ATTEMPTS_BEFORE_LOCKOUT - failedAttempts };
}

export async function removePin(): Promise<void> {
  await SecureStore.deleteItemAsync(PIN_HASH_KEY);
  await SecureStore.deleteItemAsync(PIN_SALT_KEY);
  await SecureStore.deleteItemAsync(LOCKOUT_KEY);
}

export async function isBiometricAvailable(): Promise<boolean> {
  const compatible = await LocalAuthentication.hasHardwareAsync();
  const enrolled = await LocalAuthentication.isEnrolledAsync();
  return compatible && enrolled;
}

export async function authenticateWithBiometrics(): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Unlock LiftDesk',
    fallbackLabel: 'Use PIN',
  });
  return result.success;
}
