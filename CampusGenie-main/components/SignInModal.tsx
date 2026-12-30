"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { COLLEGE_SHORT_NAME } from "@/lib/sample-data";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { LanguageSelector } from "./LanguageSelector";

interface LoginApiResponse {
  authenticated?: boolean;
  email?: string;
  error?: string;
}

export function SignInModal() {
  const { isModalOpen } = useAuth();
  if (!isModalOpen) return null;
  return <SignInModalDialog />;
}

function SignInModalDialog() {
  const { modalNotice, closeModal, onLoginSuccess } = useAuth();
  const { language, t } = useLanguage();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const emailInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const focusTimer = window.setTimeout(() => {
      emailInputRef.current?.focus();
    }, 60);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        closeModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSubmitting, closeModal]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage(t.authModal.missingFields);
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
          "x-language": language,
        },
        body: JSON.stringify({
          email: trimmedEmail,
          password,
          language,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as LoginApiResponse;

      if (!response.ok || !data.authenticated || !data.email) {
        setErrorMessage(data.error || t.authModal.defaultInvalidError);
        return;
      }

      setPassword("");
      setErrorMessage(null);
      onLoginSuccess(data.email);
    } catch {
      setErrorMessage(t.authModal.networkError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          closeModal();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-modal-title"
        aria-describedby="signin-modal-desc"
        className="cg-enter relative my-auto w-full max-w-[420px] rounded-[14px] border border-white/16 bg-[#0b0b0e]/95 p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />

        {/* Top bar */}
        <div className="mb-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <svg
              className="h-5 w-5 shrink-0 text-white"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <g transform="rotate(-30 12 12)">
                <circle cx="7.3" cy="3.2" r="1.45" />
                <rect x="5.5" y="4.7" width="3.6" height="14.6" rx="1.8" />
                <rect x="14.9" y="4.7" width="3.6" height="14.6" rx="1.8" />
                <circle cx="16.7" cy="20.8" r="1.45" />
              </g>
            </svg>
            <div className="min-w-0 leading-tight">
              <div className="text-[14.5px] font-semibold tracking-[-0.03em] text-white">
                Campus<span className="font-normal text-white/80">Genie</span>
              </div>
              <div className="text-[11px] text-[#9a9a9a] truncate">
                {COLLEGE_SHORT_NAME}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSelector variant="compact" />
            <button
              type="button"
              onClick={closeModal}
              disabled={isSubmitting}
              aria-label={t.authModal.closeLabel}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-white/14 bg-white/[0.04] text-[#b8b8c0] hover:border-white/30 hover:text-white transition-colors disabled:opacity-50"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Heading */}
        <div className="mb-5">
          <div className="mb-2.5 inline-flex items-center gap-2">
            <span className="sample-tag">{t.authModal.demoBadge}</span>
          </div>
          <h2
            id="signin-modal-title"
            className="text-[26px] sm:text-[30px] font-medium tracking-[-0.04em] leading-[1.12] text-white"
          >
            {t.authModal.titlePrefix}{" "}
            <span className="font-editorial text-[1.12em] text-[#b4b4bc]">
              {t.authModal.titleAccent}
            </span>
          </h2>
          <p
            id="signin-modal-desc"
            className="mt-2 text-[13.5px] leading-relaxed text-[#9a9a9a]"
          >
            {t.authModal.description}
          </p>
        </div>

        {modalNotice && !errorMessage && (
          <div
            role="status"
            className="mb-4 rounded-[8px] border border-amber-300/25 bg-amber-950/25 px-3.5 py-2.5 text-[13px] leading-snug text-amber-100"
          >
            {modalNotice}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="signin-email"
              className="mb-1.5 block text-[12.5px] font-medium text-[#d8d8d8]"
            >
              {t.authModal.emailLabel}
            </label>
            <input
              ref={emailInputRef}
              id="signin-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder={t.authModal.emailPlaceholder}
              disabled={isSubmitting}
              className="h-11 w-full rounded-[8px] border border-white/14 bg-black/70 px-3.5 text-[16px] sm:text-[14px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="signin-password"
              className="mb-1.5 block text-[12.5px] font-medium text-[#d8d8d8]"
            >
              {t.authModal.passwordLabel}
            </label>
            <div className="relative">
              <input
                id="signin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder={t.authModal.passwordPlaceholder}
                disabled={isSubmitting}
                className="h-11 w-full rounded-[8px] border border-white/14 bg-black/70 pl-3.5 pr-11 text-[16px] sm:text-[14px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isSubmitting}
                aria-label={
                  showPassword
                    ? t.authModal.hidePassword
                    : t.authModal.showPassword
                }
                aria-pressed={showPassword}
                className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[#9a9a9a] hover:text-white transition-colors"
              >
                {showPassword ? (
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[8px] border border-red-400/35 bg-red-950/30 px-3.5 py-2.5 text-[13px] leading-snug text-red-100"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-solid h-11 w-full text-[14px]"
          >
            {isSubmitting ? t.authModal.submitting : t.authModal.submit}
          </button>
        </form>
      </div>
    </div>
  );
}
