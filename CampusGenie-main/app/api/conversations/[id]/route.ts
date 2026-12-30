import { NextResponse } from "next/server";
import {
  forbiddenOriginResponse,
  getAuthSessionFromRequest,
  getBrowserIdFromRequest,
  unauthorizedResponse,
  verifySameOriginRequest,
} from "@/lib/auth";
import {
  serializeConversation,
  serializeStoredMessage,
} from "@/lib/conversations";
import { SERVER_MESSAGES, normalizeLanguage } from "@/lib/i18n";
import {
  getConversationsCollection,
  getMessagesCollection,
  getMongoConfigStatus,
} from "@/lib/mongodb";
import {
  normalizeConversationTitle,
  normalizeSessionId,
} from "@/lib/session";

const MAX_HISTORY_MESSAGES = 200;

interface RouteContext {
  params: Promise<{ id: string }>;
}

interface RenameRequestBody {
  title?: unknown;
}

export async function GET(request: Request, context: RouteContext) {
  const language = normalizeLanguage(request.headers.get("x-language"));
  const msg = SERVER_MESSAGES[language];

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

  const { id } = await context.params;
  const sessionId = normalizeSessionId(id);
  if (!sessionId) {
    return NextResponse.json(
      { error: msg.chatSessionInvalid },
      { status: 400 }
    );
  }

  if (getMongoConfigStatus() !== "valid") {
    return NextResponse.json(
      { error: msg.chatHistoryReadFailed, configured: false },
      { status: 503 }
    );
  }

  try {
    const conversationsCol = await getConversationsCollection();
    const conversation = await conversationsCol.findOne({
      sessionId: { $eq: sessionId },
      browserId: { $eq: browserId },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: msg.conversationNotFound },
        { status: 404 }
      );
    }

    const messagesCol = await getMessagesCollection();
    const docs = await messagesCol
      .find(
        {
          sessionId: { $eq: sessionId },
          $or: [{ browserId: { $eq: browserId } }, { browserId: { $exists: false } }],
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

    return NextResponse.json(
      {
        conversation: serializeConversation(conversation),
        messages: docs.map(serializeStoredMessage),
        configured: true,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[/api/conversations/[id] GET] Read failed:", error);
    return NextResponse.json(
      { error: msg.chatHistoryReadFailed },
      { status: 503 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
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

  const { id } = await context.params;
  const sessionId = normalizeSessionId(id);
  if (!sessionId) {
    return NextResponse.json(
      { error: msg.chatSessionInvalid },
      { status: 400 }
    );
  }

  let body: RenameRequestBody;
  try {
    body = (await request.json()) as RenameRequestBody;
  } catch {
    return NextResponse.json(
      { error: msg.conversationInvalidTitle },
      { status: 400 }
    );
  }

  const title = normalizeConversationTitle(body?.title);
  if (!title) {
    return NextResponse.json(
      { error: msg.conversationInvalidTitle },
      { status: 400 }
    );
  }

  if (getMongoConfigStatus() !== "valid") {
    return NextResponse.json(
      { error: msg.conversationRenameFailed, configured: false },
      { status: 503 }
    );
  }

  try {
    const conversationsCol = await getConversationsCollection();
    const updated = await conversationsCol.findOneAndUpdate(
      {
        sessionId: { $eq: sessionId },
        browserId: { $eq: browserId },
      },
      { $set: { title } },
      { returnDocument: "after" }
    );

    if (!updated) {
      return NextResponse.json(
        { error: msg.conversationNotFound },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      conversation: serializeConversation(updated),
    });
  } catch (error) {
    console.error("[/api/conversations/[id] PATCH] Rename failed:", error);
    return NextResponse.json(
      { error: msg.conversationRenameFailed },
      { status: 503 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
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

  const { id } = await context.params;
  const sessionId = normalizeSessionId(id);
  if (!sessionId) {
    return NextResponse.json(
      { error: msg.chatSessionInvalid },
      { status: 400 }
    );
  }

  if (getMongoConfigStatus() !== "valid") {
    return NextResponse.json(
      { error: msg.conversationDeleteFailed, configured: false },
      { status: 503 }
    );
  }

  try {
    const conversationsCol = await getConversationsCollection();
    const deleted = await conversationsCol.deleteOne({
      sessionId: { $eq: sessionId },
      browserId: { $eq: browserId },
    });

    if (deleted.deletedCount === 0) {
      return NextResponse.json(
        { error: msg.conversationNotFound },
        { status: 404 }
      );
    }

    const messagesCol = await getMessagesCollection();
    await messagesCol.deleteMany({ sessionId: { $eq: sessionId } });

    return NextResponse.json({
      ok: true,
      id: sessionId,
    });
  } catch (error) {
    console.error("[/api/conversations/[id] DELETE] Delete failed:", error);
    return NextResponse.json(
      { error: msg.conversationDeleteFailed },
      { status: 503 }
    );
  }
}
