"use client";

import Link from "next/link";
import { COLLEGE_NAME } from "@/lib/sample-data";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { LanguageSelector } from "./LanguageSelector";

interface AuthGateCardProps {
  area: "chat" | "planner";
}

export function AuthGateCard({ area }: AuthGateCardProps) {
  const { openModal } = useAuth();
  const { t } = useLanguage();

  const isChat = area === "chat";

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center px-4 py-12 text-center">
      <div className="cg-enter relative w-full rounded-[14px] border border-white/14 bg-[#0b0b0e]/90 p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="mb-4 flex justify-end">
          <LanguageSelector variant="compact" />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none mx-auto mb-5 flex h-11 w-11 items-center justify-center rounded-[10px] border border-white/16 bg-white/[0.04] text-white"
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>

        <div className="mb-3 text-[12px] text-[#9a9a9a]">{COLLEGE_NAME}</div>

        <h1 className="text-[26px] sm:text-[32px] font-medium tracking-[-0.04em] leading-[1.15] text-white [text-wrap:balance]">
          {t.authGate.titlePrefix}{" "}
          <span className="font-editorial text-[1.12em] text-[#b4b4bc]">
            {isChat ? t.authGate.chatAccent : t.authGate.plannerAccent}
          </span>
        </h1>

        <p className="mt-3 text-[14px] leading-relaxed text-[#9a9a9a]">
          {isChat ? t.authGate.chatDesc : t.authGate.plannerDesc}
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => openModal()}
            className="btn-solid h-11 px-6 text-[13.5px] whitespace-nowrap"
          >
            {t.authGate.signInBtn}
          </button>
          <Link
            href="/faq"
            prefetch={false}
            className="btn-ghost h-11 px-5 text-[13.5px] whitespace-nowrap"
          >
            {t.authGate.browseFaqBtn}
          </Link>
        </div>
      </div>
    </div>
  );
}
