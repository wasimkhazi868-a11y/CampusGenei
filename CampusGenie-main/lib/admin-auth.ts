import { createHash, timingSafeEqual } from "crypto";

export const ADMIN_PASSWORD_HEADER = "x-admin-password";

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function getAdminPasswordConfig(): string | null {
  const raw = process.env.ADMIN_PASSWORD;
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function verifyAdminPassword(candidate: unknown): {
  ok: boolean;
  reason?: "not_configured" | "invalid";
} {
  const expected = getAdminPasswordConfig();
  if (!expected) {
    return { ok: false, reason: "not_configured" };
  }

  if (typeof candidate !== "string" || candidate.length === 0) {
    return { ok: false, reason: "invalid" };
  }

  const expectedHash = sha256(expected);
  const candidateHash = sha256(candidate);
  const matches = timingSafeEqual(expectedHash, candidateHash);

  return matches ? { ok: true } : { ok: false, reason: "invalid" };
}
