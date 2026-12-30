"use client";

import {
  DAYS_OF_WEEK,
  formatHours,
  formatTime12Hour,
  parseTimeToMinutes,
  type BusyWindow,
  type DayOfWeek,
  type SessionStatus,
  type StudySession,
  type ValidatedStudyPlan,
} from "@/lib/planner";
import { useLanguage } from "./LanguageProvider";

interface WeeklyTimetableProps {
  plan: ValidatedStudyPlan;
  daysOff: DayOfWeek[];
  hoursPerDay: number;
  busyWindows: BusyWindow[];
  sessionStatuses: Record<string, SessionStatus>;
  onChangeSessionStatus: (sessionId: string, nextStatus: SessionStatus) => void;
  regenerateFromDay: DayOfWeek;
  onChangeRegenerateFromDay: (day: DayOfWeek) => void;
  onRegenerateRestOfWeek: () => void;
  onResetSavedPlan: () => void;
  isGenerating: boolean;
  onQuizSubject?: (subject: string) => void;
}

export function WeeklyTimetable({
  plan,
  daysOff,
  hoursPerDay,
  busyWindows,
  sessionStatuses,
  onChangeSessionStatus,
  regenerateFromDay,
  onChangeRegenerateFromDay,
  onRegenerateRestOfWeek,
  onResetSavedPlan,
  isGenerating,
  onQuizSubject,
}: WeeklyTimetableProps) {
  const { t } = useLanguage();
  const daysOffSet = new Set<DayOfWeek>(daysOff);
  const grouped = new Map<DayOfWeek, StudySession[]>();
  for (const day of DAYS_OF_WEEK) {
    grouped.set(day, []);
  }
  for (const session of plan.sessions) {
    grouped.get(session.day)?.push(session);
  }

  let doneCount = 0;
  let missedCount = 0;
  let pendingCount = 0;
  for (const session of plan.sessions) {
    const st = sessionStatuses[session.id] ?? "pending";
    if (st === "done") doneCount += 1;
    else if (st === "missed") missedCount += 1;
    else pendingCount += 1;
  }

  const rationales = plan.subjectRationales ?? [];

  return (
    <section aria-labelledby="timetable-heading" className="cg-enter mt-8 space-y-6">
      {/* Header + Stats + Browser Saved Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="timetable-heading" className="text-[18px] font-medium text-white">
            {t.planner.timetableHeading}
          </h2>
          <p className="mt-0.5 text-[13px] text-[#9a9a9a]">
            {t.planner.timetableSubPrefix}{" "}
            <span className="tabular-nums text-[#d8d8de]">
              {formatHours(hoursPerDay)} {t.planner.timetableSubSuffix}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-[#b8b8c0] tabular-nums">
          <span>
            {t.planner.totalLabel}{" "}
            <span className="font-medium text-white">
              {formatHours(plan.totalHours)} {t.planner.hrsUnit}
            </span>{" "}
            · {plan.sessions.length}{" "}
            {plan.sessions.length === 1
              ? t.planner.sessionSingular
              : t.planner.sessionPlural}
          </span>
          <span className="text-[12px] text-[#8d8d95]">
            <span className="text-emerald-300">{doneCount} {t.planner.doneCountLabel}</span>
            {" · "}
            <span className="text-amber-300">{missedCount} {t.planner.missedCountLabel}</span>
            {" · "}
            <span>{pendingCount} {t.planner.pendingCountLabel}</span>
          </span>
        </div>
      </div>

      {/* Subject rationales: one concise line explaining why each subject got its time */}
      {rationales.length > 0 && (
        <div className="rounded-[12px] border border-white/12 bg-[#0b0b0e]/90 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[14px] font-medium text-white">
              {t.planner.rationaleHeading}
            </h3>
            {plan.syllabusSourcesUsed && plan.syllabusSourcesUsed.length > 0 ? (
              <span className="text-[11.5px] text-emerald-300/90">
                {t.planner.syllabusUsedTag}: {plan.syllabusSourcesUsed.join(", ")}
              </span>
            ) : (
              <span className="text-[11.5px] text-[#8d8d95]">
                {t.planner.generalFocusTag}
              </span>
            )}
          </div>
          <ul className="space-y-2">
            {rationales.map((item) => (
              <li
                key={item.subject}
                className="flex flex-col gap-1 rounded-[8px] border border-white/8 bg-black/45 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13.5px] font-medium text-white">
                      {item.subject}
                    </span>
                    <span className="text-[11.5px] text-[#9a9a9a] tabular-nums">
                      {formatHours(item.allocatedHours)} {t.planner.hrsUnit} · {item.confidence}/5
                    </span>
                    {item.missedBoosted && (
                      <span className="rounded-[4px] border border-amber-400/35 bg-amber-950/30 px-1.5 py-0.5 text-[10.5px] text-amber-200">
                        {t.planner.missedBoostTag}
                      </span>
                    )}
                    {item.quizBoosted && (
                      <span className="rounded-[4px] border border-sky-400/35 bg-sky-950/30 px-1.5 py-0.5 text-[10.5px] text-sky-200">
                        {t.planner.quizBoostTag}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-[#b4b4bc]">
                    {item.reason}
                  </p>
                </div>
                {onQuizSubject && (
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => onQuizSubject(item.subject)}
                    className="btn-ghost h-8 shrink-0 px-3 text-[12px] whitespace-nowrap self-start sm:self-center"
                  >
                    {t.planner.quizSubjectBtn}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Regenerate rest of the week + local persistence controls */}
      <div className="flex flex-col gap-3 rounded-[12px] border border-white/12 bg-[#0b0b0e]/85 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="regen-from-day"
              className="text-[12.5px] font-medium text-[#d8d8de]"
            >
              {t.planner.regenFromLabel}
            </label>
            <select
              id="regen-from-day"
              value={regenerateFromDay}
              disabled={isGenerating}
              onChange={(e) =>
                onChangeRegenerateFromDay(e.target.value as DayOfWeek)
              }
              className="h-9 rounded-[7px] border border-white/16 bg-black/75 px-2.5 text-[12.5px] text-white focus:border-white/40 focus:outline-none disabled:opacity-60"
            >
              {DAYS_OF_WEEK.map((d) => (
                <option key={d} value={d}>
                  {t.planner.days[d]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onRegenerateRestOfWeek}
              disabled={isGenerating}
              className="btn-solid h-9 px-3.5 text-[12.5px] whitespace-nowrap disabled:opacity-60"
            >
              {isGenerating ? t.planner.regeneratingBtn : t.planner.regenBtn}
            </button>
          </div>
          <p className="text-[12px] text-[#8d8d95]">{t.planner.regenHint}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
          <span className="text-[11.5px] text-[#8d8d95]">
            {t.planner.savedLocalNote}
          </span>
          <button
            type="button"
            onClick={onResetSavedPlan}
            disabled={isGenerating}
            className="h-8 rounded-[6px] border border-white/12 px-2.5 text-[12px] text-[#9a9a9a] hover:border-red-400/45 hover:text-red-200 disabled:opacity-50 whitespace-nowrap"
          >
            {t.planner.clearSavedBtn}
          </button>
        </div>
      </div>

      {/* Responsive stacked cards on phone, balanced multi-column grid on desktop */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {DAYS_OF_WEEK.map((day) => {
          const isDayOff = daysOffSet.has(day);
          const sessions = grouped.get(day) ?? [];
          const dayHours = plan.hoursByDay[day] ?? 0;
          const dayBusy = busyWindows.filter((bw) => bw.days.includes(day));

          return (
            <article
              key={day}
              className={`rounded-[12px] border p-4 ${
                isDayOff
                  ? "border-white/8 bg-white/[0.015]"
                  : "border-white/14 bg-[#0b0b0e]/90"
              }`}
            >
              <header className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <h3
                  className={`text-[14px] font-medium ${
                    isDayOff ? "text-[#7f7f87]" : "text-white"
                  }`}
                >
                  {t.planner.days[day]}
                </h3>
                {isDayOff ? (
                  <span className="text-[11px] uppercase tracking-[0.06em] text-[#7f7f87]">
                    {t.planner.dayOffBadge}
                  </span>
                ) : (
                  <span className="text-[12px] text-[#9a9a9a] tabular-nums">
                    {formatHours(dayHours)} / {formatHours(hoursPerDay)}{" "}
                    {t.planner.hrsUnit}
                  </span>
                )}
              </header>

              {dayBusy.length > 0 && !isDayOff && (
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {dayBusy.map((bw, bIdx) => (
                    <span
                      key={`${day}-bw-${bIdx}`}
                      className="rounded-[5px] border border-white/8 bg-white/[0.03] px-2 py-0.5 text-[11px] text-[#8d8d95] tabular-nums"
                    >
                      {bw.label}: {formatTime12Hour(bw.startTime)}–
                      {formatTime12Hour(bw.endTime)}
                    </span>
                  ))}
                </div>
              )}

              {isDayOff ? (
                <p className="py-3 text-[12.5px] text-[#7f7f87]">
                  {t.planner.restDayText}
                </p>
              ) : sessions.length === 0 ? (
                <p className="py-3 text-[12.5px] text-[#7f7f87]">
                  {t.planner.noSessionsText}
                </p>
              ) : (
                <ul className="space-y-2">
                  {sessions.map((session, idx) => {
                    const status = sessionStatuses[session.id] ?? "pending";
                    const prev = idx > 0 ? sessions[idx - 1] : null;
                    const prevEnd = prev ? parseTimeToMinutes(prev.endTime) : null;
                    const curStart = parseTimeToMinutes(session.startTime);
                    const gapMin =
                      prevEnd !== null && curStart !== null
                        ? curStart - prevEnd
                        : 0;
                    const showBreak = gapMin >= 10 && gapMin <= 60;

                    return (
                      <li key={session.id}>
                        {showBreak && (
                          <div
                            className="mb-2 flex items-center gap-2 px-1 text-[11px] text-[#7f7f87] tabular-nums"
                            aria-hidden="true"
                          >
                            <span className="h-px flex-1 bg-white/8" />
                            <span>
                              {gapMin} {t.planner.breakLabel}
                            </span>
                            <span className="h-px flex-1 bg-white/8" />
                          </div>
                        )}

                        <div
                          className={`rounded-[8px] border px-3 py-2.5 transition-colors ${
                            status === "done"
                              ? "border-emerald-400/35 bg-emerald-950/20"
                              : status === "missed"
                              ? "border-amber-400/40 bg-amber-950/20"
                              : "border-white/10 bg-black/50"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11.5px] text-[#b4b4bc] tabular-nums">
                            <span>
                              {formatTime12Hour(session.startTime)} –{" "}
                              {formatTime12Hour(session.endTime)}
                            </span>
                            <span
                              className={`rounded-[4px] border px-1.5 py-0.5 text-[10.5px] font-medium ${
                                session.sessionType === "revision"
                                  ? "border-sky-400/30 bg-sky-950/30 text-sky-200"
                                  : "border-white/12 bg-white/[0.04] text-[#c8c8d0]"
                              }`}
                            >
                              {session.sessionType === "revision"
                                ? t.planner.revisionBadge
                                : t.planner.studyBadge}
                            </span>
                          </div>

                          <div
                            className={`mt-1 text-[13.5px] font-medium break-words ${
                              status === "done"
                                ? "text-emerald-100"
                                : status === "missed"
                                ? "text-amber-100"
                                : "text-white"
                            }`}
                          >
                            {session.subject}
                          </div>

                          {session.topic && (
                            <p className="mt-0.5 text-[11.5px] font-medium text-[#d4d4dc] break-words">
                              {session.topic}
                            </p>
                          )}

                          <p className="mt-0.5 text-[12.5px] leading-snug text-[#9a9a9a] break-words">
                            {session.task}
                          </p>

                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              aria-pressed={status === "done"}
                              disabled={isGenerating}
                              onClick={() =>
                                onChangeSessionStatus(
                                  session.id,
                                  status === "done" ? "pending" : "done"
                                )
                              }
                              className={`rounded-[5px] border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                                status === "done"
                                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100"
                                  : "border-white/12 bg-white/[0.03] text-[#b4b4bc] hover:border-emerald-400/40 hover:text-white"
                              }`}
                            >
                              {t.planner.doneBtn}
                            </button>
                            <button
                              type="button"
                              aria-pressed={status === "missed"}
                              disabled={isGenerating}
                              onClick={() =>
                                onChangeSessionStatus(
                                  session.id,
                                  status === "missed" ? "pending" : "missed"
                                )
                              }
                              className={`rounded-[5px] border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                                status === "missed"
                                  ? "border-amber-400/60 bg-amber-500/20 text-amber-100"
                                  : "border-white/12 bg-white/[0.03] text-[#b4b4bc] hover:border-amber-400/40 hover:text-white"
                              }`}
                            >
                              {t.planner.missedBtn}
                            </button>
                            {status !== "pending" && (
                              <button
                                type="button"
                                disabled={isGenerating}
                                onClick={() =>
                                  onChangeSessionStatus(session.id, "pending")
                                }
                                className="px-1.5 py-1 text-[11px] text-[#8d8d95] hover:text-white"
                              >
                                {t.planner.resetStatusBtn}
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
