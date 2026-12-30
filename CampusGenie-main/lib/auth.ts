import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "crypto";
import { NextResponse } from "next/server";
import { normalizeSessionId } from "./session";

export const AUTH_COOKIE_NAME = "cg_session";
export const BROWSER_COOKIE_NAME = "cg_browser";
export const AUTH_CSRF_HEADER = "x-requested-with";
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours
const BROWSER_TTL_SECONDS = 60 * 60 * 24 * 365; // 1 year
const BROWSER_REFRESH_THRESHOLD_SECONDS = 60 * 60 * 24 * 180; // Refresh if < 180 days left

interface SessionPayload {
  v: 1;
  email: string;
  iat: number;
  exp: number;
}

export interface AuthSession {
  email: string;
  exp: number;
}

const globalForAuth = globalThis as typeof globalThis & {
  __campusGenieFallbackSessionSecret?: string;
};

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length > 0) {
    return configured;
  }

  if (!globalForAuth.__campusGenieFallbackSessionSecret) {
    globalForAuth.__campusGenieFallbackSessionSecret =
      randomBytes(32).toString("hex");
  }

  return globalForAuth.__campusGenieFallbackSessionSecret;
}

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function safeEqualText(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

export function getDemoCredentialsConfig(): {
  email: string;
  password: string;
} | null {
  const email = process.env.DEMO_EMAIL?.trim().toLowerCase() ?? "";
  const password = process.env.DEMO_PASSWORD?.trim() ?? "";

  if (!email || !password) {
    return null;
  }

  return { email, password };
}

export function verifyDemoCredentials(
  emailInput: unknown,
  passwordInput: unknown
):
  | { ok: true; email: string }
  | { ok: false; reason: "not_configured" | "invalid" } {
  const config = getDemoCredentialsConfig();
  if (!config) {
    return { ok: false, reason: "not_configured" };
  }

  const normalizedEmail =
    typeof emailInput === "string" ? emailInput.trim().toLowerCase() : "";
  const rawPassword = typeof passwordInput === "string" ? passwordInput : "";

  if (!normalizedEmail || !rawPassword) {
    return { ok: false, reason: "invalid" };
  }

  const emailMatches = safeEqualText(normalizedEmail, config.email);
  const passwordMatches = safeEqualText(rawPassword, config.password);

  if (!emailMatches || !passwordMatches) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true, email: config.email };
}

function signEncodedPayload(encodedPayload: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(encodedPayload, "utf8")
    .digest("base64url");
}

export function createSignedSessionToken(email: string): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    v: 1,
    email: email.trim().toLowerCase(),
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = signEncodedPayload(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifySignedSessionToken(token: string): AuthSession | null {
  if (!token || typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = signEncodedPayload(encodedPayload);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  let parsed: unknown;
  try {
    const rawJson = Buffer.from(encodedPayload, "base64url").toString("utf8");
    parsed = JSON.parse(rawJson);
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null) return null;
  const candidate = parsed as Partial<SessionPayload>;

  if (
    candidate.v !== 1 ||
    typeof candidate.email !== "string" ||
    typeof candidate.exp !== "number" ||
    !Number.isFinite(candidate.exp)
  ) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (candidate.exp <= nowSec) {
    return null;
  }

  // Ensure token still corresponds to the single configured demo account
  const config = getDemoCredentialsConfig();
  if (!config || !safeEqualText(candidate.email.trim().toLowerCase(), config.email)) {
    return null;
  }

  return {
    email: config.email,
    exp: candidate.exp,
  };
}

function parseCookieHeader(
  cookieHeader: string | null
): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;

  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) continue;
    const name = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!name) continue;
    try {
      map[name] = decodeURIComponent(rawValue);
    } catch {
      map[name] = rawValue;
    }
  }

  return map;
}

export function getAuthSessionFromRequest(
  request: Request
): AuthSession | null {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const token = cookies[AUTH_COOKIE_NAME];
  if (!token) return null;
  return verifySignedSessionToken(token);
}

