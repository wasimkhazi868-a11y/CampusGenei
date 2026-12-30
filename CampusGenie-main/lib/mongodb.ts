import { MongoClient, type Collection, type Db } from "mongodb";
import type { AppLanguage, CampusEventRecord, SourceCitation } from "./types";

export interface StoredMessageDoc {
  sessionId: string;
  browserId?: string;
  role: "user" | "assistant";
  text: string;
  sources: SourceCitation[];
  timestamp: Date;
  variant?: "normal" | "unknown" | "greeting";
  isSample?: boolean;
  events?: CampusEventRecord[];
}

export interface StoredConversationDoc {
  sessionId: string;
  browserId: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  messageCount: number;
}

export interface StoredEventDoc {
  title: string;
  date: string; // YYYY-MM-DD (Asia/Kolkata calendar date)
  time: string;
  venue: string;
  description: string;
  isSample: boolean;
  createdAt: Date;
}

export type UnansweredQuestionStatus = "open" | "resolved";

export interface StoredUnansweredQuestionDoc {
  question: string;
  normalizedText: string;
  canonicalKey: string;
  language: AppLanguage;
  date: string; // YYYY-MM-DD (Asia/Kolkata calendar date of latest ask)
  timesAsked: number;
  status: UnansweredQuestionStatus;
  createdAt: Date;
  lastAskedAt: Date;
}

const DEFAULT_DB_NAME = "campusgenie";

declare global {
  var __campusGenieMongoPromise: Promise<MongoClient> | undefined;
  var __campusGenieMongoUri: string | undefined;
  var __campusGenieIndexReady: boolean | undefined;
  var __campusGenieConversationsIndexReady: boolean | undefined;
  var __campusGenieEventsIndexReady: boolean | undefined;
  var __campusGenieUnansweredIndexReady: boolean | undefined;
}

function getMongoUri(): string | null {
  const raw = process.env.MONGODB_URI;
  if (!raw) return null;

  let cleaned = raw.trim();

  // Handle common paste mistakes: accidental key prefix or surrounding quotes
  if (cleaned.startsWith("MONGODB_URI=")) {
    cleaned = cleaned.slice("MONGODB_URI=".length).trim();
  }
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  return cleaned || null;
}

export function getMongoConfigStatus(): "missing" | "invalid" | "valid" {
  const uri = getMongoUri();
  if (!uri) return "missing";
  if (uri.startsWith("mongodb://") || uri.startsWith("mongodb+srv://")) {
    return "valid";
  }
  return "invalid";
}

function resolveDbName(uri: string): string {
  const override = process.env.MONGODB_DB_NAME?.trim();
  if (override) return override;

  try {
    const parsed = new URL(uri);
    const pathName = parsed.pathname.replace(/^\//, "").trim();
    if (pathName) return pathName;
  } catch {
    // Fallback to default database name when URI has no explicit path
  }

  return DEFAULT_DB_NAME;
}

export function isMongoConfigured(): boolean {
  return getMongoConfigStatus() === "valid";
}

async function getClient(): Promise<MongoClient> {
  const status = getMongoConfigStatus();
  if (status === "missing") {
    throw new Error("MONGODB_URI_MISSING");
  }
  if (status === "invalid") {
    throw new Error("MONGODB_URI_INVALID_SCHEME");
  }

  const uri = getMongoUri()!;

  if (
    !globalThis.__campusGenieMongoPromise ||
    globalThis.__campusGenieMongoUri !== uri
  ) {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 6000,
      connectTimeoutMS: 6000,
      maxPoolSize: 5,
    });
    globalThis.__campusGenieMongoUri = uri;
    globalThis.__campusGenieIndexReady = false;
    globalThis.__campusGenieConversationsIndexReady = false;
    globalThis.__campusGenieEventsIndexReady = false;
    globalThis.__campusGenieUnansweredIndexReady = false;
    globalThis.__campusGenieMongoPromise = client.connect().catch((err) => {
      globalThis.__campusGenieMongoPromise = undefined;
      throw err;
    });
  }

  return globalThis.__campusGenieMongoPromise;
}

export async function getDatabase(): Promise<Db> {
  const status = getMongoConfigStatus();
  if (status === "missing") {
    throw new Error("MONGODB_URI_MISSING");
  }
  if (status === "invalid") {
    throw new Error("MONGODB_URI_INVALID_SCHEME");
  }
  const uri = getMongoUri()!;
  const client = await getClient();
  return client.db(resolveDbName(uri));
}

