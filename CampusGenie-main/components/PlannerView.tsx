"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  CONFIDENCE_LEVELS,
  DAYS_OF_WEEK,
  DEFAULT_MAX_SESSION_MINUTES,
  MAX_BUSY_LABEL_LENGTH,
  MAX_BUSY_WINDOWS,
  MAX_HOURS_PER_DAY,
  MAX_SESSION_OPTIONS,
  MAX_SUBJECTS,
  MAX_SUBJECT_NAME_LENGTH,
  MAX_WEAK_TOPICS_LENGTH,
  MIN_HOURS_PER_DAY,
  PREFERRED_STUDY_TIMES,
  getCurrentDayOfWeekIST,
  validatePlannerRequest,
  type BusyWindow,
  type ConfidenceLevel,
  type DayOfWeek,
  type MissedSubjectSummary,
  type PreferredStudyTime,
  type SessionStatus,
  type StudySession,
  type ValidatedStudyPlan,
} from "@/lib/planner";
import { COLLEGE_NAME } from "@/lib/sample-data";
import { AppShell } from "./AppShell";
import { AuthGateCard } from "./AuthGateCard";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { LanguageSelector } from "./LanguageSelector";
import { StudyQuizPanel } from "./StudyQuizPanel";
import { WeeklyTimetable } from "./WeeklyTimetable";

interface SubjectRow {
  id: number;
  name: string;
  examDate: string;
  confidence: ConfidenceLevel;
  weakTopics: string;
}

interface BusyWindowRow {
  id: string;
  label: string;
  days: DayOfWeek[];
  startTime: string;
  endTime: string;
}

interface SavedPlannerResult {
  plan: ValidatedStudyPlan;
  daysOff: DayOfWeek[];
  hoursPerDay: number;
  busyWindows: BusyWindow[];
  preferredStudyTime: PreferredStudyTime;
  maxSessionMinutes: number;
}

interface PersistedPlannerState {
  version: 2;
  nextRowId: number;
  subjects: SubjectRow[];
  hoursPerDay: string;
  daysOff: DayOfWeek[];
  busyWindows: BusyWindowRow[];
  preferredStudyTime: PreferredStudyTime;
  maxSessionMinutes: number;
  result: SavedPlannerResult | null;
  sessionStatuses: Record<string, SessionStatus>;
  regenerateFromDay: DayOfWeek;
}

interface PlannerApiResponse {
  plan?: ValidatedStudyPlan;
  daysOff?: DayOfWeek[];
  hoursPerDay?: number;
  busyWindows?: BusyWindow[];
  preferredStudyTime?: PreferredStudyTime;
  maxSessionMinutes?: number;
  error?: string;
}

const PLANNER_TIMEOUT_MS = 60_000;
const PLANNER_STORAGE_KEY = "campusgenie_planner_state_v2";
const WEEKDAYS: DayOfWeek[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
];

function getDefaultExamDateString(daysAhead = 14): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function mergeWeakTopicsString(
  existingRaw: string,
  newTopics: string[]
): string {
  const existing = existingRaw
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const seen = new Set(existing.map((item) => item.toLowerCase()));
  const merged = [...existing];
  for (const topic of newTopics) {
    const clean = topic.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(clean);
    }
  }
  return merged.join(", ").slice(0, MAX_WEAK_TOPICS_LENGTH);
}

function createDefaultState(): PersistedPlannerState {
  return {
    version: 2,
    nextRowId: 3,
    subjects: [
      { id: 1, name: "", examDate: "", confidence: 3, weakTopics: "" },
      { id: 2, name: "", examDate: "", confidence: 3, weakTopics: "" },
    ],
    hoursPerDay: "3",
    daysOff: ["Sunday"],
    busyWindows: [],
    preferredStudyTime: "evening",
    maxSessionMinutes: DEFAULT_MAX_SESSION_MINUTES,
    result: null,
    sessionStatuses: {},
    regenerateFromDay: getCurrentDayOfWeekIST(),
  };
}

