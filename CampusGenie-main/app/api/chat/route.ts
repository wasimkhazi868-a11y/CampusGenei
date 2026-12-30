import { NextResponse } from "next/server";
import {
  attachBrowserCookieHeader,
  forbiddenOriginResponse,
  getAuthSessionFromRequest,
  resolveOrCreateBrowserId,
  unauthorizedResponse,
  verifySameOriginRequest,
} from "@/lib/auth";
import { claimLegacySessionIfUnowned } from "@/lib/conversations";
import { generateEmbedding } from "@/lib/embeddings";
import {
  EVENTS_SOURCE_NAME,
  GET_UPCOMING_EVENTS_TOOL,
  eventsToSourceCitation,
  getKolkataTodayDate,
  mightAskAboutEvents,
  queryUpcomingEvents,
  type CampusEventItem,
} from "@/lib/events";
import { CHAT_MODEL, getGeminiClient } from "@/lib/gemini";
import { buildGreetingReply, detectGreetingOrThanks } from "@/lib/greetings";
import {
  LOCALIZED_SUGGESTIONS,
  SERVER_MESSAGES,
  UI_MESSAGES,
  UNKNOWN_ANSWERS,
  matchesUnknownAnswer,
  normalizeLanguage,
} from "@/lib/i18n";
import {
  getConversationsCollection,
  getMessagesCollection,
  getMongoConfigStatus,
  type StoredMessageDoc,
} from "@/lib/mongodb";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  MAX_QUESTION_LENGTH,
  buildFollowUpSearchQuery,
  buildSystemInstruction,
} from "@/lib/sample-knowledge";
import {
  SESSION_HEADER_NAME,
  buildConversationTitle,
  normalizeSessionId,
} from "@/lib/session";
import type { AppLanguage, Persona, SourceCitation } from "@/lib/types";
import { recordUnansweredQuestionIfGenuine } from "@/lib/unanswered";
import {
  chunksToSources,
  getActiveVectorIndexName,
  isVectorIndexError,
  searchRelevantChunks,
  type RetrievedChunk,
} from "@/lib/vector-search";

export const maxDuration = 60;

const MAX_CONTEXT_MESSAGES = 10;

interface ChatRequestBody {
  question?: unknown;
  persona?: unknown;
  sessionId?: unknown;
  language?: unknown;
}

type StreamInputStep =
  | { type: "user_input"; content: Array<{ type: "text"; text: string }> }
  | { type: "model_output"; content: Array<{ type: "text"; text: string }> };

function getVisitorSafeGeminiError(
  error: unknown,
  language: AppLanguage
): {
  httpStatus: number;
  message: string;
} {
  const msg = SERVER_MESSAGES[language];
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
      ? String((error as { message?: unknown }).message ?? "")
      : String(error ?? "");
  const statusFromError =
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof (error as { status?: unknown }).status === "number"
      ? (error as { status: number }).status
      : undefined;
  const codeFromError =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
      ? (error as { code: string }).code.toLowerCase()
      : "";

  const lower = `${rawMessage} ${codeFromError}`.toLowerCase();

  if (
    statusFromError === 429 ||
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("rate limit") ||
    lower.includes("quota")
  ) {
    return {
      httpStatus: 429,
      message: msg.gemini429,
    };
  }

  if (
    statusFromError === 503 ||
    lower.includes("service_unavailable") ||
    lower.includes("high demand") ||
    lower.includes("overloaded")
  ) {
    return {
      httpStatus: 503,
      message: msg.gemini503,
    };
  }

  if (
    statusFromError === 401 ||
    statusFromError === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("permission_denied") ||
    lower.includes("invalid api key")
  ) {
    return {
      httpStatus: 503,
      message: msg.geminiAuth,
    };
  }

  if (
    statusFromError === 404 ||
    lower.includes("not_found") ||
    lower.includes("not found")
  ) {
    return {
      httpStatus: 502,
      message: msg.gemini404,
    };
  }

  if (
    lower.includes("timeout") ||
    lower.includes("timed out") ||
    lower.includes("fetch failed") ||
    lower.includes("network")
  ) {
    return {
      httpStatus: 504,
      message: msg.geminiTimeout,
    };
  }

  return {
    httpStatus: 502,
    message: msg.geminiGeneric,
  };
}

