import { NextResponse } from "next/server";
import {
  forbiddenOriginResponse,
  getAuthSessionFromRequest,
  unauthorizedResponse,
  unsealServerPayload,
  verifySameOriginRequest,
} from "@/lib/auth";
import { SERVER_MESSAGES, normalizeLanguage } from "@/lib/i18n";
import {
  gradeQuizSubmission,
  quizMessage,
  type SealedQuizPayload,
} from "@/lib/quiz";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const headerLanguage = normalizeLanguage(request.headers.get("x-language"));

  if (!verifySameOriginRequest(request)) {
    return forbiddenOriginResponse(SERVER_MESSAGES[headerLanguage].originInvalid);
  }

  const authSession = getAuthSessionFromRequest(request);
  if (!authSession) {
    return unauthorizedResponse(
      SERVER_MESSAGES[headerLanguage].authSignInRequiredQuiz
    );
  }

  const limit = checkRateLimit(
    `quiz-submit:${getClientIp(request)}`,
    20,
    60_000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: SERVER_MESSAGES[headerLanguage].quizRateLimit },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: SERVER_MESSAGES[headerLanguage].quizInvalidJsonBody },
      { status: 400 }
    );
  }

  const bodyObj =
    typeof rawBody === "object" && rawBody !== null
      ? (rawBody as Record<string, unknown>)
      : {};
  const bodyLang =
    bodyObj.language !== undefined
      ? normalizeLanguage(bodyObj.language)
      : headerLanguage;

  const quizToken =
    typeof bodyObj.quizToken === "string" ? bodyObj.quizToken.trim() : "";

  if (!quizToken) {
    return NextResponse.json(
      { error: quizMessage(bodyLang, "expiredQuiz") },
      { status: 400 }
    );
  }

  const sealed = unsealServerPayload<SealedQuizPayload>(quizToken);
  if (
    !sealed ||
    typeof sealed.email !== "string" ||
    sealed.email.trim().toLowerCase() !== authSession.email.trim().toLowerCase() ||
    !Array.isArray(sealed.questions)
  ) {
    return NextResponse.json(
      { error: quizMessage(bodyLang, "expiredQuiz") },
      { status: 400 }
    );
  }

  const graded = gradeQuizSubmission(sealed, bodyObj.answers, bodyLang);
  if (!graded.ok) {
    return NextResponse.json({ error: graded.error }, { status: 400 });
  }

  return NextResponse.json({ result: graded.result });
}
