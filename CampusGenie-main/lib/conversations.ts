import type { WithId } from "mongodb";
import {
  getConversationsCollection,
  getMessagesCollection,
  type StoredConversationDoc,
  type StoredMessageDoc,
} from "./mongodb";
import { buildConversationTitle } from "./session";
import type { ConversationSummary } from "./types";

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function serializeConversation(
  doc: Pick<
    StoredConversationDoc,
    "sessionId" | "title" | "createdAt" | "updatedAt" | "messageCount"
  >
): ConversationSummary {
  return {
    id: doc.sessionId,
    title: doc.title,
    createdAt: toIsoString(doc.createdAt),
    updatedAt: toIsoString(doc.updatedAt),
    messageCount: typeof doc.messageCount === "number" ? doc.messageCount : 0,
  };
}

export function serializeStoredMessage(doc: WithId<StoredMessageDoc>) {
  return {
    id: doc._id.toString(),
    role: doc.role,
    text: doc.text,
    sources: Array.isArray(doc.sources) ? doc.sources : [],
    timestamp: toIsoString(doc.timestamp),
    variant: doc.variant ?? "normal",
    isSample: Boolean(doc.isSample),
    ...(Array.isArray(doc.events) && doc.events.length > 0
      ? { events: doc.events }
      : {}),
  };
}

/**
 * Safely migrates pre-feature unowned messages (stored before `conversations`
 * metadata and `cg_browser` cookie existed) into the current browser's
 * conversation list. Never overwrites or steals a conversation that already has
 * an owner.
 */
export async function claimLegacySessionIfUnowned(
  sessionId: string,
  browserId: string,
  fallbackTitle = "New chat"
): Promise<boolean> {
  const conversationsCol = await getConversationsCollection();
  const existing = await conversationsCol.findOne(
    { sessionId: { $eq: sessionId } },
    { projection: { _id: 0, browserId: 1 } }
  );
  if (existing) {
    return existing.browserId === browserId;
  }

  const messagesCol = await getMessagesCollection();
  const legacyDocs = await messagesCol
    .find(
      {
        sessionId: { $eq: sessionId },
        browserId: { $exists: false },
      },
      { projection: { role: 1, text: 1, timestamp: 1 } }
    )
    .sort({ timestamp: 1 })
    .limit(200)
    .toArray();

  if (legacyDocs.length === 0) {
    return false;
  }

  const firstUserDoc = legacyDocs.find(
    (d) => d.role === "user" && typeof d.text === "string" && d.text.trim()
  );
  const firstText = firstUserDoc?.text ?? legacyDocs[0]?.text ?? "";
  const title = buildConversationTitle(firstText, fallbackTitle);

  const firstTs = legacyDocs[0]?.timestamp;
  const lastTs = legacyDocs[legacyDocs.length - 1]?.timestamp;
  const createdAt = firstTs instanceof Date ? firstTs : new Date(firstTs);
  const updatedAt = lastTs instanceof Date ? lastTs : new Date(lastTs);

  try {
    await conversationsCol.insertOne({
      sessionId,
      browserId,
      title,
      createdAt: Number.isNaN(createdAt.getTime()) ? new Date() : createdAt,
      updatedAt: Number.isNaN(updatedAt.getTime()) ? new Date() : updatedAt,
      messageCount: legacyDocs.length,
    });
  } catch (err) {
    // Handle concurrent race on unique sessionId index cleanly
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? (err as { code?: number }).code
        : undefined;
    if (code === 11000) {
      const winner = await conversationsCol.findOne(
        { sessionId: { $eq: sessionId } },
        { projection: { _id: 0, browserId: 1 } }
      );
      return winner?.browserId === browserId;
    }
    throw err;
  }

  await messagesCol.updateMany(
    {
      sessionId: { $eq: sessionId },
      browserId: { $exists: false },
    },
    { $set: { browserId } }
  );

  return true;
}
