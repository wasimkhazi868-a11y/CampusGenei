import { NextResponse } from "next/server";
import {
  attachBrowserCookieHeader,
  forbiddenOriginResponse,
  getAuthSessionFromRequest,
  getBrowserIdFromRequest,
  resolveOrCreateBrowserId,
  unauthorizedResponse,
  verifySameOriginRequest,
} from "@/lib/auth";
import {
  claimLegacySessionIfUnowned,
  serializeStoredMessage,
} from "@/lib/conversations";
import { SERVER_MESSAGES, UI_MESSAGES, normalizeLanguage } from "@/lib/i18n";
import {
  getConversationsCollection,
  getMessagesCollection,
  getMongoConfigStatus,
} from "@/lib/mongodb";
import { SESSION_HEADER_NAME, normalizeSessionId } from "@/lib/session";

const MAX_HISTORY_MESSAGES = 200;

export async function GET(request: Request) {
  const language = normalizeLanguage(request.headers.get("x-language"));
  const msg = SERVER_MESSAGES[language];

  const authSession = getAuthSessionFromRequest(request);
  if (!authSession) {
    return unauthorizedResponse(msg.authSignInRequiredHistory);
  }

  const { browserId, setCookieHeader } = resolveOrCreateBrowserId(request);

  const sessionId = normalizeSessionId(
    request.headers.get(SESSION_HEADER_NAME)
  );

  if (!sessionId) {
    return attachBrowserCookieHeader(
      NextResponse.json({ error: msg.chatSessionInvalid }, { status: 400 }),
      setCookieHeader
    );
  }

  const configStatus = getMongoConfigStatus();
  if (configStatus !== "valid") {
    console.error(`[/api/messages GET] History storage unavailable (${configStatus}).`);
    return attachBrowserCookieHeader(
      NextResponse.json(
        {
          error: msg.chatHistoryReadFailed,
          configured: false,
        },
        { status: 503 }
      ),
      setCookieHeader
    );
  }

  try {
    const conversationsCol = await getConversationsCollection();
    const existing = await conversationsCol.findOne(
      { sessionId: { $eq: sessionId } },
      { projection: { _id: 0, browserId: 1 } }
    );

    if (existing && existing.browserId !== browserId) {
      return NextResponse.json(
        { error: msg.conversationForbidden, code: "CONVERSATION_FORBIDDEN" },
        { status: 403 }
      );
    }

    if (!existing) {
      await claimLegacySessionIfUnowned(
        sessionId,
        browserId,
        UI_MESSAGES[language].nav.untitledChat
      );
    }

    const collection = await getMessagesCollection();
    const docs = await collection
      .find(
        {
          sessionId: { $eq: sessionId },
          $or: [
            { browserId: { $eq: browserId } },
            { browserId: { $exists: false } },
          ],
        },
        {
          projection: {
            _id: 1,
            role: 1,
            text: 1,
            sources: 1,
            timestamp: 1,
            variant: 1,
            isSample: 1,
          },
        }
      )
      .sort({ timestamp: 1 })
      .limit(MAX_HISTORY_MESSAGES)
      .toArray();

    return attachBrowserCookieHeader(
      NextResponse.json(
        {
          messages: docs.map(serializeStoredMessage),
          configured: true,
        },
        { headers: { "Cache-Control": "no-store" } }
      ),
      setCookieHeader
    );
  } catch (error) {
    console.error("[/api/messages GET] History read failed:", error);
    return attachBrowserCookieHeader(
      NextResponse.json(
        {
          error: msg.chatHistoryReadFailed,
        },
        { status: 503 }
      ),
      setCookieHeader
    );
  }
}

export async function DELETE(request: Request) {
  const language = normalizeLanguage(request.headers.get("x-language"));
  const msg = SERVER_MESSAGES[language];

  if (!verifySameOriginRequest(request)) {
    return forbiddenOriginResponse(msg.originInvalid);
  }

  const authSession = getAuthSessionFromRequest(request);
  if (!authSession) {
    return unauthorizedResponse(msg.authSignInRequiredHistory);
  }

  const browserId = getBrowserIdFromRequest(request);
  if (!browserId) {
    return NextResponse.json(
      { error: msg.conversationForbidden },
      { status: 403 }
    );
  }

  const sessionId = normalizeSessionId(
    request.headers.get(SESSION_HEADER_NAME)
  );

  if (!sessionId) {
    return NextResponse.json(
      { error: msg.chatSessionInvalid },
      { status: 400 }
    );
  }

  if (getMongoConfigStatus() !== "valid") {
    return NextResponse.json({ deletedCount: 0, configured: false });
  }

  try {
    const conversationsCol = await getConversationsCollection();
    const existing = await conversationsCol.findOne(
      { sessionId: { $eq: sessionId } },
      { projection: { _id: 0, browserId: 1 } }
    );

    if (existing && existing.browserId !== browserId) {
      return NextResponse.json(
        { error: msg.conversationForbidden },
        { status: 403 }
      );
    }

    await conversationsCol.deleteOne({
      sessionId: { $eq: sessionId },
      browserId: { $eq: browserId },
    });

    const collection = await getMessagesCollection();
    const result = await collection.deleteMany({
      sessionId: { $eq: sessionId },
      $or: [
        { browserId: { $eq: browserId } },
        { browserId: { $exists: false } },
      ],
    });
    return NextResponse.json({
      deletedCount: result.deletedCount,
      configured: true,
    });
  } catch (error) {
    console.error("[/api/messages DELETE] History delete failed:", error);
    return NextResponse.json(
      { error: msg.chatHistoryDeleteFailed },
      { status: 503 }
    );
  }
}
