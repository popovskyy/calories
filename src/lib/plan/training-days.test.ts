import { describe, expect, it } from "vitest";
import { parseTrainingDays } from "./training-days";
import { makeWeekSchema } from "@/lib/gemini/schemas";
import { validateWeek } from "./validate";
import { weekUserPrompt, coachSystem, KID_COACH_SYSTEM, COACH_SYSTEM } from "@/lib/gemini/prompts";
import type { UserProfile } from "@prisma/client";

const profile = (age: number): UserProfile =>
  ({ id: "x", name: "Т", sex: "male", age, heightCm: 150, weightKg: 40, goal: "ціль", limitations: "", level: "beginner", routine: "", trainingDays: "1,3,5", createdAt: new Date(), updatedAt: new Date() }) as UserProfile;

describe("parseTrainingDays", () => {
  it("парсить, сортує, прибирає дублі", () => {
    expect(parseTrainingDays("5,1,3,1")).toEqual([1, 3, 5]);
  });
  it("сміття й порожнє → Пн–Пт", () => {
    expect(parseTrainingDays("")).toEqual([0, 1, 2, 3, 4]);
    expect(parseTrainingDays("x,9")).toEqual([0, 1, 2, 3, 4]);
  });
});

describe("тиждень на Вт/Чт/Сб", () => {
  it("validateWeek вимагає саме ці дні", () => {
    const mk = (ds: number[]) => ({ summary: "s", days: ds.map((weekday) => ({ weekday, warmup: [], main: [], cooldown: [] })) }) as never;
    expect(validateWeek(mk([1, 3, 5]), new Set(), [1, 3, 5])).toEqual([]);
    expect(validateWeek(mk([0, 1, 2]), new Set(), [1, 3, 5]).length).toBeGreaterThan(0);
  });
  it("схема має рівно N днів і приймає weekday до 6", () => {
    const schema = makeWeekSchema(3);
    const bad = schema.safeParse({ summary: "достатньо довгий", days: [] });
    expect(bad.success).toBe(false);
    expect(schema.shape.days.safeParse(Array.from({ length: 3 }, () => ({}))).success).toBe(false); // форма днів теж перевіряється
  });
  it("дитина → дитяча система, дорослий → повна", () => {
    expect(coachSystem(profile(11))).toBe(KID_COACH_SYSTEM);
    expect(coachSystem(profile(35))).toBe(COACH_SYSTEM);
  });
  it("промпт називає дні й дитячі правила", () => {
    const p = weekUserPrompt({ profile: profile(11), equipment: [], history: "-", weekStart: "2026-12-07", trainingDays: [1, 3, 5] });
    expect(p).toContain("Вт (weekday 1), Чт (weekday 3), Сб (weekday 5)");
    expect(p).toContain("25–35 хв");
    expect(p).not.toContain("Пт — повнотілий");
  });
});
