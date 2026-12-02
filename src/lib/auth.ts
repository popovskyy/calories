import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_DAYS, createSessionToken, readSessionToken, type SessionPayload } from "@/lib/session";

/**
 * Вхід (власник + користувачі з БД): застосунок публічний у мережі й смикає платний Gemini, тож без воріт
 * будь-хто міг би палити квоту й міняти дані. Перевірка облікових даних — у lib/credentials.ts.
 */

export async function startSession(user: SessionPayload): Promise<void> {
  const token = await createSessionToken(user);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/** Поточний користувач із cookie сесії (або null). */
export async function currentUser(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  return token ? readSessionToken(token) : null;
}

export async function isAuthenticated(): Promise<boolean> {
  return (await currentUser()) !== null;
}
