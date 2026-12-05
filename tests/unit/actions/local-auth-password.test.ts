import bcrypt from "bcryptjs";
import { expect, it, vi } from "vitest";
import { hashNewPassword, verifyPassword } from "@/lib/auth/password";
import { isPasswordPolicySatisfied } from "@/lib/config/auth-config";

it("accepts 72 UTF-8 bytes and rejects byte 73 before bcrypt", async () => {
  const limit = `Aa1!${"中".repeat(22)}ab`;
  expect(Buffer.byteLength(limit, "utf8")).toBe(72);
  expect(isPasswordPolicySatisfied(limit)).toBe(true);
  expect(isPasswordPolicySatisfied(`${limit}z`)).toBe(false);
  expect(await verifyPassword(limit, await hashNewPassword(limit))).toBe(true);
  await expect(hashNewPassword(`${limit}z`)).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
});

it("keeps historic bcrypt prefixes and truncation compatible during login", async () => {
  const password = `Aa1!${"界".repeat(24)}suffix`;
  const hash = await bcrypt.hash(password, 4);
  for (const prefix of ["2a", "2b", "2y"])
    expect(await verifyPassword(password, hash.replace("2b", prefix))).toBe(true);
});

it("does one bcrypt comparison for an absent password and always rejects it", async () => {
  const compare = vi.spyOn(bcrypt, "compare").mockImplementationOnce(async () => true);
  try {
    expect(await verifyPassword("Aa1!example", null)).toBe(false);
    expect(compare).toHaveBeenCalledOnce();
  } finally {
    compare.mockRestore();
  }
});
