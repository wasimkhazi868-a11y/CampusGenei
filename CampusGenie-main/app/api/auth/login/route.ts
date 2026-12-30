import { NextResponse } from "next/server";
import {
  attachBrowserCookieHeader,
  buildAuthSetCookieHeader,
  createSignedSessionToken,
  forbiddenOriginResponse,
  resolveOrCreateBrowserId,
  verifyDemoCredentials,
  verifySameOriginRequest,
} from "@/lib/auth";
import { SERVER_MESSAGES, normalizeLanguage } from "@/lib/i18n";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

interface LoginBody {
  email?: unknown;
  password?: unknown;
  language?: unknown;
}

export async function POST(request: Request) {
  const headerLang = normalizeLanguage(request.headers.get("x-language"));

  if (!verifySameOriginRequest(request)) {
    return forbiddenOriginResponse(SERVER_MESSAGES[headerLang].originInvalid);
  }

  let body: LoginBody | null = null;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    body = null;
  }

  const language =
    body && body.language !== undefined
      ? normalizeLanguage(body.language)
      : headerLang;
  const msg = SERVER_MESSAGES[language];

  const limit = checkRateLimit(
    `auth-login-ip:${getClientIp(request)}`,
    12,
    5 * 60_000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: msg.authTooManyAttempts },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: msg.authMissingFields },
      { status: 400 }
    );
  }

  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { error: msg.authMissingFields },
      { status: 400 }
    );
  }

  if (email.length > 254 || password.length > 256) {
    return NextResponse.json(
      { error: msg.authInvalidCredentials },
      { status: 401 }
    );
  }

  const verification = verifyDemoCredentials(email, password);
  if (!verification.ok) {
    if (verification.reason === "not_configured") {
      console.error("[/api/auth/login] Demo login credentials are not configured.");
      return NextResponse.json(
        { error: msg.authUnavailable },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { error: msg.authInvalidCredentials },
      {
        status: 401,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  const token = createSignedSessionToken(verification.email);
  const { setCookieHeader: browserCookieHeader } =
    resolveOrCreateBrowserId(request);
  const response = NextResponse.json(
    {
      authenticated: true,
      email: verification.email,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
  response.headers.append("Set-Cookie", buildAuthSetCookieHeader(token));
  return attachBrowserCookieHeader(response, browserCookieHeader);
}
