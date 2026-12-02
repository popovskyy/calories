import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Хеш пароля для користувачів у БД: `scrypt$<salt hex>$<hash hex>` (N=16384, r=8, p=1 — дефолти node, 64 байти).
 * Єдиний власник із env (TRAINER_*) хешу не має — див. credentials.ts.
 */
const KEYLEN = 64;

export function hashPassword(password: string, salt: Buffer = randomBytes(16)): string {
  return `scrypt$${salt.toString("hex")}$${scryptSync(password, salt, KEYLEN).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  if (expected.length !== KEYLEN) return false;
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), KEYLEN);
  return timingSafeEqual(actual, expected);
}