async function loadRecentHistory(
  sessionId: string,
  browserId: string
): Promise<Array<Pick<StoredMessageDoc, "role" | "text" | "variant">>> {
  try {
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
        { projection: { _id: 0, role: 1, text: 1, variant: 1, timestamp: 1 } }
      )
      .sort({ timestamp: -1 })
      .limit(MAX_CONTEXT_MESSAGES)
      .toArray();

    return docs
      .reverse()
      .filter((doc) => typeof doc.text === "string" && doc.text.trim().length > 0);
  } catch (error) {
    console.error("[/api/chat] Could not load recent history:", error);
    return [];
  }
}

async function saveTurn(
  sessionId: string,
  browserId: string,
  question: string,
  answer: string,
  sources: SourceCitation[],
  isUnknown: boolean,
  isSample: boolean,
  userTimestamp: Date,
  language: AppLanguage,
  options?: {
    variant?: "normal" | "unknown" | "greeting";
    events?: CampusEventItem[];
  }
): Promise<{ saved: boolean; saveError?: string }> {
  try {
    const collection = await getMessagesCollection();
    const assistantTimestamp = new Date(
      Math.max(Date.now(), userTimestamp.getTime() + 1)
    );
    const assistantVariant =
      options?.variant ?? (isUnknown ? "unknown" : "normal");
    await collection.insertMany([
      {
        sessionId,
        browserId,
        role: "user",
        text: question,
        sources: [],
        timestamp: userTimestamp,
        variant: "normal",
        isSample: false,
      },
      {
        sessionId,
        browserId,
        role: "assistant",
        text: answer,
        sources,
        timestamp: assistantTimestamp,
        variant: assistantVariant,
        isSample,
        ...(options?.events && options.events.length > 0
          ? { events: options.events }
          : {}),
      },
    ]);

    const conversationsCol = await getConversationsCollection();
    await conversationsCol.updateOne(
      { sessionId: { $eq: sessionId }, browserId: { $eq: browserId } },
      {
        $setOnInsert: {
          sessionId,
          browserId,
          title: buildConversationTitle(
            question,
            UI_MESSAGES[language].nav.untitledChat
          ),
          createdAt: userTimestamp,
        },
        $set: {
          updatedAt: assistantTimestamp,
        },
        $inc: {
          messageCount: 2,
        },
      },
      { upsert: true }
    );

    return { saved: true };
  } catch (dbError) {
    console.error("[/api/chat] Message save failed:", dbError);
    return {
      saved: false,
      saveError: SERVER_MESSAGES[language].chatHistorySaveFailed,
    };
  }
}

function encodeSseEvent(event: string, data: unknown): Uint8Array {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  return new TextEncoder().encode(payload);
}

function createSseResponse(
  run: (send: (event: string, data: unknown) => void) => Promise<void>,
  setCookieHeader?: string
): Response {
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encodeSseEvent(event, data));
        } catch {
          closed = true;
        }
      };

      try {
        await run(send);
      } finally {
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Stream already closed by client abort
          }
        }
      }
    },
  });

  const headers: Record<string, string> = {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  };
  if (setCookieHeader) {
    headers["Set-Cookie"] = setCookieHeader;
  }

  return new Response(stream, {
    status: 200,
    headers,
  });
}

function buildConversationSteps(
  history: Array<Pick<StoredMessageDoc, "role" | "text">>,
  currentQuestion: string
): StreamInputStep[] {
  const steps: StreamInputStep[] = [];

  for (const message of history.slice(-MAX_CONTEXT_MESSAGES)) {
    const text = message.text.trim();
    if (!text) continue;
    steps.push(
      message.role === "assistant"
        ? { type: "model_output", content: [{ type: "text", text }] }
        : { type: "user_input", content: [{ type: "text", text }] }
    );
  }

  steps.push({
    type: "user_input",
    content: [{ type: "text", text: currentQuestion }],
  });

  return steps;
}

