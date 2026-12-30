import { NextResponse } from "next/server";
import {
  attachBrowserCookieHeader,
  getAuthSessionFromRequest,
  resolveOrCreateBrowserId,
  unauthorizedResponse,
} from "@/lib/auth";
import {
  claimLegacySessionIfUnowned,
  serializeConversation,
} from "@/lib/conversations";
import { SERVER_MESSAGES, UI_MESSAGES, normalizeLanguage } from "@/lib/i18n";
import { getConversationsCollection, getMongoConfigStatus } from "@/lib/mongodb";
import { LEGACY_SESSION_HEADER_NAME, normalizeSessionId } from "@/lib/session";

const MAX_CONVERSATIONS = 100;

export async function GET(request: Request) {
  const language = normalizeLanguage(request.headers.get("x-language"));
  const msg = SERVER_MESSAGES[language];

  const authSession = getAuthSessionFromRequest(request);
  if (!authSession) {
    return unauthorizedResponse(msg.authSignInRequiredHistory);
  }

  const { browserId, setCookieHeader } = resolveOrCreateBrowserId(request);

  const configStatus = getMongoConfigStatus();
  if (configStatus !== "valid") {
    return attachBrowserCookieHeader(
      NextResponse.json(
        {
          error: msg.chatHistoryReadFailed,
          configured: false,
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      ),
      setCookieHeader
    );
  }

  try {
    const legacySessionId = normalizeSessionId(
      request.headers.get(LEGACY_SESSION_HEADER_NAME)
    );
    if (legacySessionId) {
      await claimLegacySessionIfUnowned(
        legacySessionId,
        browserId,
        UI_MESSAGES[language].nav.untitledChat
      );
    }

    const conversationsCol = await getConversationsCollection();
    const docs = await conversationsCol
      .find(
        { browserId: { $eq: browserId } },
        {
          projection: {
            _id: 0,
            sessionId: 1,
            title: 1,
            createdAt: 1,
            updatedAt: 1,
            messageCount: 1,
          },
        }
      )
      .sort({ updatedAt: -1 })
      .limit(MAX_CONVERSATIONS)
      .toArray();

    return attachBrowserCookieHeader(
      NextResponse.json(
        {
          conversations: docs.map(serializeConversation),
          configured: true,
        },
        {
          status: 200,
          headers: { "Cache-Control": "no-store" },
        }
      ),
      setCookieHeader
    );
  } catch (error) {
    console.error("[/api/conversations GET] List failed:", error);
    return attachBrowserCookieHeader(
      NextResponse.json(
        { error: msg.chatHistoryReadFailed },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      ),
      setCookieHeader
    );
  }
}
