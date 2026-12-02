import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handle, json, readJson } from "@/lib/http";
import { getProfile } from "@/lib/plan/service";
import { toProfileDTO } from "@/lib/plan/serialize";

const body = z.object({
  name: z.string().trim().min(1).max(40),
  sex: z.enum(["male", "female"]),
  age: z.number().int().min(6).max(90),
  heightCm: z.number().int().min(90).max(230),
  weightKg: z.number().min(15).max(250),
  goal: z.string().trim().min(3).max(300),
  limitations: z.string().trim().max(400),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  routine: z.string().trim().max(400),
  trainingDays: z
    .array(z.number().int().min(0).max(6))
    .min(1, "Оберіть хоча б один день занять")
    .max(7)
    .transform((d) => [...new Set(d)].sort((a, b) => a - b)),
});

export async function GET() {
  return handle(async (userId) => json({ profile: toProfileDTO(await getProfile(userId)) }));
}

export async function PUT(req: Request) {
  return handle(async (userId) => {
    const data = body.parse(await readJson(req));
    const saved = await prisma.userProfile.upsert({
      where: { id: userId },
      update: { ...data, trainingDays: data.trainingDays.join(",") },
      create: { id: userId, ...data, trainingDays: data.trainingDays.join(",") },
    });
    return json({ profile: toProfileDTO(saved) });
  });
}