export function buildAuthSetCookieHeader(token: string): string {
  return `${AUTH_COOKIE_NAME}=${encodeURIComponent(
    token
  )}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function buildAuthClearCookieHeader(): string {
  return `${AUTH_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
}

interface BrowserPayload {
  v: 1;
  bid: string;
  iat: number;
  exp: number;
}

export function createSignedBrowserToken(browserId: string): string {
  const normalized = normalizeSessionId(browserId);
  if (!normalized) {
    throw new Error("Invalid browser ID");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: BrowserPayload = {
    v: 1,
    bid: normalized,
    iat: nowSec,
    exp: nowSec + BROWSER_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = signEncodedPayload(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

function verifySignedBrowserTokenWithExpiry(
  token: string
): { browserId: string; exp: number } | null {
  if (!token || typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = signEncodedPayload(encodedPayload);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  let parsed: unknown;
  try {
    const rawJson = Buffer.from(encodedPayload, "base64url").toString("utf8");
    parsed = JSON.parse(rawJson);
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null) return null;
  const candidate = parsed as Partial<BrowserPayload>;

  if (
    candidate.v !== 1 ||
    typeof candidate.bid !== "string" ||
    typeof candidate.exp !== "number" ||
    !Number.isFinite(candidate.exp)
  ) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (candidate.exp <= nowSec) {
    return null;
  }

  const normalizedId = normalizeSessionId(candidate.bid);
  if (!normalizedId) return null;

  return {
    browserId: normalizedId,
    exp: candidate.exp,
  };
}

export function verifySignedBrowserToken(token: string): string | null {
  return verifySignedBrowserTokenWithExpiry(token)?.browserId ?? null;
}

export function getBrowserIdFromRequest(request: Request): string | null {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const token = cookies[BROWSER_COOKIE_NAME];
  if (!token) return null;
  return verifySignedBrowserToken(token);
}

export function buildBrowserSetCookieHeader(token: string): string {
  return `${BROWSER_COOKIE_NAME}=${encodeURIComponent(
    token
  )}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${BROWSER_TTL_SECONDS}`;
}

export function resolveOrCreateBrowserId(request: Request): {
  browserId: string;
  setCookieHeader?: string;
} {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const existingToken = cookies[BROWSER_COOKIE_NAME];
  if (existingToken) {
    const verified = verifySignedBrowserTokenWithExpiry(existingToken);
    if (verified) {
      const nowSec = Math.floor(Date.now() / 1000);
      if (verified.exp - nowSec < BROWSER_REFRESH_THRESHOLD_SECONDS) {
        return {
          browserId: verified.browserId,
          setCookieHeader: buildBrowserSetCookieHeader(
            createSignedBrowserToken(verified.browserId)
          ),
        };
      }
      return { browserId: verified.browserId };
    }
  }

  const freshId = randomUUID().toLowerCase();
  const signedToken = createSignedBrowserToken(freshId);
  return {
    browserId: freshId,
    setCookieHeader: buildBrowserSetCookieHeader(signedToken),
  };
}

export function attachBrowserCookieHeader(
  response: NextResponse,
  setCookieHeader?: string
): NextResponse {
  if (setCookieHeader) {
    response.headers.append("Set-Cookie", setCookieHeader);
  }
  return response;
}

export function verifySameOriginRequest(request: Request): boolean {
  const rawHost =
    request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const expectedHost = rawHost.split(",")[0]?.trim().toLowerCase();

  const origin = request.headers.get("origin")?.trim();
  if (origin) {
    if (!expectedHost) return false;
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return originHost === expectedHost;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer")?.trim();
  if (referer && expectedHost) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      if (refererHost === expectedHost) return true;
    } catch {
      return false;
    }
  }

  const requestedWith = request.headers.get(AUTH_CSRF_HEADER)?.trim().toLowerCase();
  return requestedWith === "xmlhttprequest";
}

export function unauthorizedResponse(
  message = "Please sign in to continue."
): NextResponse {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function forbiddenOriginResponse(
  message = "Request origin could not be verified. Refresh and try again."
): NextResponse {
  return NextResponse.json({ error: message }, { status: 403 });
}

function getSealKey(): Buffer {
  return createHash("sha256")
    .update(`quiz-seal:${getSessionSecret()}`, "utf8")
    .digest();
}

export function sealServerPayload<T>(
  payload: T,
  ttlSeconds = 60 * 60 * 2
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const envelope = JSON.stringify({ exp, data: payload });
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getSealKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(envelope, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function unsealServerPayload<T>(token: string): T | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const iv = Buffer.from(parts[0], "base64url");
    const tag = Buffer.from(parts[1], "base64url");
    const encrypted = Buffer.from(parts[2], "base64url");
    if (iv.length !== 12 || tag.length !== 16 || encrypted.length === 0) {
      return null;
    }

    const decipher = createDecipheriv("aes-256-gcm", getSealKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");

    const parsed = JSON.parse(decrypted) as { exp?: unknown; data?: T };
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      typeof parsed?.exp !== "number" ||
      parsed.exp <= nowSec ||
      parsed.data === undefined
    ) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}
