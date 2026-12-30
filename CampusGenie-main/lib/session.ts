export const SESSION_STORAGE_KEY = "campusgenie_session_id";
export const ACTIVE_CONVERSATION_STORAGE_KEY =
  "campusgenie_active_conversation_id";
export const LEGACY_CLAIM_DONE_KEY = "campusgenie_legacy_claimed_v1";
export const SESSION_HEADER_NAME = "x-session-id";
export const LEGACY_SESSION_HEADER_NAME = "x-legacy-session-id";
export const MAX_CONVERSATION_TITLE_LENGTH = 80;
const AUTO_TITLE_MAX_LENGTH = 68;

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidSessionId(value: unknown): value is string {
  return typeof value === "string" && UUID_V4_PATTERN.test(value.trim());
}

export function normalizeSessionId(value: unknown): string | null {
  if (!isValidSessionId(value)) return null;
  return value.trim().toLowerCase();
}

export function buildConversationTitle(
  firstQuestion: string,
  fallback = "New chat"
): string {
  const cleaned = firstQuestion
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return fallback;
  if (cleaned.length <= AUTO_TITLE_MAX_LENGTH) return cleaned;

  const sliced = cleaned.slice(0, AUTO_TITLE_MAX_LENGTH);
  const lastSpace = sliced.lastIndexOf(" ");
  const base =
    lastSpace >= 28 ? sliced.slice(0, lastSpace).trimEnd() : sliced.trimEnd();
  return `${base}…`;
}

export function normalizeConversationTitle(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || cleaned.length > MAX_CONVERSATION_TITLE_LENGTH) {
    return null;
  }
  return cleaned;
}
