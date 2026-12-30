"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { groupConversationsByDate } from "@/lib/conversations-ui";
import { COLLEGE_SHORT_NAME } from "@/lib/sample-data";
import { MAX_CONVERSATION_TITLE_LENGTH } from "@/lib/session";
import { useAuth } from "./AuthProvider";
import { useConversations } from "./ConversationsProvider";
import { useLanguage } from "./LanguageProvider";

interface SidebarProps {
  activePath: "/" | "/faq" | "/planner" | "/admin";
  isOpen: boolean;
  onClose: () => void;
  onNewChat?: () => void;
}

function NavIcon({ kind }: { kind: "chat" | "faq" | "planner" | "admin" }) {
  if (kind === "chat") {
    return (
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    );
  }
  if (kind === "faq") {
    return (
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    );
  }
  if (kind === "admin") {
    return (
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    );
  }
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

export function BrandMark() {
  return (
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
  );
}

export function Sidebar({ activePath, isOpen, onClose, onNewChat }: SidebarProps) {
  const router = useRouter();
  const { status, userEmail, isLoggingOut, openModal, logout } = useAuth();
  const {
    conversations,
    activeSessionId,
    isLoadingList,
    listError,
    refreshConversations,
    selectConversation,
    startNewChat,
    renameConversation,
    deleteConversation,
  } = useConversations();
  const { t } = useLanguage();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [referenceDate, setReferenceDate] = useState<Date | null>(null);

  const navItems: Array<{
    href: "/" | "/faq" | "/planner" | "/admin";
    label: string;
    description: string;
    icon: "chat" | "faq" | "planner" | "admin";
  }> = [
    { href: "/", label: t.nav.chat, description: t.nav.chatDesc, icon: "chat" },
    {
      href: "/planner",
      label: t.nav.planner,
      description: t.nav.plannerDesc,
      icon: "planner",
    },
    { href: "/faq", label: t.nav.faq, description: t.nav.faqDesc, icon: "faq" },
    {
      href: "/admin",
      label: t.nav.admin,
      description: t.nav.adminDesc,
      icon: "admin",
    },
  ];

  useEffect(() => {
    if (conversations.length === 0) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        setReferenceDate(new Date());
      }
    });
    return () => {
      cancelled = true;
    };
  }, [conversations]);

  const groupedConversations = useMemo(() => {
    if (conversations.length === 0 || !referenceDate) return [];
    return groupConversationsByDate(conversations, referenceDate);
  }, [conversations, referenceDate]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  const handleNewChatClick = () => {
    setEditingId(null);
    setConfirmDeleteId(null);
    setActionError(null);
    if (onNewChat) {
      onNewChat();
      onClose();
      return;
    }
    startNewChat();
    onClose();
    if (activePath !== "/") {
      router.push("/");
    }
  };

  const handleRenameSubmit = async (e: FormEvent, id: string) => {
    e.preventDefault();
    const trimmed = draftTitle.trim();
    if (!trimmed || busyId) return;
    setBusyId(id);
    setActionError(null);
    const result = await renameConversation(id, trimmed);
    setBusyId(null);
    if (!result.ok) {
      setActionError(result.error || t.nav.chatActionFailed);
      return;
    }
    setEditingId(null);
    setDraftTitle("");
  };

  const handleDeleteConfirm = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    setActionError(null);
    const result = await deleteConversation(id);
    setBusyId(null);
    if (!result.ok) {
      setActionError(result.error || t.nav.chatActionFailed);
      return;
    }
    setConfirmDeleteId(null);
  };

  const getGroupLabel = (key: "today" | "yesterday" | "older") => {
    if (key === "today") return t.nav.today;
    if (key === "yesterday") return t.nav.yesterday;
    return t.nav.older;
  };

  return (
    <>
      {/* Mobile backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-black/65 backdrop-blur-md transition-opacity duration-200 lg:hidden ${
          isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      />

      <aside
        aria-label="CampusGenie navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-[264px] shrink-0 flex-col border-r border-white/12 bg-[#060608]/95 backdrop-blur-xl transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 lg:bg-[#050507]/80 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand header */}
        <div className="flex items-center justify-between px-5 pt-6 pb-5 border-b border-white/10">
          <Link
            href="/"
            prefetch={false}
            onClick={onClose}
            className="flex items-center gap-2.5 text-white whitespace-nowrap shrink-0"
          >
            <BrandMark />
            <div className="leading-tight">
              <div className="text-[15.5px] font-semibold tracking-[-0.03em]">
                Campus<span className="font-normal text-white/80">Genie</span>
              </div>
              <div className="text-[11.5px] text-[#9a9a9a] tracking-[-0.01em]">
                {COLLEGE_SHORT_NAME}
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.nav.closeMenu}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/14 bg-white/[0.04] text-white/80 hover:text-white hover:border-white/30 lg:hidden"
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

        {/* New chat action */}
        <div className="px-4 pt-4">
          <button
            type="button"
            onClick={handleNewChatClick}
            className="btn-solid w-full h-10 px-4 text-[13.5px] whitespace-nowrap"
          >
            <svg
              className="h-3.5 w-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            {t.nav.newChat}
          </button>
        </div>

        {/* Primary nav & chat history */}
        <nav className="flex-1 px-4 py-5 space-y-1.5 overflow-y-auto cg-scroll">
          <div className="px-2 pb-1.5 text-[11px] font-medium tracking-[0.06em] uppercase text-[#7f7f87]">
            {t.nav.workspace}
          </div>
          {navItems.map((item) => {
            const isActive = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onClick={onClose}
                aria-current={isActive ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-[8px] px-3 py-2.5 min-h-[44px] transition-all duration-200 ${
                  isActive
                    ? "metallic-active"
                    : "border border-transparent text-[#c8c8ce] hover:text-white hover:bg-white/[0.05] hover:border-white/10"
                }`}
              >
                <NavIcon kind={item.icon} />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium leading-tight whitespace-nowrap truncate">
                    {item.label}
                  </div>
                  <div
                    className={`text-[11.5px] leading-tight mt-0.5 truncate ${
                      isActive ? "text-[#b8b8c0]" : "text-[#7f7f87] group-hover:text-[#9a9a9a]"
                    }`}
                  >
                    {item.description}
                  </div>
                </div>
              </Link>
            );
          })}

          {status === "authenticated" && (
            <div className="mt-5 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-[#7f7f87]">
                  {t.nav.recentChats}
                </span>
              </div>

              {actionError && (
                <div className="mb-2 flex items-center justify-between gap-2 rounded-[7px] border border-amber-300/20 bg-amber-950/25 px-2.5 py-1.5 text-[11.5px] text-amber-100">
                  <span className="min-w-0 flex-1 leading-snug">{actionError}</span>
                  <button
                    type="button"
                    onClick={() => setActionError(null)}
                    className="shrink-0 text-amber-200/80 hover:text-white"
                    aria-label={t.chat.dismiss}
                  >
                    ×
                  </button>
                </div>
              )}

              {listError ? (
                <div className="px-2 py-2 space-y-2">
                  <p className="text-[12px] text-[#a8a8b2]">{listError}</p>
                  <button
                    type="button"
                    onClick={() => void refreshConversations()}
                    className="btn-ghost h-8 px-2.5 text-[12px]"
                  >
                    {t.nav.retryLoadChats}
                  </button>
                </div>
              ) : isLoadingList && conversations.length === 0 ? (
                <p className="px-2 py-2 text-[12px] text-[#7f7f87]">
                  {t.nav.loadingChats}
                </p>
              ) : groupedConversations.length === 0 ? (
                <p className="px-2 py-2 text-[12px] text-[#7f7f87]">
                  {t.nav.noChatsYet}
                </p>
              ) : (
                <div className="space-y-3">
                  {groupedConversations.map((group) => (
                    <div key={group.key}>
                      <div className="px-2 pb-1 pt-1 text-[10.5px] font-medium tracking-[0.05em] uppercase text-[#6e6e78]">
                        {getGroupLabel(group.key)}
                      </div>
                      <ul className="space-y-1">
                        {group.items.map((convo) => {
                          const isSelected =
                            activePath === "/" && activeSessionId === convo.id;
                          const isEditing = editingId === convo.id;
                          const isConfirmingDelete =
                            confirmDeleteId === convo.id;
                          const isRowBusy = busyId === convo.id;

                          if (isEditing) {
                            return (
                              <li
                                key={convo.id}
                                className="rounded-[8px] border border-white/18 bg-white/[0.06] p-2 space-y-1.5"
                              >
                                <form
                                  onSubmit={(e) =>
                                    void handleRenameSubmit(e, convo.id)
                                  }
                                  className="space-y-1.5"
                                >
                                  <input
                                    type="text"
                                    value={draftTitle}
                                    onChange={(e) =>
                                      setDraftTitle(e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Escape") {
                                        e.stopPropagation();
                                        setEditingId(null);
                                        setDraftTitle("");
                                      }
                                    }}
                                    maxLength={MAX_CONVERSATION_TITLE_LENGTH}
                                    placeholder={t.nav.chatTitlePlaceholder}
                                    aria-label={t.nav.chatTitlePlaceholder}
                                    autoFocus
                                    disabled={isRowBusy}
                                    className="w-full rounded-[6px] border border-white/18 bg-black/70 px-2.5 py-1.5 text-[12.5px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none"
                                  />
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingId(null);
                                        setDraftTitle("");
                                      }}
                                      disabled={isRowBusy}
                                      className="rounded-[5px] border border-white/12 px-2 py-1 text-[11px] text-[#b4b4be] hover:text-white"
                                    >
                                      {t.nav.cancelBtn}
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={isRowBusy || !draftTitle.trim()}
                                      className="rounded-[5px] bg-white px-2.5 py-1 text-[11px] font-medium text-black disabled:opacity-45"
                                    >
                                      {t.nav.saveBtn}
                                    </button>
                                  </div>
                                </form>
                              </li>
                            );
                          }

                          if (isConfirmingDelete) {
                            return (
                              <li
                                key={convo.id}
                                className="rounded-[8px] border border-red-400/25 bg-red-950/25 p-2 space-y-1.5"
                              >
                                <p className="text-[11.5px] text-red-100 leading-snug">
                                  {t.nav.confirmDeleteChat}
                                </p>
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    disabled={isRowBusy}
                                    className="rounded-[5px] border border-white/14 px-2 py-1 text-[11px] text-[#d0d0d8] hover:text-white"
                                  >
                                    {t.nav.cancelBtn}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleDeleteConfirm(convo.id)
                                    }
                                    disabled={isRowBusy}
                                    className="rounded-[5px] bg-red-500/85 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-red-500 disabled:opacity-45"
                                  >
                                    {t.nav.confirmBtn}
                                  </button>
                                </div>
                              </li>
                            );
                          }

                          return (
                            <li
                              key={convo.id}
                              className={`group flex items-center gap-1 rounded-[8px] border px-2 py-1 min-h-[38px] transition-colors ${
                                isSelected
                                  ? "border-white/18 bg-white/[0.08] text-white"
                                  : "border-transparent text-[#c8c8ce] hover:border-white/10 hover:bg-white/[0.05] hover:text-white"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(null);
                                  setConfirmDeleteId(null);
                                  setActionError(null);
                                  selectConversation(convo.id);
                                  onClose();
                                  if (activePath !== "/") {
                                    router.push("/");
                                  }
                                }}
                                title={convo.title}
                                aria-current={isSelected ? "true" : undefined}
                                className="min-w-0 flex-1 py-1 text-left text-[12.5px] leading-snug truncate"
                              >
                                {convo.title || t.nav.untitledChat}
                              </button>

                              <div
                                className={`flex items-center gap-0.5 shrink-0 transition-opacity ${
                                  isSelected
                                    ? "opacity-100"
                                    : "opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100"
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteId(null);
                                    setActionError(null);
                                    setEditingId(convo.id);
                                    setDraftTitle(convo.title);
                                  }}
                                  aria-label={`${t.nav.renameChat}: ${convo.title}`}
                                  title={t.nav.renameChat}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] text-[#8f8f99] hover:bg-white/10 hover:text-white"
                                >
                                  <svg
                                    className="h-3.5 w-3.5"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                  >
                                    <path d="M12 20h9" />
                                    <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                                  </svg>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingId(null);
                                    setActionError(null);
                                    setConfirmDeleteId(convo.id);
                                  }}
                                  aria-label={`${t.nav.deleteChat}: ${convo.title}`}
                                  title={t.nav.deleteChat}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] text-[#8f8f99] hover:bg-red-500/15 hover:text-red-300"
                                >
                                  <svg
                                    className="h-3.5 w-3.5"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                  >
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                    <path d="M10 11v6" />
                                    <path d="M14 11v6" />
                                  </svg>
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Account / session footer */}
        <div className="px-4 py-4 border-t border-white/10 space-y-2.5">
          {status === "authenticated" && userEmail ? (
            <>
              <div className="px-1">
                <div className="text-[10.5px] uppercase tracking-[0.06em] text-[#7f7f87]">
                  {t.nav.signedIn}
                </div>
                <div
                  className="mt-0.5 text-[12.5px] font-medium text-[#e4e4ea] truncate"
                  title={userEmail}
                >
                  {userEmail}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void logout();
                  onClose();
                }}
                disabled={isLoggingOut}
                className="btn-ghost w-full h-10 px-3 text-[13px] whitespace-nowrap"
              >
                {isLoggingOut ? t.nav.loggingOut : t.nav.logOut}
              </button>
            </>
          ) : activePath !== "/admin" ? (
            <>
              <p className="px-1 text-[11.5px] leading-relaxed text-[#8d8d95]">
                {status === "loading" ? t.nav.checkingSession : t.nav.signInPrompt}
              </p>
              {status === "unauthenticated" && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openModal();
                  }}
                  className="btn-solid w-full h-10 px-3 text-[13px] whitespace-nowrap"
                >
                  {t.nav.signIn}
                </button>
              )}
            </>
          ) : (
            <div className="px-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className="sample-tag">{t.nav.stageBadge}</span>
                <span className="text-[12px] text-[#d8d8d8] font-medium">
                  CampusGenie
                </span>
              </div>
              <p className="text-[11.5px] leading-relaxed text-[#8d8d95]">
                {t.nav.stageNote}
              </p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
