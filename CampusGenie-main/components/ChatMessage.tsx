"use client";

import { downloadEventIcs } from "@/lib/calendar";
import { UNKNOWN_ANSWERS, matchesUnknownAnswer } from "@/lib/i18n";
import type { ChatMessageItem } from "@/lib/types";
import { useLanguage } from "./LanguageProvider";
import { SourceList } from "./SourceList";

interface ChatMessageProps {
  message: ChatMessageItem;
  onRetry?: (promptText: string) => void;
  onSelectSuggestion?: (question: string) => void;
  fallbackSuggestions?: string[];
}

export function ChatMessage({
  message,
  onRetry,
  onSelectSuggestion,
  fallbackSuggestions,
}: ChatMessageProps) {
  const { language, t } = useLanguage();

  if (message.role === "user") {
    return (
      <div className="cg-enter flex justify-end">
        <div className="max-w-[85%] sm:max-w-[72%]">
          <div className="rounded-[12px] rounded-tr-[4px] border border-white/20 bg-gradient-to-br from-[#232329] via-[#16161b] to-[#111114] px-4 py-3 text-[14.5px] leading-relaxed text-white">
            <p className="whitespace-pre-wrap">{message.text}</p>
          </div>
          <div className="mt-1.5 flex items-center justify-end gap-2 text-[11px] text-[#7f7f87] tabular-nums">
            <span>{t.chat.you}</span>
            <span aria-hidden="true">·</span>
            <span>{message.timestamp}</span>
          </div>
        </div>
      </div>
    );
  }

  const isError = message.variant === "error";
  const isUnknown = message.variant === "unknown";
  const isGreeting = message.variant === "greeting";
  const displayText =
    isUnknown && matchesUnknownAnswer(message.text)
      ? UNKNOWN_ANSWERS[language]
      : message.text;
  const greetingChips =
    isGreeting && !message.isStreaming
      ? (message.suggestions && message.suggestions.length > 0
          ? message.suggestions
          : fallbackSuggestions ?? []
        ).slice(0, 4)
      : [];

  return (
    <div className="cg-enter flex justify-start">
      <div className="w-full max-w-[92%] sm:max-w-[84%]">
        <div
          className={`rounded-[12px] rounded-tl-[4px] border px-4 py-3.5 sm:px-5 sm:py-4 ${
            isError
              ? "border-red-400/35 bg-red-950/20"
              : isUnknown
              ? "border-white/14 bg-[#0d0d10]"
              : "border-white/14 bg-[#0b0b0e]/95"
          }`}
        >
          {/* Header line */}
          <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px]">
            <span className="font-medium text-white">CampusGenie</span>
            {!isGreeting && message.isSample && !message.isStreaming && (
              <span className="sample-tag">{t.chat.sampleTag}</span>
            )}
            {message.isStreaming && (
              <span className="text-[#9a9a9a]">· {t.chat.typing}</span>
            )}
            {isUnknown && !message.isStreaming && (
              <span className="text-[#9a9a9a]">· {t.chat.noSource}</span>
            )}
            {isError && (
              <span className="text-red-300">· {t.chat.requestFailed}</span>
            )}
          </div>

          <p
            className={`text-[14.5px] leading-relaxed whitespace-pre-wrap ${
              isError ? "text-red-100" : isUnknown ? "text-[#d8d8d8]" : "text-[#f2f2f5]"
            }`}
          >
            {displayText}
            {message.isStreaming && (
              <span
                className="ml-0.5 inline-block h-[14px] w-[2px] align-middle bg-white/75 animate-pulse"
                aria-hidden="true"
              />
            )}
          </p>

          {/* Error retry action */}
          {isError && onRetry && message.retryPrompt && (
            <div className="mt-3.5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onRetry(message.retryPrompt!)}
                className="btn-ghost h-9 px-3.5 text-[12.5px] whitespace-nowrap"
              >
                <svg
                  className="h-3.5 w-3.5 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <polyline points="3 3 3 8 8 8" />
                </svg>
                {t.chat.retry}
              </button>
              <span className="text-[12px] text-red-200/75">
                {t.chat.retryHint}
              </span>
            </div>
          )}

          {/* Upcoming event cards with Add to calendar export */}
          {!message.isStreaming &&
            !isError &&
            !isUnknown &&
            !isGreeting &&
            message.events &&
            message.events.length > 0 && (
              <div className="mt-4 border-t border-white/10 pt-3">
                <div className="mb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-[#8d8d95]">
                  {t.chat.upcomingEventsLabel}
                </div>
                <ul className="space-y-2">
                  {message.events.map((ev) => (
                    <li
                      key={ev.id}
                      className="flex flex-col gap-2 rounded-[8px] border border-white/10 bg-white/[0.03] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-white">
                          <span>{ev.title}</span>
                          {ev.isSample && (
                            <span className="sample-tag">{t.chat.sampleTag}</span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[12px] text-[#a8a8b2] tabular-nums">
                          {ev.date} · {ev.time} · {ev.venue}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadEventIcs(ev)}
                        className="btn-ghost h-8 self-start px-3 text-[12px] whitespace-nowrap sm:self-center shrink-0"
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
                    </li>
                  ))}
                </ul>
              </div>
            )}

          {/* Sources only render once a normal grounded answer has finished */}
          {!message.isStreaming &&
            !isError &&
            !isUnknown &&
            !isGreeting &&
            message.sources &&
            message.sources.length > 0 && (
              <SourceList sources={message.sources} />
            )}
        </div>

        {/* Clickable FAQ chips rendered directly below greeting replies */}
        {greetingChips.length > 0 && onSelectSuggestion && (
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {greetingChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onSelectSuggestion(chip)}
                className="btn-ghost w-full justify-between px-3.5 py-2.5 rounded-[9px] text-left text-[12.5px] leading-snug text-[#eaeaf0] whitespace-normal"
              >
                <span className="pr-2">{chip}</span>
                <svg
                  className="h-3.5 w-3.5 shrink-0 text-[#9a9a9a]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="7" y1="17" x2="17" y2="7" />
                  <polyline points="7 7 17 7 17 17" />
                </svg>
              </button>
            ))}
          </div>
        )}

        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#7f7f87] tabular-nums">
          <span>{t.chat.assistant}</span>
          <span aria-hidden="true">·</span>
          <span>{message.timestamp}</span>
        </div>
      </div>
    </div>
  );
}
