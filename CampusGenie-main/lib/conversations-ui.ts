import type { ConversationSummary } from "./types";

export type ConversationDateGroupKey = "today" | "yesterday" | "older";

export interface ConversationGroup {
  key: ConversationDateGroupKey;
  items: ConversationSummary[];
}

export function getConversationDateGroup(
  isoDate: string,
  now: Date = new Date()
): ConversationDateGroupKey {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return "older";
  }

  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfYesterday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 1
  ).getTime();

  const ts = parsed.getTime();
  if (ts >= startOfToday) return "today";
  if (ts >= startOfYesterday) return "yesterday";
  return "older";
}

export function groupConversationsByDate(
  conversations: ConversationSummary[],
  now: Date = new Date()
): ConversationGroup[] {
  const sorted = [...conversations].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  const buckets: Record<ConversationDateGroupKey, ConversationSummary[]> = {
    today: [],
    yesterday: [],
    older: [],
  };

  for (const convo of sorted) {
    const bucket = getConversationDateGroup(convo.updatedAt, now);
    buckets[bucket].push(convo);
  }

  const groups: ConversationGroup[] = [];
  if (buckets.today.length > 0) {
    groups.push({ key: "today", items: buckets.today });
  }
  if (buckets.yesterday.length > 0) {
    groups.push({ key: "yesterday", items: buckets.yesterday });
  }
  if (buckets.older.length > 0) {
    groups.push({ key: "older", items: buckets.older });
  }
  return groups;
}
