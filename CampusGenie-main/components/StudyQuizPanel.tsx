"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  MAX_QUIZ_SUBJECT_LENGTH,
  QUIZ_QUESTION_COUNT,
  type PublicQuizResponse,
  type QuizSubmissionResult,
} from "@/lib/quiz";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";

const QUIZ_RESULTS_STORAGE_KEY = "campusgenie_quiz_results_v1";
const MAX_SAVED_QUIZ_RESULTS = 15;
const QUIZ_TIMEOUT_MS = 45_000;
const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

interface StudyQuizPanelProps {
  plannerSubjects: string[];
  subject: string;
  onSubjectChange: (nextSubject: string) => void;
  onUpdateStudyPlan: (
    subject: string,
    weakTopics: string[],
    score: number,
    total: number
  ) => Promise<boolean>;
  isUpdatingPlan: boolean;
}

interface QuizGenerateErrorResponse {
  code?: string;
  error?: string;
}

interface QuizSubmitApiResponse {
  result?: QuizSubmissionResult;
  error?: string;
}

function loadSavedQuizResults(): QuizSubmissionResult[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUIZ_RESULTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is QuizSubmissionResult =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof item.quizId === "string" &&
          typeof item.subject === "string" &&
          typeof item.score === "number" &&
          typeof item.total === "number" &&
          Array.isArray(item.results)
      )
      .slice(0, MAX_SAVED_QUIZ_RESULTS);
  } catch {
    return [];
  }
}

