"use client";

import { useId } from "react";
import { LANGUAGE_OPTIONS, normalizeLanguage } from "@/lib/i18n";
import { useLanguage } from "./LanguageProvider";

interface LanguageSelectorProps {
  variant?: "compact" | "sidebar";
}

export function LanguageSelector({ variant = "compact" }: LanguageSelectorProps) {
  const { language, setLanguage, t } = useLanguage();
  const selectId = useId();

  if (variant === "sidebar") {
    return (
      <div className="space-y-1.5">
        <label
          htmlFor={selectId}
          className="block px-1 text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#7f7f87]"
        >
          {t.nav.languageLabel}
        </label>
        <div className="relative">
          <svg
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#b4b4bc]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="2" y1="12" x2="22" y2="12" />
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          </svg>
          <select
            id={selectId}
            aria-label={t.nav.languageLabel}
            value={language}
            onChange={(e) => setLanguage(normalizeLanguage(e.target.value))}
            className="h-10 w-full appearance-none rounded-[8px] border border-white/14 bg-[#0b0b0e] pl-8 pr-8 text-[13px] font-medium text-[#e8e8ee] transition-colors hover:border-white/28 focus:border-white/40 focus:outline-none [color-scheme:dark]"
          >
            {LANGUAGE_OPTIONS.map((option) => (
              <option key={option.code} value={option.code}>
                {option.nativeLabel}
                {option.code !== "en" ? ` (${option.englishName})` : ""}
              </option>
            ))}
          </select>
          <svg
            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9a9a9a]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className="relative inline-flex items-center shrink-0">
      <label htmlFor={selectId} className="sr-only">
        {t.nav.languageLabel}
      </label>
      <svg
        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#b4b4bc]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
      <select
        id={selectId}
        aria-label={t.nav.languageLabel}
        value={language}
        onChange={(e) => setLanguage(normalizeLanguage(e.target.value))}
        className="h-9 sm:h-10 appearance-none rounded-[8px] border border-white/14 bg-[#0b0b0e] pl-8 pr-7 text-[12.5px] font-medium text-[#e8e8ee] transition-colors hover:border-white/28 focus:border-white/40 focus:outline-none [color-scheme:dark]"
      >
        {LANGUAGE_OPTIONS.map((option) => (
          <option key={option.code} value={option.code}>
            {option.nativeLabel}
          </option>
        ))}
      </select>
      <svg
        className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9a9a9a]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </div>
  );
}
