/** Дні занять профілю: «0,2,4» → [0, 2, 4] (0 = Пн … 6 = Нд); сміття → Пн–Пт. */
export function parseTrainingDays(raw: string): number[] {
  const days = [...new Set(raw.split(",").map((x) => x.trim()).filter(Boolean).map(Number))]
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
    .sort((a, b) => a - b);
  return days.length ? days : [0, 1, 2, 3, 4];
}