export function StudyQuizPanel({
  plannerSubjects,
  subject,
  onSubjectChange,
  onUpdateStudyPlan,
  isUpdatingPlan,
}: StudyQuizPanelProps) {
  const { markUnauthenticated } = useAuth();
  const { language, t } = useLanguage();

  const [savedResults, setSavedResults] = useState<QuizSubmissionResult[]>(() =>
    loadSavedQuizResults()
  );

  const [activeQuiz, setActiveQuiz] = useState<PublicQuizResponse | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<number, number>
  >({});
  const [submissionResult, setSubmissionResult] =
    useState<QuizSubmissionResult | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generateError, setGenerateError] = useState<{
    message: string;
    isNoSyllabus: boolean;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [planUpdatedForQuizId, setPlanUpdatedForQuizId] = useState<
    string | null
  >(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        QUIZ_RESULTS_STORAGE_KEY,
        JSON.stringify(savedResults.slice(0, MAX_SAVED_QUIZ_RESULTS))
      );
    } catch {
      // Ignore storage quota or private mode issues
    }
  }, [savedResults]);

  const effectiveSubject = subject.trim();
  const answeredCount = activeQuiz
    ? activeQuiz.questions.reduce(
        (acc, _q, idx) =>
          typeof selectedAnswers[idx] === "number" ? acc + 1 : acc,
        0
      )
    : 0;

  const startQuiz = async (targetSubject?: string) => {
    if (isGenerating || isSubmitting) return;
    const chosen = (targetSubject ?? subject).replace(/\s+/g, " ").trim();
    if (!chosen) return;

    if (targetSubject !== undefined) {
      onSubjectChange(chosen);
    }

    setGenerateError(null);
    setSubmitError(null);
    setValidationError(null);
    setPlanUpdatedForQuizId(null);
    setSubmissionResult(null);
    setActiveQuiz(null);
    setSelectedAnswers({});
    setIsGenerating(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      QUIZ_TIMEOUT_MS
    );

    try {
      const response = await fetch("/api/quiz", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
          "x-language": language,
        },
        body: JSON.stringify({ subject: chosen, language }),
        signal: controller.signal,
      });

      const data = (await response
        .json()
        .catch(() => ({}))) as PublicQuizResponse & QuizGenerateErrorResponse;

      if (response.status === 401) {
        markUnauthenticated(data.error || t.authModal.sessionExpired);
        return;
      }

      if (!response.ok || !Array.isArray(data.questions) || !data.quizToken) {
        setGenerateError({
          message: data.error || t.quiz.genericError,
          isNoSyllabus: data.code === "NO_SYLLABUS" || response.status === 404,
        });
        return;
      }

      setActiveQuiz(data);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setGenerateError({
          message: t.quiz.timeoutError,
          isNoSyllabus: false,
        });
      } else {
        setGenerateError({
          message: t.quiz.networkError,
          isNoSyllabus: false,
        });
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsGenerating(false);
    }
  };

  const handleStartFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void startQuiz();
  };

  const handleSelectOption = (questionIndex: number, optionIndex: number) => {
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionIndex]: optionIndex,
    }));
    if (validationError) setValidationError(null);
    if (submitError) setSubmitError(null);
  };

  const submitQuizAnswers = async () => {
    if (!activeQuiz || isSubmitting || isGenerating) return;

    const answersArray: number[] = [];
    for (let i = 0; i < activeQuiz.questions.length; i += 1) {
      const choice = selectedAnswers[i];
      if (typeof choice !== "number") {
        setValidationError(t.quiz.unansweredWarning);
        return;
      }
      answersArray.push(choice);
    }

    setValidationError(null);
    setSubmitError(null);
    setIsSubmitting(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      QUIZ_TIMEOUT_MS
    );

    try {
      const response = await fetch("/api/quiz/submit", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
          "x-language": language,
        },
        body: JSON.stringify({
          quizToken: activeQuiz.quizToken,
          answers: answersArray,
          language,
        }),
        signal: controller.signal,
      });

      const data = (await response
        .json()
        .catch(() => ({}))) as QuizSubmitApiResponse;

      if (response.status === 401) {
        markUnauthenticated(data.error || t.authModal.sessionExpired);
        return;
      }

      if (!response.ok || !data.result) {
        setSubmitError(data.error || t.quiz.submitError);
        return;
      }

      const gradedResult = data.result;
      setSubmissionResult(gradedResult);
      setActiveQuiz(null);
      setSavedResults((prev) => {
        const filtered = prev.filter((r) => r.quizId !== gradedResult.quizId);
        return [gradedResult, ...filtered].slice(0, MAX_SAVED_QUIZ_RESULTS);
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setSubmitError(t.quiz.timeoutError);
      } else {
        setSubmitError(t.quiz.networkError);
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsSubmitting(false);
    }
  };

  const handleUpdatePlanClick = async (res: QuizSubmissionResult) => {
    if (isUpdatingPlan) return;
    const updated = await onUpdateStudyPlan(
      res.subject,
      res.weakTopics,
      res.score,
      res.total
    );
    if (updated) {
      setPlanUpdatedForQuizId(res.quizId);
    }
  };

  const handleClearSavedResults = () => {
    setSavedResults([]);
    setPlanUpdatedForQuizId(null);
    try {
      window.localStorage.removeItem(QUIZ_RESULTS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="space-y-6">
      {/* Subject picker + quiz launch card */}
      <form
        onSubmit={handleStartFormSubmit}
        noValidate
        className="rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 p-5 sm:p-6 space-y-5"
      >
        <div className="space-y-1">
          <div className="text-[11.5px] uppercase tracking-[0.06em] text-[#9a9a9a]">
            {t.quiz.badge}
          </div>
          <h2 className="text-[19px] sm:text-[21px] font-medium tracking-[-0.02em] text-white">
            {t.quiz.title}
          </h2>
          <p className="text-[13px] leading-relaxed text-[#9a9a9a]">
            {t.quiz.subtitle}
          </p>
        </div>

        {plannerSubjects.length > 0 && (
          <div className="space-y-2">
            <span className="block text-[12px] text-[#b8b8c0]">
              {t.quiz.plannerSubjectsLabel}
            </span>
            <div className="flex flex-wrap gap-2">
              {plannerSubjects.map((subj) => {
                const selected =
                  effectiveSubject.toLowerCase() === subj.toLowerCase();
                return (
                  <button
                    key={subj}
                    type="button"
                    aria-pressed={selected}
                    disabled={isGenerating || isSubmitting}
                    onClick={() => {
                      onSubjectChange(subj);
                      setGenerateError(null);
                    }}
                    className={`rounded-[7px] px-3 py-2 min-h-[40px] text-[13px] font-medium transition-all ${
                      selected
                        ? "metallic-active"
                        : "border border-white/12 bg-black/50 text-[#b4b4bc] hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="quiz-subject-input"
              className="mb-1.5 block text-[12.5px] text-[#b8b8c0]"
            >
              {t.quiz.subjectLabel}
            </label>
            <input
              id="quiz-subject-input"
              type="text"
              value={subject}
              maxLength={MAX_QUIZ_SUBJECT_LENGTH}
              onChange={(e) => {
                onSubjectChange(e.target.value);
                if (generateError) setGenerateError(null);
              }}
              placeholder={t.quiz.customSubjectPlaceholder}
              disabled={isGenerating || isSubmitting}
              className="h-11 w-full rounded-[8px] border border-white/14 bg-black/65 px-3.5 text-[14px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={!effectiveSubject || isGenerating || isSubmitting}
            className="btn-solid h-11 px-5 text-[13.5px] whitespace-nowrap disabled:opacity-50"
          >
            {isGenerating ? t.quiz.startingBtn : t.quiz.startBtn}
          </button>
        </div>

        <p className="text-[12px] text-[#8d8d95]">{t.quiz.groundedNote}</p>

        {isGenerating && (
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-white/10"
            aria-hidden="true"
          >
            <div className="cg-progress-bar h-full w-1/3 rounded-full bg-white/80" />
          </div>
        )}

        {generateError && (
          <div
            role={generateError.isNoSyllabus ? "status" : "alert"}
            className={`rounded-[9px] border px-4 py-3 text-[13px] leading-relaxed flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between ${
              generateError.isNoSyllabus
                ? "border-amber-400/35 bg-amber-950/25 text-amber-100"
                : "border-red-400/35 bg-red-950/25 text-red-100"
            }`}
          >
            <p className="min-w-0 flex-1">{generateError.message}</p>
            {!generateError.isNoSyllabus && (
              <button
                type="button"
                onClick={() => void startQuiz()}
                disabled={!effectiveSubject || isGenerating}
                className="btn-ghost h-9 px-3.5 text-[12.5px] whitespace-nowrap self-start sm:self-center"
              >
                {t.quiz.retryBtn}
              </button>
            )}
          </div>
        )}
      </form>

      {/* Active 5-question MCQ card list */}
      {activeQuiz && (
        <section
          aria-labelledby="active-quiz-heading"
          className="cg-enter rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col gap-2 border-b border-white/10 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h3
                id="active-quiz-heading"
                className="text-[17px] font-medium text-white break-words"
              >
                {activeQuiz.subject}
              </h3>
              {activeQuiz.syllabusSources.length > 0 && (
                <p className="mt-0.5 text-[11.5px] text-emerald-300/90 break-words">
                  {t.planner.syllabusUsedTag}:{" "}
                  {activeQuiz.syllabusSources.join(", ")}
                </p>
              )}
            </div>
            <span className="text-[12.5px] text-[#b4b4bc] tabular-nums whitespace-nowrap">
              {answeredCount} / {activeQuiz.questions.length || QUIZ_QUESTION_COUNT}{" "}
              {t.quiz.answeredProgress}
            </span>
          </div>

          <ol className="space-y-4">
            {activeQuiz.questions.map((question, qIndex) => {
              const selected = selectedAnswers[qIndex];
              return (
                <li
                  key={question.id}
                  className="rounded-[10px] border border-white/10 bg-black/45 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11.5px] font-medium text-[#9a9a9a] tabular-nums">
                      {t.quiz.questionLabel} {qIndex + 1} /{" "}
                      {activeQuiz.questions.length}
                    </span>
                    <span className="rounded-[5px] border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[11px] text-[#d4d4dc] break-words">
                      {question.topic}
                    </span>
                  </div>

                  <p className="text-[14.5px] leading-snug font-medium text-white break-words">
                    {question.prompt}
                  </p>

                  <div
                    role="radiogroup"
                    aria-label={`${t.quiz.questionLabel} ${qIndex + 1}`}
                    className="grid grid-cols-1 gap-2"
                  >
                    {question.options.map((option, optIndex) => {
                      const isChecked = selected === optIndex;
                      return (
                        <button
                          key={`${question.id}-opt-${optIndex}`}
                          type="button"
                          role="radio"
                          aria-checked={isChecked}
                          disabled={isSubmitting}
                          onClick={() => handleSelectOption(qIndex, optIndex)}
                          className={`flex min-h-[44px] w-full items-start gap-3 rounded-[8px] border px-3.5 py-2.5 text-left text-[13.5px] leading-snug transition-all ${
                            isChecked
                              ? "border-white/55 bg-white/12 text-white"
                              : "border-white/12 bg-black/50 text-[#c8c8d0] hover:border-white/28 hover:text-white"
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border text-[11px] font-medium tabular-nums ${
                              isChecked
                                ? "border-white bg-white text-black"
                                : "border-white/25 text-[#9a9a9a]"
                            }`}
                          >
                            {OPTION_LETTERS[optIndex]}
                          </span>
                          <span className="min-w-0 flex-1 break-words">
                            {option}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ol>

          {validationError && (
            <div
              role="alert"
              className="rounded-[8px] border border-amber-400/35 bg-amber-950/25 px-3.5 py-2.5 text-[12.5px] text-amber-100"
            >
              {validationError}
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-[8px] border border-red-400/35 bg-red-950/25 px-4 py-3 text-[13px] text-red-100 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="min-w-0 flex-1">{submitError}</p>
              <button
                type="button"
                onClick={() => void submitQuizAnswers()}
                disabled={isSubmitting}
                className="btn-ghost h-9 px-3.5 text-[12.5px] whitespace-nowrap self-start sm:self-center"
              >
                {t.quiz.retryBtn}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void submitQuizAnswers()}
              disabled={isSubmitting}
              className="btn-solid h-11 px-5 text-[13.5px] whitespace-nowrap disabled:opacity-60"
            >
              {isSubmitting ? t.quiz.submittingBtn : t.quiz.submitBtn}
            </button>
          </div>
        </section>
      )}

      {/* Graded result summary + weak topics + explanations */}
      {submissionResult && (
        <section
          aria-labelledby="quiz-result-heading"
          className="cg-enter rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="text-[12px] text-[#9a9a9a]">
                {t.quiz.scoreLabel} · {submissionResult.subject}
              </div>
              <h3
                id="quiz-result-heading"
                className="text-[26px] font-medium tracking-[-0.02em] text-white tabular-nums"
              >
                {submissionResult.score} / {submissionResult.total}{" "}
                <span className="text-[16px] font-normal text-[#9a9a9a]">
                  ({submissionResult.percentage}%)
                </span>
              </h3>
              {submissionResult.weakTopics.length === 0 && (
                <p className="text-[13px] text-emerald-300">
                  {t.quiz.perfectScoreNote}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {submissionResult.weakTopics.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleUpdatePlanClick(submissionResult)}
                  disabled={isUpdatingPlan}
                  className="btn-solid h-10 px-4 text-[13px] whitespace-nowrap disabled:opacity-60"
                >
                  {isUpdatingPlan
                    ? t.quiz.updatingPlanBtn
                    : t.quiz.updatePlanBtn}
                </button>
              )}
              <button
                type="button"
                onClick={() => void startQuiz(submissionResult.subject)}
                disabled={isGenerating}
                className="btn-ghost h-10 px-4 text-[13px] whitespace-nowrap"
              >
                {t.quiz.retakeBtn}
              </button>
            </div>
          </div>

          {planUpdatedForQuizId === submissionResult.quizId && (
            <div
              role="status"
              className="rounded-[8px] border border-emerald-400/35 bg-emerald-950/25 px-3.5 py-2.5 text-[13px] text-emerald-100"
            >
              {t.quiz.planUpdatedBanner}
            </div>
          )}

          {/* Weak topics */}
          <div className="space-y-2">
            <h4 className="text-[13px] font-medium text-[#d8d8de]">
              {t.quiz.weakTopicsHeading}
            </h4>
            {submissionResult.weakTopics.length === 0 ? (
              <p className="text-[12.5px] text-[#8d8d95]">
                {t.quiz.noWeakTopicsNote}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {submissionResult.weakTopics.map((topic) => (
                  <span
                    key={topic}
                    className="rounded-[6px] border border-amber-400/35 bg-amber-950/25 px-2.5 py-1 text-[12px] text-amber-100 break-words"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Per-question explanations */}
          <ol className="space-y-3">
            {submissionResult.results.map((item, idx) => (
              <li
                key={item.questionId}
                className={`rounded-[10px] border p-4 space-y-2 ${
                  item.isCorrect
                    ? "border-emerald-400/30 bg-emerald-950/15"
                    : "border-red-400/30 bg-red-950/15"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11.5px] font-medium text-[#9a9a9a] tabular-nums">
                      {t.quiz.questionLabel} {idx + 1}
                    </span>
                    <span className="rounded-[5px] border border-white/12 bg-black/40 px-2 py-0.5 text-[11px] text-[#d4d4dc]">
                      {item.topic}
                    </span>
                  </div>
                  <span
                    className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-medium ${
                      item.isCorrect
                        ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-100"
                        : "border-red-400/40 bg-red-500/20 text-red-100"
                    }`}
                  >
                    {item.isCorrect
                      ? t.quiz.correctBadge
                      : t.quiz.incorrectBadge}
                  </span>
                </div>

                <p className="text-[14px] font-medium text-white break-words">
                  {item.prompt}
                </p>

                <div className="space-y-1 text-[12.5px]">
                  <p
                    className={
                      item.isCorrect ? "text-emerald-200" : "text-red-200"
                    }
                  >
                    <span className="text-[#9a9a9a]">
                      {t.quiz.yourAnswerLabel}:{" "}
                    </span>
                    {OPTION_LETTERS[item.selectedIndex]}.{" "}
                    {item.options[item.selectedIndex] ?? ""}
                  </p>
                  {!item.isCorrect && (
                    <p className="text-emerald-200">
                      <span className="text-[#9a9a9a]">
                        {t.quiz.correctAnswerLabel}:{" "}
                      </span>
                      {OPTION_LETTERS[item.correctIndex]}.{" "}
                      {item.options[item.correctIndex] ?? ""}
                    </p>
                  )}
                </div>

                <p className="border-t border-white/8 pt-2 text-[12.5px] leading-relaxed text-[#c4c4cc] break-words">
                  <span className="font-medium text-white">
                    {t.quiz.explanationLabel}:{" "}
                  </span>
                  {item.explanation}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Browser-saved quiz history */}
      {savedResults.length > 0 && (
        <section
          aria-labelledby="saved-quiz-history-heading"
          className="rounded-[12px] border border-white/12 bg-[#0b0b0e]/85 p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                id="saved-quiz-history-heading"
                className="text-[14px] font-medium text-white"
              >
                {t.quiz.recentResultsTitle}
              </h3>
              <p className="text-[11.5px] text-[#8d8d95]">
                {t.quiz.savedLocalNote}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearSavedResults}
              className="h-8 rounded-[6px] border border-white/12 px-2.5 text-[12px] text-[#9a9a9a] hover:border-red-400/45 hover:text-red-200 whitespace-nowrap"
            >
              {t.quiz.clearResultsBtn}
            </button>
          </div>

          <ul className="space-y-2">
            {savedResults.map((entry) => (
              <li
                key={entry.quizId}
                className="flex flex-col gap-2 rounded-[8px] border border-white/8 bg-black/45 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSubmissionResult(entry);
                    setActiveQuiz(null);
                    setGenerateError(null);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13.5px] font-medium text-white">
                      {entry.subject}
                    </span>
                    <span className="text-[12px] text-[#b4b4bc] tabular-nums">
                      {entry.score}/{entry.total} ({entry.percentage}%)
                    </span>
                  </div>
                  {entry.weakTopics.length > 0 && (
                    <p className="mt-0.5 text-[11.5px] text-amber-200/90 break-words">
                      {t.quiz.weakTopicsHeading}: {entry.weakTopics.join(", ")}
                    </p>
                  )}
                </button>

                {entry.weakTopics.length > 0 && (
                  <button
                    type="button"
                    disabled={isUpdatingPlan}
                    onClick={() => void handleUpdatePlanClick(entry)}
                    className="btn-ghost h-8 px-3 text-[12px] whitespace-nowrap self-start sm:self-center"
                  >
                    {t.quiz.updatePlanBtn}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
