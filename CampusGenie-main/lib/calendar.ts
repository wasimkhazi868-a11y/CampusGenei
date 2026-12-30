import type { CampusEventRecord } from "./types";

const IST_OFFSET_MINUTES = 5 * 60 + 30; // Asia/Kolkata is fixed UTC+05:30 (no DST)
const DEFAULT_DURATION_MINUTES = 60;

interface ParsedClockTime {
  hours: number;
  minutes: number;
  hasMeridiem: boolean;
  meridiem?: "am" | "pm";
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function formatUtcIcsDateTime(ms: number): string {
  const d = new Date(ms);
  const yyyy = String(d.getUTCFullYear()).padStart(4, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const min = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  return `${yyyy}${mm}${dd}T${hh}${min}${ss}Z`;
}

function formatCompactDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}${String(month).padStart(2, "0")}${String(
    day
  ).padStart(2, "0")}`;
}

function parseSingleClockTime(raw: string): ParsedClockTime | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .replace(/\b(ist|hrs?|hours?)\b/g, "")
    .trim();

  const match = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return null;

  let hours = Number.parseInt(match[1], 10);
  const minutes = match[2] ? Number.parseInt(match[2], 10) : 0;
  const meridiem = match[3]?.toLowerCase() as "am" | "pm" | undefined;

  if (minutes < 0 || minutes > 59) return null;

  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === "am") {
      hours = hours === 12 ? 0 : hours;
    } else {
      hours = hours === 12 ? 12 : hours + 12;
    }
    return { hours, minutes, hasMeridiem: true, meridiem };
  }

  if (hours < 0 || hours > 23) return null;
  return { hours, minutes, hasMeridiem: false };
}

function parseIstEventRange(
  dateStr: string,
  timeStr: string
):
  | { allDay: false; startUtcMs: number; endUtcMs: number }
  | { allDay: true; startDate: string; endDate: string }
  | null {
  const dateMatch = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) return null;

  const year = Number.parseInt(dateMatch[1], 10);
  const month = Number.parseInt(dateMatch[2], 10);
  const day = Number.parseInt(dateMatch[3], 10);

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return null;
  }

  const normalizedRange = timeStr
    .trim()
    .replace(/\bto\b/gi, "-")
    .replace(/[–—]/g, "-");
  const parts = normalizedRange
    .split("-")
    .map((p) => p.trim())
    .filter(Boolean);

  const startParsed = parts[0] ? parseSingleClockTime(parts[0]) : null;
  if (!startParsed) {
    const nextDay = new Date(Date.UTC(year, month - 1, day + 1));
    return {
      allDay: true,
      startDate: formatCompactDate(year, month, day),
      endDate: formatCompactDate(
        nextDay.getUTCFullYear(),
        nextDay.getUTCMonth() + 1,
        nextDay.getUTCDate()
      ),
    };
  }

  const endParsed = parts[1] ? parseSingleClockTime(parts[1]) : null;

  // If start omitted AM/PM but end specifies it (e.g. "10 - 11:30 AM" or "2 - 4 PM")
  let startHours = startParsed.hours;
  if (!startParsed.hasMeridiem && endParsed?.hasMeridiem && startHours >= 1 && startHours <= 12) {
    if (endParsed.meridiem === "pm" && startHours < 12) {
      const candidatePm = startHours + 12;
      if (
        candidatePm * 60 + startParsed.minutes <
        endParsed.hours * 60 + endParsed.minutes
      ) {
        startHours = candidatePm;
      }
    } else if (endParsed.meridiem === "am" && startHours === 12) {
      startHours = 0;
    }
  }

  const startUtcMs =
    Date.UTC(year, month - 1, day, startHours, startParsed.minutes) -
    IST_OFFSET_MINUTES * 60_000;

  let endUtcMs = startUtcMs + DEFAULT_DURATION_MINUTES * 60_000;
  if (endParsed) {
    const candidateEndMs =
      Date.UTC(year, month - 1, day, endParsed.hours, endParsed.minutes) -
      IST_OFFSET_MINUTES * 60_000;
    if (candidateEndMs > startUtcMs) {
      endUtcMs = candidateEndMs;
    }
  }

  return { allDay: false, startUtcMs, endUtcMs };
}

function buildSafeUid(event: CampusEventRecord): string {
  const base = (event.id || `${event.date}-${event.title}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return `${base || "event"}@campusgenie.klebcagokak`;
}

export function buildEventIcsContent(
  event: CampusEventRecord,
  now: Date = new Date()
): string | null {
  const range = parseIstEventRange(event.date, event.time);
  if (!range) return null;

  const descriptionParts = [event.description.trim()].filter(Boolean);
  descriptionParts.push(`Time (Asia/Kolkata): ${event.time}`);
  if (event.isSample) {
    descriptionParts.push("SAMPLE event — verify details with the college office.");
  }

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CampusGenie//KLE BCA Gokak//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-TIMEZONE:Asia/Kolkata",
    "BEGIN:VEVENT",
    `UID:${buildSafeUid(event)}`,
    `DTSTAMP:${formatUtcIcsDateTime(now.getTime())}`,
  ];

  if (range.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${range.startDate}`);
    lines.push(`DTEND;VALUE=DATE:${range.endDate}`);
  } else {
    lines.push(`DTSTART:${formatUtcIcsDateTime(range.startUtcMs)}`);
    lines.push(`DTEND:${formatUtcIcsDateTime(range.endUtcMs)}`);
  }

  lines.push(`SUMMARY:${escapeIcsText(event.title.trim())}`);
  if (event.venue.trim()) {
    lines.push(`LOCATION:${escapeIcsText(event.venue.trim())}`);
  }
  lines.push(`DESCRIPTION:${escapeIcsText(descriptionParts.join("\n"))}`);
  lines.push("END:VEVENT", "END:VCALENDAR");

  return `${lines.join("\r\n")}\r\n`;
}

export function buildCalendarFilename(event: CampusEventRecord): string {
  const slug = event.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(event.date)
    ? event.date
    : "event";
  return `${slug || "campus-event"}-${datePart}.ics`;
}

export function downloadEventIcs(event: CampusEventRecord): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  const ics = buildEventIcsContent(event);
  if (!ics) return false;

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = buildCalendarFilename(event);
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
