"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type { Session, User } from "@supabase/supabase-js";
import { createClient } from "./supabase";

/* ─── Types ───────────────────────────────────────────────── */
interface AuthState {
  session: Session | null;
  user: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({
  session: null,
  user: null,
  loading: true,
});

/* ─── Provider ────────────────────────────────────────────── */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser]       = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname              = usePathname();

  const handleSession = useCallback((s: Session | null) => {
    setSession(s);
    setUser(s?.user ?? null);
  }, []);

  useEffect(() => {
    const supabase = createClient();

    // 1️⃣  Read the current session immediately (works across page reloads)
    supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
      handleSession(data.session);
      setLoading(false);
    });

    // 2️⃣  Keep state in sync whenever auth changes (login, logout, token refresh)
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event: string, newSession: Session | null) => {
        handleSession(newSession);
        setLoading(false);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, [handleSession]);

  // Refresh session on client-side route transitions so auth state stays in sync
  // even when cookies are updated by other requests.
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
      handleSession(data.session);
    });
  }, [pathname, handleSession]);

  return (
    <AuthContext.Provider value={{ session, user, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

/* ─── Hook ────────────────────────────────────────────────── */
export function useAuth() {
  return useContext(AuthContext);
}
