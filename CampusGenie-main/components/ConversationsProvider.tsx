"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ACTIVE_CONVERSATION_STORAGE_KEY,
  LEGACY_SESSION_HEADER_NAME,
  SESSION_STORAGE_KEY,
  normalizeConversationTitle,
  normalizeSessionId,
} from "@/lib/session";
import type { ConversationSummary } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";

interface ConversationsContextValue {
  conversations: ConversationSummary[];
  activeSessionId: string | null;
  isListReady: boolean;
  newChatCounter: number;
  isLoadingList: boolean;
  listError: string | null;
  refreshConversations: () => Promise<ConversationSummary[] | null>;
  selectConversation: (sessionId: string) => void;
  startNewChat: () => string;
  recoverFromForbiddenSession: (staleSessionId: string) => string;
  renameConversation: (
    sessionId: string,
    title: string
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteConversation: (
    sessionId: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

const ConversationsContext = createContext<ConversationsContextValue | null>(
  null
);

function readStoredUuid(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return normalizeSessionId(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeStoredValue(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage write errors in restricted contexts
  }
}

function removeStoredValue(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage remove errors in restricted contexts
  }
}

function getOrCreateInitialActiveSessionId(): string {
  const active = readStoredUuid(ACTIVE_CONVERSATION_STORAGE_KEY);
  if (active) return active;

  const legacy = readStoredUuid(SESSION_STORAGE_KEY);
  if (legacy) {
    writeStoredValue(ACTIVE_CONVERSATION_STORAGE_KEY, legacy);
    return legacy;
  }

  const fresh = crypto.randomUUID().toLowerCase();
  writeStoredValue(ACTIVE_CONVERSATION_STORAGE_KEY, fresh);
  return fresh;
}

export function ConversationsProvider({ children }: { children: ReactNode }) {
  const { status, markUnauthenticated } = useAuth();
  const { language, t } = useLanguage();

  const languageRef = useRef(language);
  const tRef = useRef(t);
  useEffect(() => {
    languageRef.current = language;
    tRef.current = t;
  }, [language, t]);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isListReady, setIsListReady] = useState(false);
  const [newChatCounter, setNewChatCounter] = useState(0);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const listAbortRef = useRef<AbortController | null>(null);
  const activeSessionIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  const fetchConversations = useCallback(
    async (signal?: AbortSignal): Promise<ConversationSummary[] | null> => {
      try {
        const headers: Record<string, string> = {
          "X-Requested-With": "XMLHttpRequest",
          "x-language": languageRef.current,
        };
        const legacyId = readStoredUuid(SESSION_STORAGE_KEY);
        if (legacyId) {
          headers[LEGACY_SESSION_HEADER_NAME] = legacyId;
        }

        const response = await fetch("/api/conversations", {
          method: "GET",
          credentials: "same-origin",
          headers,
          cache: "no-store",
          signal,
        });

        const data = (await response.json().catch(() => ({}))) as {
          conversations?: ConversationSummary[];
          error?: string;
        };

        if (signal?.aborted) return null;

        if (response.status === 401) {
          markUnauthenticated(tRef.current.authModal.sessionExpired);
          return null;
        }

        if (!response.ok) {
          setListError(data.error || tRef.current.nav.chatsLoadError);
          return null;
        }

        const items = Array.isArray(data.conversations)
          ? data.conversations
          : [];
        setConversations(items);
        setListError(null);
        return items;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return null;
        }
        if (!signal?.aborted) {
          setListError(tRef.current.nav.chatsLoadError);
        }
        return null;
      } finally {
        if (!signal?.aborted) {
          setIsLoadingList(false);
          setIsListReady(true);
        }
      }
    },
    [markUnauthenticated]
  );

  const refreshConversations = useCallback(async () => {
    if (status !== "authenticated") return null;
    listAbortRef.current?.abort();
    const controller = new AbortController();
    listAbortRef.current = controller;
    setListError(null);
    return fetchConversations(controller.signal);
  }, [status, fetchConversations]);

  useEffect(() => {
    if (status !== "authenticated") {
      listAbortRef.current?.abort();
      return;
    }

    const controller = new AbortController();
    listAbortRef.current = controller;

    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setActiveSessionId((prev) => prev ?? getOrCreateInitialActiveSessionId());
      setIsLoadingList(true);
      setListError(null);
      return fetchConversations(controller.signal);
    });

    return () => {
      controller.abort();
    };
  }, [status, fetchConversations]);

  const selectConversation = useCallback((rawId: string) => {
    const normalized = normalizeSessionId(rawId);
    if (!normalized) return;
    writeStoredValue(ACTIVE_CONVERSATION_STORAGE_KEY, normalized);
    setActiveSessionId(normalized);
  }, []);

  const startNewChat = useCallback(() => {
    const fresh = crypto.randomUUID().toLowerCase();
    writeStoredValue(ACTIVE_CONVERSATION_STORAGE_KEY, fresh);
    setActiveSessionId(fresh);
    setNewChatCounter((prev) => prev + 1);
    return fresh;
  }, []);

  const recoverFromForbiddenSession = useCallback(
    (staleRawId: string) => {
      const staleId = normalizeSessionId(staleRawId);
      if (staleId) {
        if (readStoredUuid(SESSION_STORAGE_KEY) === staleId) {
          removeStoredValue(SESSION_STORAGE_KEY);
        }
        setConversations((prev) => prev.filter((item) => item.id !== staleId));
      }
      return startNewChat();
    },
    [startNewChat]
  );

  const renameConversation = useCallback(
    async (
      rawId: string,
      rawTitle: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const id = normalizeSessionId(rawId);
      const title = normalizeConversationTitle(rawTitle);
      if (!id || !title) {
        return { ok: false, error: tRef.current.nav.chatActionFailed };
      }

      try {
        const response = await fetch(
          `/api/conversations/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            credentials: "same-origin",
            headers: {
              "Content-Type": "application/json",
              "X-Requested-With": "XMLHttpRequest",
              "x-language": languageRef.current,
            },
            body: JSON.stringify({ title }),
          }
        );

        const data = (await response.json().catch(() => ({}))) as {
          conversation?: ConversationSummary;
          error?: string;
        };

        if (response.status === 401) {
          markUnauthenticated(tRef.current.authModal.sessionExpired);
          return { ok: false, error: data.error };
        }

        if (!response.ok || !data.conversation) {
          return {
            ok: false,
            error: data.error || tRef.current.nav.chatActionFailed,
          };
        }

        const updated = data.conversation;
        setConversations((prev) =>
          prev.map((item) => (item.id === id ? updated : item))
        );
        return { ok: true };
      } catch {
        return { ok: false, error: tRef.current.nav.chatActionFailed };
      }
    },
    [markUnauthenticated]
  );

  const deleteConversation = useCallback(
    async (rawId: string): Promise<{ ok: boolean; error?: string }> => {
      const id = normalizeSessionId(rawId);
      if (!id) {
        return { ok: false, error: tRef.current.nav.chatActionFailed };
      }

      try {
        const response = await fetch(
          `/api/conversations/${encodeURIComponent(id)}`,
          {
            method: "DELETE",
            credentials: "same-origin",
            headers: {
              "X-Requested-With": "XMLHttpRequest",
              "x-language": languageRef.current,
            },
          }
        );

        const data = (await response.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
        };

        if (response.status === 401) {
          markUnauthenticated(tRef.current.authModal.sessionExpired);
          return { ok: false, error: data.error };
        }

        if (!response.ok) {
          return {
            ok: false,
            error: data.error || tRef.current.nav.chatActionFailed,
          };
        }

        setConversations((prev) => prev.filter((item) => item.id !== id));

        if (readStoredUuid(SESSION_STORAGE_KEY) === id) {
          removeStoredValue(SESSION_STORAGE_KEY);
        }

        if (
          activeSessionIdRef.current === id ||
          readStoredUuid(ACTIVE_CONVERSATION_STORAGE_KEY) === id
        ) {
          startNewChat();
        }

        return { ok: true };
      } catch {
        return { ok: false, error: tRef.current.nav.chatActionFailed };
      }
    },
    [markUnauthenticated, startNewChat]
  );

  const visibleConversations = status === "authenticated" ? conversations : [];
  const visibleListReady = status === "authenticated" ? isListReady : false;
  const visibleLoading = status === "authenticated" ? isLoadingList : false;
  const visibleError = status === "authenticated" ? listError : null;

  return (
    <ConversationsContext.Provider
      value={{
        conversations: visibleConversations,
        activeSessionId,
        isListReady: visibleListReady,
        newChatCounter,
        isLoadingList: visibleLoading,
        listError: visibleError,
        refreshConversations,
        selectConversation,
        startNewChat,
        recoverFromForbiddenSession,
        renameConversation,
        deleteConversation,
      }}
    >
      {children}
    </ConversationsContext.Provider>
  );
}

export function useConversations(): ConversationsContextValue {
  const ctx = useContext(ConversationsContext);
  if (!ctx) {
    throw new Error(
      "useConversations must be used inside ConversationsProvider."
    );
  }
  return ctx;
}
