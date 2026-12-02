import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AiError } from "@/lib/gemini/client";
import { currentUser } from "@/lib/auth";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/** Тіло запиту як JSON; зламаний JSON — це 400, а не внутрішня помилка (SyntaxError з іншого місця коду лишається 500 і логується). */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Некоректний JSON у запиті");
  }
}

export function json<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, { ...init, headers: { "Cache-Control": "no-store", ...init?.headers } });
}

/**
 * Обгортка route handler-а (передає userId із сесії): авторизація (другий рубіж після proxy.ts) + єдина
 * обробка помилок. Помилки валідації → 400, ШІ → статус із AiError, решта → 500
 * без витоку внутрішніх повідомлень.
 */
export async function handle(fn: (userId: string) => Promise<Response>, opts: { auth?: boolean } = {}): Promise<Response> {
  try {
    const user = await currentUser();
    if (opts.auth !== false && !user) {
      throw new HttpError(401, "Потрібен вхід");
    }
    return await fn(user?.userId ?? "");
  } catch (e) {
    if (e instanceof HttpError || e instanceof AiError) {
      return json({ error: e.message }, { status: e.status });
    }
    if (e instanceof ZodError) {
      const first = e.issues[0];
      const where = first?.path.length ? ` (${first.path.join(".")})` : "";
      return json({ error: `Некоректні дані${where}: ${first?.message ?? "перевірте поля"}` }, { status: 400 });
    }
    console.error("[api] unhandled:", e);
    return json({ error: "Внутрішня помилка сервера" }, { status: 500 });
  }
}