function loadSavedPlannerState(): PersistedPlannerState {
  const fallback = createDefaultState();
  if (typeof window === "undefined") return fallback;

  try {
    const raw = window.localStorage.getItem(PLANNER_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedPlannerState>;
    if (!parsed || parsed.version !== 2) return fallback;

    const subjects: SubjectRow[] =
      Array.isArray(parsed.subjects) && parsed.subjects.length > 0
        ? parsed.subjects.slice(0, MAX_SUBJECTS).map((s, idx) => ({
            id: typeof s?.id === "number" ? s.id : idx + 1,
            name: typeof s?.name === "string" ? s.name : "",
            examDate: typeof s?.examDate === "string" ? s.examDate : "",
            confidence:
              s?.confidence === 1 ||
              s?.confidence === 2 ||
              s?.confidence === 3 ||
              s?.confidence === 4 ||
              s?.confidence === 5
                ? s.confidence
                : 3,
            weakTopics: typeof s?.weakTopics === "string" ? s.weakTopics : "",
          }))
        : fallback.subjects;

    const maxId = subjects.reduce((m, s) => Math.max(m, s.id), 0);
    const nextRowId =
      typeof parsed.nextRowId === "number" && parsed.nextRowId > maxId
        ? parsed.nextRowId
        : maxId + 1;

    const busyWindows: BusyWindowRow[] = Array.isArray(parsed.busyWindows)
      ? parsed.busyWindows.slice(0, MAX_BUSY_WINDOWS).map((bw, idx) => ({
          id:
            typeof bw?.id === "string" && bw.id.trim()
              ? bw.id
              : `bw-saved-${idx}`,
          label: typeof bw?.label === "string" ? bw.label : "",
          days: Array.isArray(bw?.days)
            ? bw.days.filter((d): d is DayOfWeek => DAYS_OF_WEEK.includes(d))
            : [...WEEKDAYS],
          startTime: typeof bw?.startTime === "string" ? bw.startTime : "09:00",
          endTime: typeof bw?.endTime === "string" ? bw.endTime : "16:00",
        }))
      : [];

    const daysOff = Array.isArray(parsed.daysOff)
      ? parsed.daysOff.filter((d): d is DayOfWeek => DAYS_OF_WEEK.includes(d))
      : fallback.daysOff;

    const preferredStudyTime = PREFERRED_STUDY_TIMES.includes(
      parsed.preferredStudyTime as PreferredStudyTime
    )
      ? (parsed.preferredStudyTime as PreferredStudyTime)
      : fallback.preferredStudyTime;

    const maxSessionMinutes =
      typeof parsed.maxSessionMinutes === "number" &&
      parsed.maxSessionMinutes >= 30 &&
      parsed.maxSessionMinutes <= 180
        ? parsed.maxSessionMinutes
        : fallback.maxSessionMinutes;

    const regenerateFromDay = DAYS_OF_WEEK.includes(
      parsed.regenerateFromDay as DayOfWeek
    )
      ? (parsed.regenerateFromDay as DayOfWeek)
      : fallback.regenerateFromDay;

    return {
      version: 2,
      nextRowId,
      subjects,
      hoursPerDay:
        typeof parsed.hoursPerDay === "string" && parsed.hoursPerDay
          ? parsed.hoursPerDay
          : fallback.hoursPerDay,
      daysOff,
      busyWindows,
      preferredStudyTime,
      maxSessionMinutes,
      result:
        parsed.result &&
        typeof parsed.result === "object" &&
        parsed.result.plan &&
        Array.isArray(parsed.result.plan.sessions)
          ? parsed.result
          : null,
      sessionStatuses:
        parsed.sessionStatuses && typeof parsed.sessionStatuses === "object"
          ? parsed.sessionStatuses
          : {},
      regenerateFromDay,
    };
  } catch {
    return fallback;
  }
}

export function PlannerView() {
  const { status, openModal } = useAuth();
  const { t } = useLanguage();
  const autoPromptedRef = useRef(false);

  useEffect(() => {
    if (status === "unauthenticated" && !autoPromptedRef.current) {
      autoPromptedRef.current = true;
      openModal();
    } else if (status === "authenticated") {
      autoPromptedRef.current = false;
    }
  }, [status, openModal]);

  return (
    <AppShell activePath="/planner">
      {status === "loading" ? (
        <div
          className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center"
          role="status"
          aria-live="polite"
        >
          <div className="mb-3 flex items-center gap-1.5">
            <span className="typing-dot" />
            <span className="typing-dot" />
            <span className="typing-dot" />
          </div>
          <p className="text-[13.5px] text-[#9a9a9a]">{t.nav.checkingSession}</p>
        </div>
      ) : status === "unauthenticated" ? (
        <AuthGateCard area="planner" />
      ) : (
        <AuthenticatedPlannerWorkspace />
      )}
    </AppShell>
  );
}

function AuthenticatedPlannerWorkspace() {
  const { markUnauthenticated } = useAuth();
  const { language, t } = useLanguage();

  const [initial] = useState<PersistedPlannerState>(() =>
    loadSavedPlannerState()
  );

  const [nextRowId, setNextRowId] = useState<number>(initial.nextRowId);
  const [subjects, setSubjects] = useState<SubjectRow[]>(initial.subjects);
  const [hoursPerDay, setHoursPerDay] = useState<string>(initial.hoursPerDay);
  const [daysOff, setDaysOff] = useState<DayOfWeek[]>(initial.daysOff);
  const [busyWindows, setBusyWindows] = useState<BusyWindowRow[]>(
    initial.busyWindows
  );
  const [preferredStudyTime, setPreferredStudyTime] =
    useState<PreferredStudyTime>(initial.preferredStudyTime);
  const [maxSessionMinutes, setMaxSessionMinutes] = useState<number>(
    initial.maxSessionMinutes
  );

  const [result, setResult] = useState<SavedPlannerResult | null>(
    initial.result
  );
  const [sessionStatuses, setSessionStatuses] = useState<
    Record<string, SessionStatus>
  >(initial.sessionStatuses);
  const [regenerateFromDay, setRegenerateFromDay] = useState<DayOfWeek>(
    initial.regenerateFromDay
  );

  const [activeTab, setActiveTab] = useState<"plan" | "quiz">("plan");
  const [quizSubject, setQuizSubject] = useState<string>(
    () =>
      initial.subjects.find((s) => s.name.trim().length > 0)?.name.trim() ?? ""
  );
  const [planUpdatedBanner, setPlanUpdatedBanner] = useState<string | null>(
    null
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const payload: PersistedPlannerState = {
        version: 2,
        nextRowId,
        subjects,
        hoursPerDay,
        daysOff,
        busyWindows,
        preferredStudyTime,
        maxSessionMinutes,
        result,
        sessionStatuses,
        regenerateFromDay,
      };
      window.localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }, [
    nextRowId,
    subjects,
    hoursPerDay,
    daysOff,
    busyWindows,
    preferredStudyTime,
    maxSessionMinutes,
    result,
    sessionStatuses,
    regenerateFromDay,
  ]);

  const updateSubjectField = <K extends keyof Omit<SubjectRow, "id">>(
    id: number,
    field: K,
    value: SubjectRow[K]
  ) => {
    setSubjects((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const addSubject = () => {
    if (subjects.length >= MAX_SUBJECTS) return;
    setSubjects((prev) => [
      ...prev,
      { id: nextRowId, name: "", examDate: "", confidence: 3, weakTopics: "" },
    ]);
    setNextRowId((n) => n + 1);
  };

  const removeSubject = (id: number) => {
    if (subjects.length <= 1) return;
    setSubjects((prev) => prev.filter((row) => row.id !== id));
  };

  const toggleDayOff = (day: DayOfWeek) => {
    setDaysOff((prev) => {
      if (prev.includes(day)) {
        return prev.filter((d) => d !== day);
      }
      if (prev.length >= DAYS_OF_WEEK.length - 1) {
        setErrorMessage(t.planner.allDaysOffError);
        return prev;
      }
      setErrorMessage(null);
      return [...prev, day];
    });
  };

  const addBusyWindow = (preset?: {
    label: string;
    days: DayOfWeek[];
    startTime: string;
    endTime: string;
  }) => {
    if (busyWindows.length >= MAX_BUSY_WINDOWS) return;
    const newId = `bw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setBusyWindows((prev) => [
      ...prev,
      {
        id: newId,
        label: preset?.label ?? "",
        days: preset?.days ?? [...WEEKDAYS],
        startTime: preset?.startTime ?? "09:00",
        endTime: preset?.endTime ?? "16:00",
      },
    ]);
  };

  const updateBusyWindow = <K extends keyof Omit<BusyWindowRow, "id">>(
    id: string,
    field: K,
    value: BusyWindowRow[K]
  ) => {
    setBusyWindows((prev) =>
      prev.map((bw) => (bw.id === id ? { ...bw, [field]: value } : bw))
    );
  };

  const toggleBusyDay = (id: string, day: DayOfWeek) => {
    setBusyWindows((prev) =>
      prev.map((bw) => {
        if (bw.id !== id) return bw;
        const has = bw.days.includes(day);
        const nextDays = has
          ? bw.days.filter((d) => d !== day)
          : DAYS_OF_WEEK.filter((d) => d === day || bw.days.includes(d));
        return { ...bw, days: nextDays };
      })
    );
  };

  const removeBusyWindow = (id: string) => {
    setBusyWindows((prev) => prev.filter((bw) => bw.id !== id));
  };

  const runGenerate = async (
    mode: "full" | "regenerate" = "full",
    overrides?: {
      subjects?: SubjectRow[];
      quizWeakSubjects?: Record<string, string[]>;
    }
  ): Promise<boolean> => {
    if (isGenerating) return false;

    const effectiveSubjects = overrides?.subjects ?? subjects;
    const isRegen = mode === "regenerate" && Boolean(result?.plan);
    const regenIdx = DAYS_OF_WEEK.indexOf(regenerateFromDay);

    const lockedSessions: StudySession[] = [];
    const missedSubjects: Record<string, MissedSubjectSummary> = {};

    if (isRegen && result?.plan) {
      for (const session of result.plan.sessions) {
        const sDayIdx = DAYS_OF_WEEK.indexOf(session.day);
        const st = sessionStatuses[session.id] ?? "pending";

        if (st === "missed") {
          const entry = missedSubjects[session.subject] ?? {
            count: 0,
            topics: [],
          };
          entry.count += 1;
          if (session.topic && !entry.topics!.includes(session.topic)) {
            entry.topics!.push(session.topic);
          }
          missedSubjects[session.subject] = entry;
        }

        // Preserve earlier days before regenerateFromDay AND any done sessions on/after regenerateFromDay
        if (sDayIdx < regenIdx || st === "done") {
          lockedSessions.push(session);
        }
      }
    }

    const requestCandidate = {
      subjects: effectiveSubjects.map((s) => ({
        name: s.name,
        examDate: s.examDate,
        confidence: s.confidence,
        ...(s.weakTopics.trim() ? { weakTopics: s.weakTopics.trim() } : {}),
      })),
      hoursPerDay: Number(hoursPerDay),
      daysOff,
      busyWindows: busyWindows.map((bw) => ({
        id: bw.id,
        label: bw.label.trim() || "Busy",
        days: bw.days,
        startTime: bw.startTime,
        endTime: bw.endTime,
      })),
      preferredStudyTime,
      maxSessionMinutes,
      ...(overrides?.quizWeakSubjects &&
      Object.keys(overrides.quizWeakSubjects).length > 0
        ? { quizWeakSubjects: overrides.quizWeakSubjects }
        : {}),
      ...(isRegen
        ? {
            regenerateFromDay,
            lockedSessions,
            missedSubjects,
          }
        : {}),
    };

    const validation = validatePlannerRequest(requestCandidate, language);
    if (!validation.ok) {
      setErrorMessage(validation.error);
      return false;
    }

    setErrorMessage(null);
    setPlanUpdatedBanner(null);
    setIsGenerating(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      PLANNER_TIMEOUT_MS
    );

    try {
      const response = await fetch("/api/planner", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
          "x-language": language,
        },
        body: JSON.stringify({ ...validation.data, language }),
        signal: controller.signal,
      });

      const data = (await response.json().catch(() => ({}))) as PlannerApiResponse;

      if (response.status === 401) {
        markUnauthenticated(data.error || t.authModal.sessionExpired);
        return false;
      }

      if (!response.ok || !data.plan) {
        setErrorMessage(data.error || t.planner.genericError);
        return false;
      }

      const nextResult: SavedPlannerResult = {
        plan: data.plan,
        daysOff: Array.isArray(data.daysOff)
          ? data.daysOff
          : validation.data.daysOff,
        hoursPerDay:
          typeof data.hoursPerDay === "number"
            ? data.hoursPerDay
            : validation.data.hoursPerDay,
        busyWindows: Array.isArray(data.busyWindows)
          ? data.busyWindows
          : validation.data.busyWindows,
        preferredStudyTime:
          data.preferredStudyTime ?? validation.data.preferredStudyTime,
        maxSessionMinutes:
          typeof data.maxSessionMinutes === "number"
            ? data.maxSessionMinutes
            : validation.data.maxSessionMinutes,
      };

      setResult(nextResult);

      if (isRegen) {
        // Keep statuses for locked sessions that survived into the regenerated plan
        const lockedIds = new Set(lockedSessions.map((s) => s.id));
        const nextStatuses: Record<string, SessionStatus> = {};
        for (const session of data.plan.sessions) {
          if (lockedIds.has(session.id) && sessionStatuses[session.id]) {
            nextStatuses[session.id] = sessionStatuses[session.id];
          }
        }
        setSessionStatuses(nextStatuses);
      } else {
        setSessionStatuses({});
      }

      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setErrorMessage(t.planner.timeoutError);
      } else {
        setErrorMessage(t.planner.networkError);
      }
      return false;
    } finally {
      window.clearTimeout(timeoutId);
      setIsGenerating(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runGenerate("full");
  };

  const handleStartQuizForSubject = (subjectName: string) => {
    setQuizSubject(subjectName);
    setActiveTab("quiz");
  };

  const handleUpdatePlanFromQuiz = async (
    subjectName: string,
    weakTopics: string[],
    score: number,
    total: number
  ): Promise<boolean> => {
    const cleanSubject = subjectName.trim();
    if (!cleanSubject) return false;

    const targetIdx = subjects.findIndex(
      (s) => s.name.trim().toLowerCase() === cleanSubject.toLowerCase()
    );

    const adjustConfidence = (current: ConfidenceLevel): ConfidenceLevel => {
      if (total <= 0) return current;
      const ratio = score / total;
      if (ratio <= 0.4) return 1;
      if (ratio <= 0.6) return Math.min(current, 2) as ConfidenceLevel;
      if (ratio < 1) return Math.min(current, 3) as ConfidenceLevel;
      return current;
    };

    let targetCanonicalName = cleanSubject;
    let nextSubjects: SubjectRow[] = [...subjects];

    if (targetIdx >= 0) {
      const existing = subjects[targetIdx];
      targetCanonicalName = existing.name.trim() || cleanSubject;
      nextSubjects = subjects.map((row, idx) =>
        idx === targetIdx
          ? {
              ...row,
              name: targetCanonicalName,
              examDate: row.examDate || getDefaultExamDateString(14),
              confidence: adjustConfidence(row.confidence),
              weakTopics: mergeWeakTopicsString(row.weakTopics, weakTopics),
            }
          : row
      );
    } else {
      const blankIdx = subjects.findIndex((s) => !s.name.trim());
      if (blankIdx >= 0) {
        nextSubjects = subjects.map((row, idx) =>
          idx === blankIdx
            ? {
                ...row,
                name: cleanSubject,
                examDate: row.examDate || getDefaultExamDateString(14),
                confidence: adjustConfidence(3),
                weakTopics: mergeWeakTopicsString("", weakTopics),
              }
            : row
        );
      } else if (subjects.length < MAX_SUBJECTS) {
        nextSubjects = [
          ...subjects,
          {
            id: nextRowId,
            name: cleanSubject,
            examDate: getDefaultExamDateString(14),
            confidence: adjustConfidence(3),
            weakTopics: mergeWeakTopicsString("", weakTopics),
          },
        ];
        setNextRowId((n) => n + 1);
      }
    }

    // Filter out untouched blank rows only if we already have at least one valid subject
    const filledRows = nextSubjects.filter((s) => s.name.trim().length > 0);
    if (filledRows.length > 0) {
      nextSubjects = filledRows;
    }

    setSubjects(nextSubjects);

    const ok = await runGenerate("full", {
      subjects: nextSubjects,
      quizWeakSubjects:
        weakTopics.length > 0 ? { [targetCanonicalName]: weakTopics } : undefined,
    });

    if (ok) {
      setPlanUpdatedBanner(t.quiz.planUpdatedBanner);
      setActiveTab("plan");
    } else {
      setActiveTab("plan");
    }
    return ok;
  };

  const handleChangeSessionStatus = (
    sessionId: string,
    nextStatus: SessionStatus
  ) => {
    setSessionStatuses((prev) => {
      if (nextStatus === "pending") {
        const copy = { ...prev };
        delete copy[sessionId];
        return copy;
      }
      return { ...prev, [sessionId]: nextStatus };
    });
  };

  const handleResetSavedPlan = () => {
    const fresh = createDefaultState();
    setResult(null);
    setSessionStatuses({});
    setErrorMessage(null);
    setRegenerateFromDay(fresh.regenerateFromDay);
    try {
      window.localStorage.removeItem(PLANNER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[980px] flex-1 flex-col px-4 py-8 sm:px-8 sm:py-12">
      <header className="mb-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#9a9a9a]">
            <span>{COLLEGE_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>{t.planner.badge}</span>
          </div>
          <LanguageSelector variant="compact" />
        </div>
        <h1 className="text-[30px] sm:text-[40px] font-medium tracking-[-0.04em] leading-[1.12] text-white [text-wrap:balance]">
          {t.planner.titlePrefix}{" "}
          <span className="font-editorial text-[1.12em] text-[#b4b4bc]">
            {t.planner.titleAccent}
          </span>
        </h1>
        <p className="mt-3 max-w-[640px] text-[14.5px] sm:text-[15px] leading-relaxed text-[#9a9a9a]">
          {t.planner.description}
        </p>
      </header>

      {/* Study Plan / Quiz me switcher */}
      <div
        role="tablist"
        aria-label={t.planner.badge}
        className="mb-6 grid grid-cols-2 gap-2 rounded-[10px] border border-white/12 bg-[#0b0b0e]/90 p-1.5 sm:inline-grid sm:w-auto sm:min-w-[300px]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "plan"}
          onClick={() => setActiveTab("plan")}
          className={`h-10 rounded-[7px] px-4 text-[13.5px] font-medium transition-all whitespace-nowrap ${
            activeTab === "plan"
              ? "metallic-active"
              : "text-[#9a9a9a] hover:text-white"
          }`}
        >
          {t.planner.tabPlan}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "quiz"}
          onClick={() => setActiveTab("quiz")}
          className={`h-10 rounded-[7px] px-4 text-[13.5px] font-medium transition-all whitespace-nowrap ${
            activeTab === "quiz"
              ? "metallic-active"
              : "text-[#9a9a9a] hover:text-white"
          }`}
        >
          {t.planner.tabQuiz}
        </button>
      </div>

      {planUpdatedBanner && activeTab === "plan" && (
        <div
          role="status"
          className="mb-5 flex items-center justify-between gap-3 rounded-[9px] border border-emerald-400/35 bg-emerald-950/25 px-4 py-3 text-[13px] text-emerald-100"
        >
          <span>{planUpdatedBanner}</span>
          <button
            type="button"
            onClick={() => setPlanUpdatedBanner(null)}
            className="text-[12px] text-emerald-200/80 hover:text-white shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      <div className={activeTab === "plan" ? "block" : "hidden"}>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 p-5 sm:p-6 space-y-7"
      >
        {/* Subjects, exam dates, confidence & weak topics */}
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-medium text-white">
                {t.planner.subjectsTitle}
              </h2>
              <p className="text-[12.5px] text-[#8d8d95]">
                {t.planner.subjectsHint}
              </p>
            </div>
            <button
              type="button"
              onClick={addSubject}
              disabled={subjects.length >= MAX_SUBJECTS || isGenerating}
              className="btn-ghost h-9 px-3.5 text-[12.5px] whitespace-nowrap"
            >
              {t.planner.addSubject}
            </button>
          </div>

          <div className="space-y-3">
            {subjects.map((row, idx) => (
              <div
                key={row.id}
                className="rounded-[10px] border border-white/10 bg-black/45 p-3.5 space-y-3"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_185px_auto] sm:items-end">
                  <div>
                    <label
                      htmlFor={`subject-name-${row.id}`}
                      className="mb-1 block text-[12px] text-[#b8b8c0]"
                    >
                      {t.planner.subjectNum} {idx + 1}
                    </label>
                    <input
                      id={`subject-name-${row.id}`}
                      type="text"
                      value={row.name}
                      maxLength={MAX_SUBJECT_NAME_LENGTH}
                      onChange={(e) =>
                        updateSubjectField(row.id, "name", e.target.value)
                      }
                      placeholder={t.planner.subjectPlaceholder}
                      disabled={isGenerating}
                      className="h-10 w-full rounded-[7px] border border-white/14 bg-black/65 px-3 text-[13.5px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`subject-date-${row.id}`}
                      className="mb-1 block text-[12px] text-[#b8b8c0]"
                    >
                      {t.planner.examDateLabel}
                    </label>
                    <input
                      id={`subject-date-${row.id}`}
                      type="date"
                      value={row.examDate}
                      onChange={(e) =>
                        updateSubjectField(row.id, "examDate", e.target.value)
                      }
                      disabled={isGenerating}
                      className="h-10 w-full rounded-[7px] border border-white/14 bg-black/65 px-3 text-[13.5px] text-white focus:border-white/40 focus:outline-none disabled:opacity-60 [color-scheme:dark]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => removeSubject(row.id)}
                    disabled={subjects.length <= 1 || isGenerating}
                    aria-label={`${t.planner.remove} ${t.planner.subjectNum} ${idx + 1}`}
                    className="h-10 rounded-[7px] border border-white/12 px-3 text-[12.5px] text-[#9a9a9a] hover:border-red-400/45 hover:text-red-200 disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {t.planner.remove}
                  </button>
                </div>

                {/* Confidence 1-5 + Weak topics */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-[270px_1fr] lg:items-end border-t border-white/8 pt-2.5">
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
                      <span className="text-[#b8b8c0]">
                        {t.planner.confidenceLabel}
                      </span>
                      <span className="text-[#8d8d95]">
                        {
                          t.planner.confidenceScale[
                            String(row.confidence) as "1" | "2" | "3" | "4" | "5"
                          ]
                        }
                      </span>
                    </div>
                    <div
                      className="grid grid-cols-5 gap-1.5"
                      role="group"
                      aria-label={`${t.planner.confidenceLabel} - ${
                        row.name || `${t.planner.subjectNum} ${idx + 1}`
                      }`}
                    >
                      {CONFIDENCE_LEVELS.map((level) => {
                        const active = row.confidence === level;
                        return (
                          <button
                            key={level}
                            type="button"
                            aria-pressed={active}
                            disabled={isGenerating}
                            onClick={() =>
                              updateSubjectField(row.id, "confidence", level)
                            }
                            className={`h-9 rounded-[6px] text-[13px] font-medium tabular-nums transition-all ${
                              active
                                ? "metallic-active"
                                : "border border-white/12 bg-black/50 text-[#9a9a9a] hover:border-white/25 hover:text-white"
                            }`}
                          >
                            {level}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-1 flex justify-between text-[10.5px] text-[#787882]">
                      <span>{t.planner.confidenceLowHint}</span>
                      <span>{t.planner.confidenceHighHint}</span>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`subject-weak-${row.id}`}
                      className="mb-1 block text-[12px] text-[#b8b8c0]"
                    >
                      {t.planner.weakTopicsLabel}
                    </label>
                    <input
                      id={`subject-weak-${row.id}`}
                      type="text"
                      value={row.weakTopics}
                      maxLength={MAX_WEAK_TOPICS_LENGTH}
                      onChange={(e) =>
                        updateSubjectField(row.id, "weakTopics", e.target.value)
                      }
                      placeholder={t.planner.weakTopicsPlaceholder}
                      disabled={isGenerating}
                      className="h-9 w-full rounded-[7px] border border-white/14 bg-black/65 px-3 text-[13px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Hours/day + Preferred Study Time + Longest Session */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[190px_1fr]">
          <div>
            <label
              htmlFor="hours-per-day"
              className="mb-1.5 block text-[14px] font-medium text-white"
            >
              {t.planner.hoursLabel}
            </label>
            <input
              id="hours-per-day"
              type="number"
              inputMode="decimal"
              min={MIN_HOURS_PER_DAY}
              max={MAX_HOURS_PER_DAY}
              step={0.5}
              value={hoursPerDay}
              onChange={(e) => setHoursPerDay(e.target.value)}
              disabled={isGenerating}
              className="h-11 w-full rounded-[8px] border border-white/14 bg-black/65 px-3.5 text-[14px] text-white tabular-nums focus:border-white/40 focus:outline-none disabled:opacity-60"
            />
            <p className="mt-1.5 text-[12px] text-[#8d8d95]">
              {t.planner.hoursHint}
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <span className="mb-1.5 block text-[14px] font-medium text-white">
                {t.planner.preferredTimeLabel}
              </span>
              <div className="flex flex-wrap gap-2">
                {PREFERRED_STUDY_TIMES.map((pref) => {
                  const selected = preferredStudyTime === pref;
                  return (
                    <button
                      key={pref}
                      type="button"
                      aria-pressed={selected}
                      disabled={isGenerating}
                      onClick={() => setPreferredStudyTime(pref)}
                      className={`rounded-[7px] px-3 py-2 min-h-[38px] text-[12.5px] font-medium transition-all whitespace-nowrap ${
                        selected
                          ? "metallic-active"
                          : "border border-white/12 bg-black/45 text-[#9a9a9a] hover:text-white hover:border-white/25"
                      }`}
                    >
                      {t.planner.preferredTimes[pref]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-[14px] font-medium text-white">
                {t.planner.maxSessionLabel}
              </span>
              <div className="flex flex-wrap gap-2">
                {MAX_SESSION_OPTIONS.map((mins) => {
                  const selected = maxSessionMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      aria-pressed={selected}
                      disabled={isGenerating}
                      onClick={() => setMaxSessionMinutes(mins)}
                      className={`rounded-[7px] px-3 py-2 min-h-[38px] text-[12.5px] font-medium tabular-nums transition-all whitespace-nowrap ${
                        selected
                          ? "metallic-active"
                          : "border border-white/12 bg-black/45 text-[#9a9a9a] hover:text-white hover:border-white/25"
                      }`}
                    >
                      {mins} {t.planner.maxSessionUnit}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Days off */}
        <div>
          <span className="mb-1.5 block text-[14px] font-medium text-white">
            {t.planner.daysOffLabel}
          </span>
          <div className="flex flex-wrap gap-2">
            {DAYS_OF_WEEK.map((day) => {
              const selected = daysOff.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={selected}
                  disabled={isGenerating}
                  onClick={() => toggleDayOff(day)}
                  className={`rounded-[7px] px-3 py-2 min-h-[40px] text-[13px] font-medium transition-all duration-150 whitespace-nowrap ${
                    selected
                      ? "metallic-active"
                      : "border border-white/12 bg-black/45 text-[#9a9a9a] hover:text-white hover:border-white/25"
                  }`}
                >
                  {t.planner.daysShort[day]}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[12px] text-[#8d8d95]">
            {t.planner.daysOffHint}
          </p>
        </div>

        {/* College & work busy hours */}
        <div className="border-t border-white/10 pt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[14.5px] font-medium text-white">
                {t.planner.busyHoursTitle}
              </h2>
              <p className="text-[12px] text-[#8d8d95]">
                {t.planner.busyHoursHint}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyWindows.length >= MAX_BUSY_WINDOWS || isGenerating}
                onClick={() =>
                  addBusyWindow({
                    label: "College",
                    days: [...WEEKDAYS],
                    startTime: "09:00",
                    endTime: "16:00",
                  })
                }
                className="btn-ghost h-8 px-2.5 text-[12px] whitespace-nowrap"
              >
                {t.planner.presetCollegeBtn}
              </button>
              <button
                type="button"
                disabled={busyWindows.length >= MAX_BUSY_WINDOWS || isGenerating}
                onClick={() =>
                  addBusyWindow({
                    label: "Work",
                    days: [...WEEKDAYS],
                    startTime: "17:00",
                    endTime: "20:00",
                  })
                }
                className="btn-ghost h-8 px-2.5 text-[12px] whitespace-nowrap"
              >
                {t.planner.presetWorkBtn}
              </button>
              <button
                type="button"
                disabled={busyWindows.length >= MAX_BUSY_WINDOWS || isGenerating}
                onClick={() => addBusyWindow()}
                className="btn-ghost h-8 px-3 text-[12px] whitespace-nowrap"
              >
                {t.planner.addBusyBtn}
              </button>
            </div>
          </div>

          {busyWindows.length === 0 ? (
            <p className="rounded-[8px] border border-dashed border-white/10 bg-black/25 px-3.5 py-2.5 text-[12.5px] text-[#7f7f87]">
              {t.planner.noBusyBlocks}
            </p>
          ) : (
            <div className="space-y-2.5">
              {busyWindows.map((bw) => (
                <div
                  key={bw.id}
                  className="rounded-[9px] border border-white/10 bg-black/45 p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_130px_130px_auto] sm:items-end">
                    <div>
                      <label
                        htmlFor={`busy-label-${bw.id}`}
                        className="mb-1 block text-[11.5px] text-[#b8b8c0]"
                      >
                        {t.planner.busyHoursTitle}
                      </label>
                      <input
                        id={`busy-label-${bw.id}`}
                        type="text"
                        value={bw.label}
                        maxLength={MAX_BUSY_LABEL_LENGTH}
                        onChange={(e) =>
                          updateBusyWindow(bw.id, "label", e.target.value)
                        }
                        placeholder={t.planner.busyLabelPlaceholder}
                        disabled={isGenerating}
                        className="h-9 w-full rounded-[7px] border border-white/14 bg-black/65 px-3 text-[13px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`busy-start-${bw.id}`}
                        className="mb-1 block text-[11.5px] text-[#b8b8c0]"
                      >
                        {t.planner.busyFromLabel}
                      </label>
                      <input
                        id={`busy-start-${bw.id}`}
                        type="time"
                        value={bw.startTime}
                        onChange={(e) =>
                          updateBusyWindow(bw.id, "startTime", e.target.value)
                        }
                        disabled={isGenerating}
                        className="h-9 w-full rounded-[7px] border border-white/14 bg-black/65 px-2.5 text-[13px] text-white focus:border-white/40 focus:outline-none [color-scheme:dark]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`busy-end-${bw.id}`}
                        className="mb-1 block text-[11.5px] text-[#b8b8c0]"
                      >
                        {t.planner.busyToLabel}
                      </label>
                      <input
                        id={`busy-end-${bw.id}`}
                        type="time"
                        value={bw.endTime}
                        onChange={(e) =>
                          updateBusyWindow(bw.id, "endTime", e.target.value)
                        }
                        disabled={isGenerating}
                        className="h-9 w-full rounded-[7px] border border-white/14 bg-black/65 px-2.5 text-[13px] text-white focus:border-white/40 focus:outline-none [color-scheme:dark]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => removeBusyWindow(bw.id)}
                      disabled={isGenerating}
                      className="h-9 rounded-[7px] border border-white/12 px-3 text-[12px] text-[#9a9a9a] hover:border-red-400/45 hover:text-red-200 whitespace-nowrap"
                    >
                      {t.planner.remove}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {DAYS_OF_WEEK.map((day) => {
                      const active = bw.days.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          aria-pressed={active}
                          disabled={isGenerating}
                          onClick={() => toggleBusyDay(bw.id, day)}
                          className={`rounded-[5px] px-2.5 py-1 text-[11.5px] font-medium transition-all ${
                            active
                              ? "border border-white/40 bg-white/15 text-white"
                              : "border border-white/10 bg-black/40 text-[#8d8d95] hover:text-white"
                          }`}
                        >
                          {t.planner.daysShort[day]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-[8px] border border-red-400/35 bg-red-950/25 px-4 py-3 text-[13px] leading-relaxed text-red-100"
          >
            <p>{errorMessage}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={isGenerating}
            className="btn-solid h-11 px-5 text-[13.5px] whitespace-nowrap"
          >
            {isGenerating
              ? t.planner.generatingBtn
              : errorMessage
              ? t.planner.tryAgainBtn
              : t.planner.generateBtn}
          </button>
          <span className="text-[12px] text-[#8d8d95]">
            {t.planner.privacyNote}
          </span>
        </div>

        {isGenerating && (
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-white/10"
            aria-hidden="true"
          >
            <div className="cg-progress-bar h-full w-1/3 rounded-full bg-white/80" />
          </div>
        )}
      </form>

      {result && (
        <WeeklyTimetable
          plan={result.plan}
          daysOff={result.daysOff}
          hoursPerDay={result.hoursPerDay}
          busyWindows={result.busyWindows}
          sessionStatuses={sessionStatuses}
          onChangeSessionStatus={handleChangeSessionStatus}
          regenerateFromDay={regenerateFromDay}
          onChangeRegenerateFromDay={setRegenerateFromDay}
          onRegenerateRestOfWeek={() => void runGenerate("regenerate")}
          onResetSavedPlan={handleResetSavedPlan}
          isGenerating={isGenerating}
          onQuizSubject={handleStartQuizForSubject}
        />
      )}
      </div>

      <div className={activeTab === "quiz" ? "block" : "hidden"}>
        <StudyQuizPanel
          plannerSubjects={Array.from(
            new Set(
              subjects
                .map((s) => s.name.trim())
                .filter((name) => name.length > 0)
            )
          )}
          subject={quizSubject}
          onSubjectChange={setQuizSubject}
          onUpdateStudyPlan={handleUpdatePlanFromQuiz}
          isUpdatingPlan={isGenerating}
        />
      </div>
    </div>
  );
}
