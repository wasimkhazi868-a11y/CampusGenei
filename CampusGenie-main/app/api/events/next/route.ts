import { NextResponse } from "next/server";
import { getAuthSessionFromRequest, unauthorizedResponse } from "@/lib/auth";
import { getKolkataTodayDate, queryUpcomingEvents } from "@/lib/events";
import { SERVER_MESSAGES, normalizeLanguage } from "@/lib/i18n";
import { getMongoConfigStatus } from "@/lib/mongodb";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const language = normalizeLanguage(request.headers.get("x-language"));

  const authSession = getAuthSessionFromRequest(request);
  if (!authSession) {
    return unauthorizedResponse(SERVER_MESSAGES[language].authSignInRequiredChat);
  }

  const limit = checkRateLimit(
    `events-next:${getClientIp(request)}`,
    30,
    60_000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { event: null, today: getKolkataTodayDate(), configured: true },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const today = getKolkataTodayDate();
  if (getMongoConfigStatus() !== "valid") {
    return NextResponse.json(
      { event: null, today, configured: false },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const result = await queryUpcomingEvents({});
    const nextEvent = result.events[0] ?? null;
    return NextResponse.json(
      { event: nextEvent, today: result.today, configured: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.warn("[/api/events/next] Could not read upcoming event:", error);
    return NextResponse.json(
      { event: null, today, configured: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }
}
