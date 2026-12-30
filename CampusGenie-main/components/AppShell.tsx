"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { BrandMark, Sidebar } from "./Sidebar";

interface AppShellProps {
  activePath: "/" | "/faq" | "/planner" | "/admin";
  children: ReactNode;
  onNewChat?: () => void;
}

export function AppShell({ activePath, children, onNewChat }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { status, isLoggingOut, openModal, logout } = useAuth();
  const { t } = useLanguage();
  const lockViewport = activePath === "/";

  return (
    <div
      className={
        lockViewport
          ? "flex h-dvh w-full overflow-hidden"
          : "flex min-h-dvh w-full"
      }
    >
      <Sidebar
        activePath={activePath}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNewChat={onNewChat}
      />

      <div
        className={
          lockViewport
            ? "flex flex-1 flex-col min-w-0 h-dvh overflow-hidden"
            : "flex flex-1 flex-col min-w-0 min-h-dvh"
        }
      >
        {/* Compact mobile top bar (single row, < 10% mobile height) */}
        <header className="sticky top-0 z-30 shrink-0 flex h-14 items-center justify-between gap-4 border-b border-white/12 bg-black/80 px-4 backdrop-blur-xl lg:hidden">
          <Link
            href="/"
            prefetch={false}
            className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.03em] text-white whitespace-nowrap shrink-0"
          >
            <BrandMark />
            <span>
              Campus<span className="font-normal text-white/80">Genie</span>
            </span>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            {status === "authenticated" ? (
              <button
                type="button"
                onClick={() => void logout()}
                disabled={isLoggingOut}
                className="btn-ghost h-9 px-3 text-[12.5px] whitespace-nowrap"
              >
                {isLoggingOut ? t.nav.loggingOut : t.nav.logOut}
              </button>
            ) : (
              status === "unauthenticated" &&
              activePath !== "/admin" && (
                <button
                  type="button"
                  onClick={() => openModal()}
                  className="btn-solid h-9 px-3 text-[12.5px] whitespace-nowrap"
                >
                  {t.nav.signIn}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label={t.nav.openMenu}
              aria-expanded={sidebarOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[7px] border border-white/18 bg-white/[0.04] text-white hover:border-white/35 transition-colors shrink-0"
            >
              <svg
                className="h-4.5 w-4.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            </button>
          </div>
        </header>

        <main
          className={
            lockViewport
              ? "flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden"
              : "flex flex-1 flex-col min-w-0"
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
