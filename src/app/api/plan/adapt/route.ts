import { z } from "zod";
import { handle, json, readJson } from "@/lib/http";
import { adaptDay } from "@/lib/plan/service";

// Один день: ~15–20 с на виклик; із повтором — запас до 120 с.
export const maxDuration = 120;

const body = z.object({
  dayId: z.string().min(1).max(64),
  mode: z.enum(["fatigued", "short_time", "full_power"]),
  note: z.string().trim().max(300).optional(),
});

export async function POST(req: Request) {
  return handle(async (userId) => {
    const input = body.parse(await readJson(req));
    return json({ plan: await adaptDay({ userId, ...input }) });
  });
}
