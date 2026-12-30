"use client";

import { useState } from "react";
import type { FaqItem } from "@/lib/types";
import { useLanguage } from "./LanguageProvider";

interface FaqAccordionProps {
  items: FaqItem[];
}

export function FaqAccordion({ items }: FaqAccordionProps) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);
  const { t } = useLanguage();

  if (!items.length) {
    return (
      <div className="rounded-[12px] border border-white/14 bg-[#0b0b0e] px-5 py-8 text-center text-[14px] text-[#9a9a9a]">
        {t.faq.emptyCategory}
      </div>
    );
  }

  return (
    <div className="divide-y divide-white/10 rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 overflow-hidden">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 min-h-[56px] text-left transition-colors hover:bg-white/[0.03]"
            >
              <span className="text-[14.5px] sm:text-[15px] font-medium leading-snug text-white">
                {item.question}
              </span>
              <svg
                className={`h-4 w-4 shrink-0 text-[#9a9a9a] transition-transform duration-200 ${
                  isOpen ? "rotate-180 text-white" : ""
                }`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {isOpen && (
              <div className="cg-enter px-5 pb-5 pt-0">
                <p className="text-[14px] sm:text-[14.5px] leading-relaxed text-[#d4d4da]">
                  {item.answer}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#8d8d95]">
                  <span>
                    {t.faq.sourceLabel} {item.source}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{t.chat.faqCategories[item.category] ?? item.category}</span>
                  {item.isSample && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="sample-tag">{t.faq.sampleBadge}</span>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
