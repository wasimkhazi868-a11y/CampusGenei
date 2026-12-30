"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  status: AuthStatus;
  userEmail: string | null;
  isModalOpen: boolean;
  modalNotice: string | null;
  isLoggingOut: boolean;
  openModal: (notice?: string) => void;
  closeModal: () => void;
  onLoginSuccess: (email: string) => void;
  markUnauthenticated: (notice?: string, shouldOpenModal?: boolean) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface SessionResponse {
  authenticated?: boolean;
  email?: string;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalNotice, setModalNotice] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/auth/session", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          if (!controller.signal.aborted) {
            setStatus("unauthenticated");
            setUserEmail(null);
          }
          return;
        }
        const data = (await res.json().catch(() => ({}))) as SessionResponse;
        if (controller.signal.aborted) return;

        if (data.authenticated && typeof data.email === "string" && data.email) {
          setStatus("authenticated");
          setUserEmail(data.email);
        } else {
          setStatus("unauthenticated");
          setUserEmail(null);
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (!controller.signal.aborted) {
          setStatus("unauthenticated");
          setUserEmail(null);
        }
      });

    return () => controller.abort();
  }, []);

  const openModal = useCallback((notice?: string) => {
    setModalNotice(notice ?? null);
    setIsModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    setModalNotice(null);
  }, []);

  const onLoginSuccess = useCallback((email: string) => {
    setStatus("authenticated");
    setUserEmail(email);
    setIsModalOpen(false);
    setModalNotice(null);
  }, []);

  const markUnauthenticated = useCallback(
    (notice?: string, shouldOpenModal = true) => {
      setStatus("unauthenticated");
      setUserEmail(null);
      if (shouldOpenModal) {
        setModalNotice(notice ?? null);
        setIsModalOpen(true);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "X-Requested-With": "XMLHttpRequest",
        },
      });
    } catch {
      // Clear local session state even if network request had an issue
    } finally {
      setStatus("unauthenticated");
      setUserEmail(null);
      setIsModalOpen(false);
      setModalNotice(null);
      setIsLoggingOut(false);
    }
  }, [isLoggingOut]);

  return (
    <AuthContext.Provider
      value={{
        status,
        userEmail,
        isModalOpen,
        modalNotice,
        isLoggingOut,
        openModal,
        closeModal,
        onLoginSuccess,
        markUnauthenticated,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