export async function POST(request: Request) {
  const headerLanguage = normalizeLanguage(request.headers.get("x-language"));

  if (!verifySameOriginRequest(request)) {
    return forbiddenOriginResponse(SERVER_MESSAGES[headerLanguage].originInvalid);
  }

  const authSession = getAuthSessionFromRequest(request);
  if (!authSession) {
    return unauthorizedResponse(SERVER_MESSAGES[headerLanguage].authSignInRequiredChat);
  }

  const ipLimit = checkRateLimit(`chat-ip:${getClientIp(request)}`, 20, 60_000);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: SERVER_MESSAGES[headerLanguage].chatRateLimit },
      {
        status: 429,
        headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
      }
    );
  }

  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json(
      { error: SERVER_MESSAGES[headerLanguage].chatInvalidRequest },
      { status: 400 }
    );
  }

  const language: AppLanguage =
    body && body.language !== undefined
      ? normalizeLanguage(body.language)
      : headerLanguage;
  const msg = SERVER_MESSAGES[language];
  const unknownAnswer = UNKNOWN_ANSWERS[language];

  const question =
    typeof body.question === "string" ? body.question.trim() : "";

  if (!question) {
    return NextResponse.json(
      { error: msg.chatEmptyQuestion },
      { status: 400 }
    );
  }

  if (question.length > MAX_QUESTION_LENGTH) {
    return NextResponse.json(
      { error: msg.chatQuestionTooLong },
      { status: 400 }
    );
  }

  const rawSessionHeader = request.headers.get(SESSION_HEADER_NAME);
  const sessionId = normalizeSessionId(rawSessionHeader ?? body.sessionId);
  if (!sessionId) {
    return NextResponse.json(
      { error: msg.chatSessionInvalid },
      { status: 400 }
    );
  }

  const persona: Persona = body.persona === "faculty" ? "faculty" : "student";
  const greetingKind = detectGreetingOrThanks(question);
  const mongoConfigured = getMongoConfigStatus() === "valid";

  // Handle greeting/thanks-only messages immediately before any vector search or Gemini call
  if (greetingKind) {
    const userTimestamp = new Date();
    const replyText = buildGreetingReply(
      greetingKind,
      persona,
      language,
      userTimestamp
    );
    const suggestions = LOCALIZED_SUGGESTIONS[language][persona];
    const { browserId, setCookieHeader } = resolveOrCreateBrowserId(request);

    if (mongoConfigured) {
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
      } catch (ownershipErr) {
        console.error("[/api/chat] Greeting ownership check failed:", ownershipErr);
        return attachBrowserCookieHeader(
          NextResponse.json({ error: msg.chatHistoryReadFailed }, { status: 503 }),
          setCookieHeader
        );
      }
    }

    return createSseResponse(async (send) => {
      send("delta", { text: replyText });
      const saveResult = mongoConfigured
        ? await saveTurn(
            sessionId,
            browserId,
            question,
            replyText,
            [],
            false,
            false,
            userTimestamp,
            language,
            { variant: "greeting" }
          )
        : { saved: false };
      send("done", {
        answer: replyText,
        isUnknown: false,
        variant: "greeting",
        sources: [],
        isSample: false,
        suggestions,
        ...saveResult,
      });
    }, setCookieHeader);
  }

  const ai = getGeminiClient();
  if (!ai) {
    console.error("[/api/chat] Assistant service is not configured.");
    return NextResponse.json(
      { error: msg.chatUnavailable },
      { status: 503 }
    );
  }

  if (!mongoConfigured) {
    console.error("[/api/chat] Campus knowledge store is not configured.");
    return NextResponse.json(
      { error: msg.chatKbUnavailable },
      { status: 503 }
    );
  }

  const { browserId, setCookieHeader } = resolveOrCreateBrowserId(request);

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
  } catch (ownershipErr) {
    console.error("[/api/chat] Ownership check failed:", ownershipErr);
    return attachBrowserCookieHeader(
      NextResponse.json({ error: msg.chatHistoryReadFailed }, { status: 503 }),
      setCookieHeader
    );
  }

  const userTimestamp = new Date();
  const todayKolkata = getKolkataTodayDate(userTimestamp);

  // Step 1: Load up to the last 10 messages from this browser's private conversation
  const recentHistory = await loadRecentHistory(sessionId, browserId);
  const previousUserQuestions = recentHistory
    .filter((m) => m.role === "user")
    .map((m) => m.text);
  const searchQuery = buildFollowUpSearchQuery(question, previousUserQuestions);
  const eventIntent = mightAskAboutEvents(searchQuery);

  // Step 2: Embed & vector search (allow event questions to proceed even if chunks search fails or is empty)
  let retrievedChunks: RetrievedChunk[] = [];
  let totalChunksInCollection = 0;

  try {
    const queryVector = await generateEmbedding(searchQuery, "RETRIEVAL_QUERY");
    const retrieved = await searchRelevantChunks(queryVector);
    retrievedChunks = retrieved.chunks;
    totalChunksInCollection = retrieved.totalChunksInCollection;

    const scoreLog =
      retrieved.topScores.length > 0
        ? retrieved.topScores
            .map((item) => `${item.id}:${item.score.toFixed(4)}`)
            .join(", ")
        : "none";

    console.info(
      `[/api/chat] pineconeSearch lang=${language} totalVectors=${retrieved.totalChunksInCollection} resultCount=${retrieved.resultCount} matched=${retrieved.chunks.length} minScore=${retrieved.minScore.toFixed(2)} topScores=[${scoreLog}] historyCount=${recentHistory.length} eventIntent=${eventIntent}`
    );
  } catch (error) {
    console.error("[/api/chat] Vector search step failed:", error);
    if (isVectorIndexError(error)) {
      console.error(
        `[/api/chat] Pinecone index "${getActiveVectorIndexName()}" missing, mismatched, or not configured.`
      );
    }
    if (!eventIntent) {
      return attachBrowserCookieHeader(
        NextResponse.json(
          { error: msg.chatSearchFailed },
          { status: 503 }
        ),
        setCookieHeader
      );
    }
  }

  // Step 3: Skip Gemini when no documents matched and this does not look like an events query
  if (retrievedChunks.length === 0 && !eventIntent) {
    if (totalChunksInCollection === 0) {
      return attachBrowserCookieHeader(
        NextResponse.json(
          { error: msg.chatNoInfo },
          { status: 503 }
        ),
        setCookieHeader
      );
    }

    return createSseResponse(async (send) => {
      send("delta", { text: unknownAnswer });
      const saveResult = await saveTurn(
        sessionId,
        browserId,
        question,
        unknownAnswer,
        [],
        true,
        false,
        userTimestamp,
        language
      );
      send("done", {
        answer: unknownAnswer,
        isUnknown: true,
        sources: [],
        isSample: false,
        ...saveResult,
      });
      if (!request.signal.aborted) {
        await recordUnansweredQuestionIfGenuine({
          rawQuestion: question,
          language,
          now: userTimestamp,
        });
      }
    }, setCookieHeader);
  }

  const systemInstruction = buildSystemInstruction(
    persona,
    retrievedChunks,
    todayKolkata,
    language
  );
  const inputSteps = buildConversationSteps(recentHistory, question);
  const docSources = chunksToSources(retrievedChunks);
  const tools = [GET_UPCOMING_EVENTS_TOOL];

  // Step 4: For non-event questions with matching chunks, stream directly in ONE Gemini call
  //         to save quota and deliver token-by-token responses. For event questions, let Gemini
  //         decide whether to call getUpcomingEvents and stream the grounded continuation.
  return createSseResponse(async (send) => {
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!eventIntent) {
        let accumulated = "";
        let streamError: unknown = null;

        try {
          const directStream = await ai.interactions.create({
            model: CHAT_MODEL,
            system_instruction: systemInstruction,
            input: inputSteps,
            stream: true,
            store: false,
          });

          for await (const event of directStream) {
            if (request.signal.aborted) return;

            if (event.event_type === "error") {
              streamError =
                "error" in event
                  ? (event as { error?: unknown }).error
                  : new Error("stream_error");
              break;
            }

            if (
              event.event_type === "step.delta" &&
              event.delta.type === "text" &&
              event.delta.text
            ) {
              accumulated += event.delta.text;
              send("delta", { text: event.delta.text });
            }
          }
        } catch (err) {
          if (request.signal.aborted) return;
          streamError = err;
        }

        if (streamError) {
          console.error("[/api/chat] Direct stream failed:", streamError);
          const { message } = getVisitorSafeGeminiError(streamError, language);
          send("error", { error: message });
          return;
        }

        const rawAnswer = accumulated.trim();
        if (!rawAnswer) {
          send("error", { error: msg.chatEmptyAnswer });
          return;
        }

        const isUnknown = matchesUnknownAnswer(rawAnswer);
        const finalAnswer = isUnknown ? unknownAnswer : rawAnswer;
        const finalSources = isUnknown ? [] : docSources;
        const isSample =
          !isUnknown && retrievedChunks.some((chunk) => Boolean(chunk.isSample));

        const saveResult = await saveTurn(
          sessionId,
          browserId,
          question,
          finalAnswer,
          finalSources,
          isUnknown,
          isSample,
          userTimestamp,
          language
        );

        send("done", {
          answer: finalAnswer,
          isUnknown,
          sources: finalSources,
          isSample,
          ...saveResult,
        });
        if (isUnknown && !request.signal.aborted) {
          await recordUnansweredQuestionIfGenuine({
            rawQuestion: question,
            language,
            now: userTimestamp,
          });
        }
        return;
      }

      const turn1 = await Promise.race([
        ai.interactions.create({
          model: CHAT_MODEL,
          system_instruction: systemInstruction,
          input: inputSteps,
          tools,
          store: false,
        }),
        new Promise<never>((_, reject) => {
          timeoutHandle = setTimeout(
            () => reject(new Error("Request timed out")),
            45_000
          );
        }),
      ]);
      if (timeoutHandle) clearTimeout(timeoutHandle);

      const functionCalls = (turn1.steps ?? []).filter(
        (step): step is Extract<typeof step, { type: "function_call" }> =>
          step.type === "function_call"
      );

      // Case A: Gemini requested the live events tool
      if (functionCalls.length > 0) {
        let calledEventsTool = false;
        let lastStartDate = todayKolkata;
        let lastEndDate: string | null = null;
        const collectedEvents: CampusEventItem[] = [];
        const seenEventIds = new Set<string>();

        const resultSteps = await Promise.all(
          functionCalls.map(async (call) => {
            if (call.name === "getUpcomingEvents") {
              calledEventsTool = true;
              try {
                const outcome = await queryUpcomingEvents(call.arguments);
                lastStartDate = outcome.startDate;
                lastEndDate = outcome.endDate;
                for (const ev of outcome.events) {
                  if (!seenEventIds.has(ev.id)) {
                    seenEventIds.add(ev.id);
                    collectedEvents.push(ev);
                  }
                }
                return {
                  type: "function_result" as const,
                  call_id: call.id,
                  name: call.name,
                  result: JSON.stringify({
                    source: EVENTS_SOURCE_NAME,
                    ...outcome,
                  }),
                };
              } catch (dbErr) {
                console.error("[/api/chat] Events DB query failed:", dbErr);
                return {
                  type: "function_result" as const,
                  call_id: call.id,
                  name: call.name,
                  result: JSON.stringify({
                    error: "Unable to read upcoming events right now.",
                  }),
                };
              }
            }

            return {
              type: "function_result" as const,
              call_id: call.id,
              name: call.name,
              result: JSON.stringify({
                error: `Unknown function: ${call.name}`,
              }),
            };
          })
        );

        let accumulated = "";
        let streamError: unknown = null;

        try {
          const turn2Stream = await ai.interactions.create({
            model: CHAT_MODEL,
            system_instruction: systemInstruction,
            input: [...inputSteps, ...(turn1.steps ?? []), ...resultSteps],
            tools,
            stream: true,
            store: false,
          });

          for await (const event of turn2Stream) {
            if (request.signal.aborted) return;

            if (event.event_type === "error") {
              streamError =
                "error" in event
                  ? (event as { error?: unknown }).error
                  : new Error("stream_error");
              break;
            }

            if (
              event.event_type === "step.delta" &&
              event.delta.type === "text" &&
              event.delta.text
            ) {
              accumulated += event.delta.text;
              send("delta", { text: event.delta.text });
            }
          }
        } catch (err) {
          if (request.signal.aborted) return;
          streamError = err;
        }

        if (streamError) {
          console.error("[/api/chat] Tool continuation stream failed:", streamError);
          const { message } = getVisitorSafeGeminiError(streamError, language);
          send("error", { error: message });
          return;
        }

        const rawAnswer = accumulated.trim();
        if (!rawAnswer) {
          send("error", { error: msg.chatEmptyAnswer });
          return;
        }

        const isUnknown = matchesUnknownAnswer(rawAnswer);
        const finalAnswer = isUnknown ? unknownAnswer : rawAnswer;

        const sources: SourceCitation[] = [];
        if (!isUnknown && calledEventsTool) {
          sources.push(
            eventsToSourceCitation(collectedEvents, lastStartDate, lastEndDate)
          );
        } else if (!isUnknown) {
          sources.push(...docSources);
        }
        const isSample =
          !isUnknown && sources.some((src) => Boolean(src.isSample));

        const returnedEvents =
          !isUnknown && calledEventsTool && collectedEvents.length > 0
            ? collectedEvents
            : undefined;

        const saveResult = await saveTurn(
          sessionId,
          browserId,
          question,
          finalAnswer,
          sources,
          isUnknown,
          isSample,
          userTimestamp,
          language,
          returnedEvents ? { events: returnedEvents } : undefined
        );

        send("done", {
          answer: finalAnswer,
          isUnknown,
          sources,
          isSample,
          ...(returnedEvents ? { events: returnedEvents } : {}),
          ...saveResult,
        });
        if (isUnknown && !request.signal.aborted) {
          await recordUnansweredQuestionIfGenuine({
            rawQuestion: question,
            language,
            now: userTimestamp,
          });
        }
        return;
      }

      // Case B: No tool call requested. If no documents matched, refuse strictly!
      if (retrievedChunks.length === 0) {
        send("delta", { text: unknownAnswer });
        const saveResult = await saveTurn(
          sessionId,
          browserId,
          question,
          unknownAnswer,
          [],
          true,
          false,
          userTimestamp,
          language
        );
        send("done", {
          answer: unknownAnswer,
          isUnknown: true,
          sources: [],
          isSample: false,
          ...saveResult,
        });
        if (!request.signal.aborted) {
          await recordUnansweredQuestionIfGenuine({
            rawQuestion: question,
            language,
            now: userTimestamp,
          });
        }
        return;
      }

      const rawAnswer = turn1.output_text?.trim() ?? "";
      if (!rawAnswer) {
        send("error", { error: msg.chatEmptyAnswer });
        return;
      }

      const isUnknown = matchesUnknownAnswer(rawAnswer);
      const finalAnswer = isUnknown ? unknownAnswer : rawAnswer;
      const finalSources = isUnknown ? [] : docSources;
      const isSample =
        !isUnknown && retrievedChunks.some((chunk) => Boolean(chunk.isSample));

      send("delta", { text: finalAnswer });

      const saveResult = await saveTurn(
        sessionId,
        browserId,
        question,
        finalAnswer,
        finalSources,
        isUnknown,
        isSample,
        userTimestamp,
        language
      );

      send("done", {
        answer: finalAnswer,
        isUnknown,
        sources: finalSources,
        isSample,
        ...saveResult,
      });
      if (isUnknown && !request.signal.aborted) {
        await recordUnansweredQuestionIfGenuine({
          rawQuestion: question,
          language,
          now: userTimestamp,
        });
      }
    } catch (error) {
      if (request.signal.aborted) return;
      console.error("[/api/chat] Gemini call failed:", error);
      const { message } = getVisitorSafeGeminiError(error, language);
      send("error", { error: message });
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    }
  }, setCookieHeader);
}
