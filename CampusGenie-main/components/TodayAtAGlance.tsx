"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { downloadEventIcs } from "@/lib/calendar";
import { getCurrentDayOfWeekIST, type DayOfWeek, type StudySession } from "@/lib/planner";
import type { CampusEventRecord } from "@/lib/types";
import { useLanguage } from "./LanguageProvider";

const PLANNER_STORAGE_KEY = "campusgenie_planner_state_v2";

interface NextEventApiResponse {
  event?: CampusEventRecord | null;
}

interface StoredPlannerSlice {
  version?: number;
  result?: {
    daysOff?: DayOfWeek[];
    plan?: {
      sessions?: StudySession[];
    };
  } | null;
}

function readTodaysStudySession(today: DayOfWeek): StudySession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PLANNER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPlannerSlice;
    if (!parsed || parsed.version !== 2 || !parsed.result?.plan) return null;

    const daysOff = Array.isArray(parsed.result.daysOff)
      ? parsed.result.daysOff
      : [];
    if (daysOff.includes(today)) return null;

    const sessions = Array.isArray(parsed.result.plan.sessions)
      ? parsed.result.plan.sessions
      : [];
    const todaysSessions = sessions
      .filter(
        (s): s is StudySession =>
          Boolean(s) &&
          s.day === today &&
          typeof s.subject === "string" &&
          typeof s.startTime === "string" &&
          typeof s.endTime === "string"
      )
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    return todaysSessions[0] ?? null;
  } catch {
    return null;
  }
}

export function TodayAtAGlance() {
  const { language, t } = useLanguage();
  const [nextEvent, setNextEvent] = useState<CampusEventRecord | null>(null);
  const [todaysSession, setTodaysSession] = useState<StudySession | null>(null);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    // Defer Date/localStorage read into microtask to stay safe with Next.js prerendering & React 19 lint rules
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const todayDay = getCurrentDayOfWeekIST();
      setTodaysSession(readTodaysStudySession(todayDay));
    });

    fetch("/api/events/next", {
      method: "GET",
      credentials: "same-origin",
      headers: {
        "x-language": language,
      },
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json().catch(() => null)) as NextEventApiResponse | null;
      })
      .then((data) => {
        if (cancelled) return;
        setNextEvent(data?.event ?? null);
      })
      .catch(() => {
        if (!cancelled) {
          setNextEvent(null);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [language]);

  if (!nextEvent && !todaysSession) {
    return null;
  }

  return (
    <section
      aria-label={t.chat.todayAtAGlanceTitle}
      className="mt-7 w-full text-left"
    >
      <div className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#8d8d95]">
        {t.chat.todayAtAGlanceTitle}
      </div>

      <div
        className={`grid grid-cols-1 gap-3 ${
          nextEvent && todaysSession ? "sm:grid-cols-2" : ""
        }`}
      >
        {nextEvent && (
          <div className="flex flex-col justify-between gap-3 rounded-[10px] border border-white/14 bg-[#0b0b0e]/95 px-4 py-3.5">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.05em] text-[#8d8d95]">
                <span>{t.chat.nextEventLabel}</span>
                {nextEvent.isSample && (
                  <span className="sample-tag">{t.chat.sampleTag}</span>
                )}
              </div>
              <div className="text-[14px] font-medium leading-snug text-white">
                {nextEvent.title}
              </div>
              <div className="text-[12px] text-[#b4b4bc] tabular-nums">
                {nextEvent.date} · {nextEvent.time} · {nextEvent.venue}
              </div>
            </div>

            <div className="flex items-center">
              <button
                type="button"
                onClick={() => downloadEventIcs(nextEvent)}
                className="btn-ghost h-8 px-3 text-[12px] whitespace-nowrap"
              >
                <svg
                  className="h-3.5 w-3.5 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                  <line x1="12" y1="14" x2="12" y2="18" />
                  <line x1="10" y1="16" x2="14" y2="16" />
                </svg>
                {t.chat.addToCalendar}
              </button>
            </div>
          </div>
        )}

        {todaysSession && (
          <Link
            href="/planner"
            prefetch={false}
            className="flex flex-col justify-between gap-2 rounded-[10px] border border-white/14 bg-[#0b0b0e]/95 px-4 py-3.5 transition-colors hover:border-white/28"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.05em] text-[#8d8d95]">
                <span>{t.chat.todaysStudyLabel}</span>
                <span className="text-white/25" aria-hidden="true">
                  ·
                </span>
                <span className="tabular-nums text-[#b4b4bc]">
                  {todaysSession.startTime}–{todaysSession.endTime}
                </span>
              </div>
              <div className="text-[14px] font-medium leading-snug text-white">
                {todaysSession.subject}
              </div>
              <p className="text-[12.5px] leading-snug text-[#9a9a9a] line-clamp-2">
                {todaysSession.topic || todaysSession.task}
              </p>
            </div>
          </Link>
        )}
      </div>
    </section>
  );
}
