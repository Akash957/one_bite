import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { hash as argonHash, verify as argonVerify } from "@node-rs/argon2";

const derive = promisify(scrypt);

// OWASP second recommended Argon2id profile: 19 MiB memory, 2 iterations.
const ARGON_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
  saltLen: 16,
} as const;

export async function hashPassword(password: string) {
  return argonHash(password, ARGON_OPTIONS);
}

export function isArgon2Hash(stored: string) {
  return stored.startsWith("$argon2id$");
}

export function needsRehash(stored: string) {
  return !isArgon2Hash(stored);
}

export async function checkPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  try {
    if (isArgon2Hash(stored)) return await argonVerify(stored, password);
    // Legacy scrypt format "<saltHex>.<keyHex>" — still accepted so existing
    // administrator passwords keep working; login upgrades them to Argon2id.
    const [salt, hex] = stored.split(".");
    if (!salt || !hex) return false;
    const key = (await derive(password, salt, 64)) as Buffer;
    const expected = Buffer.from(hex, "hex");
    return key.length === expected.length && timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}

// Precomputed Argon2id hash of a throwaway value. Used when an account does
// not exist so login timing does not reveal whether the email is registered.
export const dummyPasswordHash =
  "$argon2id$v=19$m=19456,t=2,p=1$IGw8LCnsr4vbToE2Tdumzg$klapIA6UByld1FLEgQNvG3LnPOXRtYBNO3gzOof6R2Q";