export async function getMessagesCollection(): Promise<
  Collection<StoredMessageDoc>
> {
  const db = await getDatabase();
  const collection = db.collection<StoredMessageDoc>("messages");

  if (!globalThis.__campusGenieIndexReady) {
    globalThis.__campusGenieIndexReady = true;
    try {
      await collection.createIndex({ sessionId: 1, timestamp: 1 });
      await collection.createIndex({ browserId: 1, sessionId: 1 });
    } catch {
      // Non-fatal: reads and writes still work if the user lacks index permissions
    }
  }

  return collection;
}

export async function getConversationsCollection(): Promise<
  Collection<StoredConversationDoc>
> {
  const db = await getDatabase();
  const collection = db.collection<StoredConversationDoc>("conversations");

  if (!globalThis.__campusGenieConversationsIndexReady) {
    globalThis.__campusGenieConversationsIndexReady = true;
    try {
      await collection.createIndex({ browserId: 1, updatedAt: -1 });
      await collection.createIndex({ sessionId: 1 }, { unique: true });
    } catch {
      // Non-fatal: reads and writes still work if the user lacks index permissions
    }
  }

  return collection;
}

export async function getEventsCollection(): Promise<Collection<StoredEventDoc>> {
  const db = await getDatabase();
  const collection = db.collection<StoredEventDoc>("events");

  if (!globalThis.__campusGenieEventsIndexReady) {
    globalThis.__campusGenieEventsIndexReady = true;
    try {
      await collection.createIndex({ date: 1, time: 1 });
    } catch {
      // Non-fatal: queries still work if the user lacks index permissions
    }
  }

  return collection;
}

export async function getUnansweredQuestionsCollection(): Promise<
  Collection<StoredUnansweredQuestionDoc>
> {
  const db = await getDatabase();
  const collection = db.collection<StoredUnansweredQuestionDoc>(
    "unanswered_questions"
  );

  if (!globalThis.__campusGenieUnansweredIndexReady) {
    globalThis.__campusGenieUnansweredIndexReady = true;
    try {
      await collection.createIndex({ timesAsked: -1, lastAskedAt: -1 });
      await collection.createIndex({ normalizedText: 1 });
      await collection.createIndex({ canonicalKey: 1 });
    } catch {
      // Non-fatal: reads and writes still work if the user lacks index permissions
    }
  }

  return collection;
}

export function describeMongoError(error: unknown): {
  status: number;
  message: string;
} {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const name = error instanceof Error ? error.name : "";
  const lower = raw.toLowerCase();

  if (raw === "MONGODB_URI_MISSING") {
    return {
      status: 503,
      message:
        "MONGODB_URI is not set on the server yet. Add it in Settings > Secrets, .env.local, or Vercel Environment Variables to save chat history.",
    };
  }

  if (
    raw === "MONGODB_URI_INVALID_SCHEME" ||
    name === "MongoParseError" ||
    lower.includes("invalid scheme")
  ) {
    return {
      status: 503,
      message:
        'MONGODB_URI does not look like a valid MongoDB Atlas connection string. It must start with "mongodb+srv://" or "mongodb://" (without extra quotes or the "MONGODB_URI=" prefix). Check it in Settings > Secrets, .env.local, or Vercel.',
    };
  }

  if (
    lower.includes("authentication failed") ||
    lower.includes("bad auth") ||
    lower.includes("auth failed")
  ) {
    return {
      status: 502,
      message:
        "Could not sign in to MongoDB Atlas. Check the username and password in MONGODB_URI.",
    };
  }

  if (
    lower.includes("server selection timed out") ||
    lower.includes("enotfound") ||
    lower.includes("econnrefused") ||
    lower.includes("etimedout") ||
    lower.includes("network") ||
    lower.includes("socket")
  ) {
    return {
      status: 503,
      message:
        "Could not reach MongoDB Atlas from this environment. Check your Atlas network access list (or test locally / on Vercel, since some preview sandboxes block direct database connections).",
    };
  }

  return {
    status: 502,
    message:
      "Chat history database is temporarily unavailable. Please try again in a moment.",
  };
}
