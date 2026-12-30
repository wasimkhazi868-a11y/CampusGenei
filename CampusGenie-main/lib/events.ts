import { getEventsCollection } from "./mongodb";
import type { SourceCitation } from "./types";

export const EVENTS_SOURCE_NAME = "Events database";
export const MAX_EVENT_TITLE_LENGTH = 120;
export const MAX_EVENT_TIME_LENGTH = 40;
export const MAX_EVENT_VENUE_LENGTH = 120;
export const MAX_EVENT_DESCRIPTION_LENGTH = 500;
const MAX_RETURNED_EVENTS = 25;

export interface CampusEventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string;
  venue: string;
  description: string;
  isSample: boolean;
}

export interface EventWriteInput {
  title: string;
  date: string;
  time: string;
  venue: string;
  description: string;
  isSample: boolean;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function getKolkataTodayDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function isValidDateString(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

export function validateEventInput(
  raw: unknown
): { ok: true; data: EventWriteInput } | { ok: false; error: string } {
  if (typeof raw !== "object" || raw === null) {
    return { ok: false, error: "Provide valid event details." };
  }

  const body = raw as Record<string, unknown>;
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const date = typeof body.date === "string" ? body.date.trim() : "";
  const time = typeof body.time === "string" ? body.time.trim() : "";
  const venue = typeof body.venue === "string" ? body.venue.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const isSample = Boolean(body.isSample);

  if (!title || title.length > MAX_EVENT_TITLE_LENGTH) {
    return {
      ok: false,
      error: `Enter an event title (1–${MAX_EVENT_TITLE_LENGTH} characters).`,
    };
  }
  if (!isValidDateString(date)) {
    return {
      ok: false,
      error: "Enter a valid event date in YYYY-MM-DD format.",
    };
  }
  if (!time || time.length > MAX_EVENT_TIME_LENGTH) {
    return {
      ok: false,
      error: `Enter an event time (1–${MAX_EVENT_TIME_LENGTH} characters).`,
    };
  }
  if (!venue || venue.length > MAX_EVENT_VENUE_LENGTH) {
    return {
      ok: false,
      error: `Enter a venue (1–${MAX_EVENT_VENUE_LENGTH} characters).`,
    };
  }
  if (!description || description.length > MAX_EVENT_DESCRIPTION_LENGTH) {
    return {
      ok: false,
      error: `Enter a short description (1–${MAX_EVENT_DESCRIPTION_LENGTH} characters).`,
    };
  }

  return {
    ok: true,
    data: { title, date, time, venue, description, isSample },
  };
}

export const GET_UPCOMING_EVENTS_TOOL = {
  type: "function" as const,
  name: "getUpcomingEvents",
  description:
    "Read-only lookup of upcoming campus events stored in the live MongoDB events database, using Asia/Kolkata as today's date. Always call this tool when a user asks about upcoming, today's, tomorrow's, this week's, this month's, or scheduled campus events.",
  parameters: {
    type: "object",
    properties: {
      startDate: {
        type: "string",
        description:
          "Optional inclusive start date in YYYY-MM-DD format (Asia/Kolkata). Defaults to today if omitted or earlier than today.",
      },
      endDate: {
        type: "string",
        description:
          "Optional inclusive end date in YYYY-MM-DD format (Asia/Kolkata).",
      },
    },
  },
};

export function mightAskAboutEvents(question: string): boolean {
  if (
    /\b(event|events|upcoming|workshop|workshops|seminar|seminars|fest|hackathon|webinar|talk|talks|orientation|calendar|schedule|scheduled|happening|program|programs|programme|activity|activities|competition|competitions|today|tomorrow|this week|next week|this month)\b/i.test(
      question
    )
  ) {
    return true;
  }

  return /(कार्यक्रम|इवेंट|इव्हेंट|समारंभ|उत्सव|कार्यशाळा|कार्यशाला|सेमिनार|हॅकाथॉन|हैकथॉन|स्पर्धा|प्रतियोगिता|कैलेंडर|कॅलेंडर|आने वाले|अगले सप्ताह|अगले हफ्ते|पुढच्या आठवड्यात|येणारे|आज|कल|उद्या|ಕಾರ್ಯಕ್ರಮ|ಈವೆಂಟ್|ಹಬ್ಬ|ಕಾರ್ಯಾಗಾರ|ವಿಚಾರಸಂಕಿರಣ|ಸ್ಪರ್ಧೆ|ಕ್ಯಾಲೆಂಡರ್|ಮುಂದಿನ ವಾರ|ಈ ವಾರ|ಇಂದು|ನಾಳೆ)/.test(
    question
  );
}

export interface UpcomingEventsResult {
  today: string;
  startDate: string;
  endDate: string | null;
  events: CampusEventItem[];
}

export async function queryUpcomingEvents(
  rawArgs: unknown
): Promise<UpcomingEventsResult> {
  const today = getKolkataTodayDate();
  const args =
    typeof rawArgs === "object" && rawArgs !== null
      ? (rawArgs as Record<string, unknown>)
      : {};

  const requestedStart =
    typeof args.startDate === "string" && isValidDateString(args.startDate.trim())
      ? args.startDate.trim()
      : today;
  const effectiveStart = requestedStart < today ? today : requestedStart;

  const requestedEnd =
    typeof args.endDate === "string" && isValidDateString(args.endDate.trim())
      ? args.endDate.trim()
      : null;
  const validEnd =
    requestedEnd && requestedEnd >= effectiveStart ? requestedEnd : null;

  const dateFilter: Record<string, string> = { $gte: effectiveStart };
  if (validEnd) {
    dateFilter.$lte = validEnd;
  }

  const collection = await getEventsCollection();
  const docs = await collection
    .find(
      { date: dateFilter },
      {
        projection: {
          _id: 1,
          title: 1,
          date: 1,
          time: 1,
          venue: 1,
          description: 1,
          isSample: 1,
        },
      }
    )
    .sort({ date: 1, time: 1 })
    .limit(MAX_RETURNED_EVENTS)
    .toArray();

  const events: CampusEventItem[] = docs.map((doc) => ({
    id: doc._id.toString(),
    title: doc.title,
    date: doc.date,
    time: doc.time,
    venue: doc.venue,
    description: doc.description,
    isSample: Boolean(doc.isSample),
  }));

  return {
    today,
    startDate: effectiveStart,
    endDate: validEnd,
    events,
  };
}

export function eventsToSourceCitation(
  events: CampusEventItem[],
  startDate: string,
  endDate: string | null
): SourceCitation {
  const rangeLabel = endDate ? `${startDate} to ${endDate}` : `from ${startDate}`;
  const excerpt =
    events.length === 0
      ? `No upcoming events found (${rangeLabel}, Asia/Kolkata).`
      : `${events.length} upcoming event${events.length === 1 ? "" : "s"} (${rangeLabel}, Asia/Kolkata).`;

  return {
    id: "events-database",
    source: EVENTS_SOURCE_NAME,
    category: "Events",
    documentType: "events",
    excerpt,
    isSample: events.some((e) => e.isSample),
  };
}
