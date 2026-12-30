"use client";

import { useState } from "react";
import { LOCALIZED_FAQS } from "@/lib/i18n";
import { COLLEGE_NAME, FAQ_CATEGORIES, SAMPLE_FAQS } from "@/lib/sample-data";
import type { FaqCategory } from "@/lib/types";
import { AppShell } from "./AppShell";
import { FaqAccordion } from "./FaqAccordion";
import { useLanguage } from "./LanguageProvider";
import { LanguageSelector } from "./LanguageSelector";

export function FaqView() {
  const [activeCategory, setActiveCategory] = useState<FaqCategory>("Admissions");
  const { language, t } = useLanguage();

  const translatedMap = LOCALIZED_FAQS[language];
  const filteredFaqs = SAMPLE_FAQS.filter(
    (item) => item.category === activeCategory
  ).map((item) => {
    const localized = translatedMap?.[item.id];
    return localized
      ? { ...item, question: localized.question, answer: localized.answer }
      : item;
  });

  return (
    <AppShell activePath="/faq">
      <div className="mx-auto flex w-full max-w-[920px] flex-1 flex-col px-4 py-8 sm:px-8 sm:py-12">
        <header className="mb-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#9a9a9a]">
              <span>{COLLEGE_NAME}</span>
              <span aria-hidden="true">·</span>
              <span className="sample-tag">{t.faq.sampleBadge}</span>
            </div>
            <LanguageSelector variant="compact" />
          </div>
          <h1 className="text-[30px] sm:text-[40px] font-medium tracking-[-0.04em] leading-[1.12] text-white [text-wrap:balance]">
            {t.faq.titlePrefix}{" "}
            <span className="font-editorial text-[1.12em] text-[#b4b4bc]">
              {t.faq.titleAccent}
            </span>
          </h1>
          <p className="mt-3 max-w-[560px] text-[14.5px] sm:text-[15px] leading-relaxed text-[#9a9a9a]">
            {t.faq.subtitle}
          </p>
        </header>

        {/* Category tabs */}
        <div
          role="tablist"
          aria-label={t.faq.tabsAriaLabel}
          className="mb-6 flex items-center gap-2 overflow-x-auto cg-scroll pb-1"
        >
          {FAQ_CATEGORIES.map((category) => {
            const isActive = activeCategory === category;
            const count = SAMPLE_FAQS.filter((f) => f.category === category).length;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(category)}
                className={`inline-flex items-center gap-2 rounded-[7px] px-3.5 py-2 min-h-[40px] text-[13px] font-medium whitespace-nowrap shrink-0 transition-all duration-200 ${
                  isActive
                    ? "metallic-active"
                    : "border border-white/12 bg-white/[0.02] text-[#a1a1aa] hover:text-white hover:border-white/25"
                }`}
              >
                <span>{t.chat.faqCategories[category]}</span>
                <span
                  className={`text-[11.5px] tabular-nums ${
                    isActive ? "text-[#b8b8c0]" : "text-[#71717a]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <FaqAccordion key={activeCategory} items={filteredFaqs} />
      </div>
    </AppShell>
  );
}
