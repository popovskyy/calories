import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password", () => {
  it("hash → verify, різна сіль", () => {
    const a = hashPassword("pw");
    expect(verifyPassword("pw", a)).toBe(true);
    expect(verifyPassword("px", a)).toBe(false);
    expect(hashPassword("pw")).not.toBe(a);
  });
  it("зіпсований хеш не кидає, а відхиляє", () => {
    expect(verifyPassword("pw", "")).toBe(false);
    expect(verifyPassword("pw", "scrypt$zz$00")).toBe(false);
  });
});
