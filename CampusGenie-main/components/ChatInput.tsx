"use client";

import type { FormEvent, KeyboardEvent } from "react";
import { MAX_QUESTION_LENGTH } from "@/lib/sample-knowledge";
import { useLanguage } from "./LanguageProvider";

interface ChatInputProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  placeholder?: string;
}

export function ChatInput({
  value,
  onChange,
  onSubmit,
  disabled = false,
  placeholder,
}: ChatInputProps) {
  const { t } = useLanguage();
  const resolvedPlaceholder = placeholder ?? t.chat.inputPlaceholder;

  const trimmedLength = value.trim().length;
  const charCount = value.length;
  const isOverLimit = charCount > MAX_QUESTION_LENGTH;
  const isNearLimit = charCount >= MAX_QUESTION_LENGTH - 60 && !isOverLimit;
  const canSend = !disabled && trimmedLength > 0 && !isOverLimit;

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (canSend) onSubmit();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) onSubmit();
    }
  };

  const disabledReason = disabled
    ? t.chat.waitingHint
    : isOverLimit
    ? t.chat.overLimitHint
    : trimmedLength === 0
    ? t.chat.typeToEnable
    : "";

  return (
    <form
      onSubmit={handleFormSubmit}
      className={`rounded-[12px] border bg-[#0b0b0e]/95 p-2 transition-colors ${
        isOverLimit
          ? "border-red-400/50"
          : "border-white/16 focus-within:border-white/38"
      }`}
    >
      <div className="flex items-end gap-2">
        <label htmlFor="campus-chat-input" className="sr-only">
          {t.chat.inputAriaLabel}
        </label>
        <textarea
          id="campus-chat-input"
          rows={1}
          value={value}
          maxLength={MAX_QUESTION_LENGTH}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={disabled ? t.chat.inputWaiting : resolvedPlaceholder}
          className="flex-1 resize-none bg-transparent px-2.5 py-2 text-[14.5px] leading-relaxed text-white placeholder:text-[#7f7f87] focus:outline-none disabled:opacity-60 min-h-[42px] max-h-[140px]"
        />
        <button
          type="submit"
          disabled={!canSend}
          title={disabledReason || t.chat.sendTitle}
          className="btn-solid h-[42px] px-4 text-[13.5px] whitespace-nowrap shrink-0"
        >
          <span>{t.chat.send}</span>
          <svg
            className="h-3.5 w-3.5 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        </button>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-2 pb-0.5 text-[11px] text-[#7f7f87]">
        <span>{canSend ? t.chat.sendHint : disabledReason}</span>
        <span
          className={`tabular-nums ${
            isOverLimit
              ? "text-red-300"
              : isNearLimit
              ? "text-amber-300"
              : "text-[#7f7f87]"
          }`}
        >
          {charCount}/{MAX_QUESTION_LENGTH} {t.chat.charactersLabel}
        </span>
      </div>
      <p className="border-t border-white/8 px-2 pt-1.5 text-[11px] leading-snug text-[#7f7f87]">
        {t.chat.anonymousUnansweredNote}
      </p>
    </form>
  );
}
