import { prisma } from "@/lib/prisma";
import { OWNER_ID, checkCredentials } from "@/lib/credentials";
import { verifyPassword } from "@/lib/password";

export interface LoginUser {
  userId: string;
  username: string;
}

/** Хеш для вирівнювання часу, коли такого користувача нема (щоб відповідь не видавала, чи існує логін). */
const DUMMY_HASH = "scrypt$00000000000000000000000000000000$" + "0".repeat(128);

export const normalizeUsername = (s: string) => s.trim().toLowerCase();

/** Спершу власник із env, потім користувачі з БД (логін без урахування регістру). */
export async function authenticate(username: string, password: string): Promise<LoginUser | null> {
  if (checkCredentials(username, password)) return { userId: OWNER_ID, username: "athlete" };
  const row = await prisma.appUser.findUnique({ where: { username: normalizeUsername(username) } });
  const ok = verifyPassword(password, row?.passwordHash ?? DUMMY_HASH);
  return row && ok ? { userId: row.id, username: row.username } : null;
}
