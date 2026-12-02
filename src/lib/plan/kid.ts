/** Діти й підлітки до 16 років тренуються за спрощеною системою: коротко, просто, без великих ваг. */
export const KID_MAX_AGE = 15;

export const isKid = (age: number): boolean => age <= KID_MAX_AGE;
