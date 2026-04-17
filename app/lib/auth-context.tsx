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
import { User, Session } from "@supabase/supabase-js";
import { fetchProfileByUserId, isProfileComplete, type ProfileRecord } from "./profile";
import { createClient } from "./supabase";

/* ─── Types ───────────────────────────────────────────────── */
interface AuthState {
  session: Session | null;
  user: User | null;
  loading: boolean;
  profile: ProfileRecord | null;
  profileLoading: boolean;
  profileComplete: boolean;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  session: null,
  user: null,
  loading: true,
  profile: null,
  profileLoading: true,
  profileComplete: false,
  refreshProfile: async () => {},
});

/* ─── Provider ────────────────────────────────────────────── */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser]       = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const pathname              = usePathname();

  const handleSession = useCallback((s: Session | null) => {
    setSession(s);
    setUser(s?.user ?? null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const supabase = createClient();
    const currentUserId = supabase.auth.getUser
      ? (await supabase.auth.getUser()).data.user?.id ?? null
      : null;

    if (!currentUserId) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);

    try {
      const nextProfile = await fetchProfileByUserId(supabase, currentUserId);
      setProfile(nextProfile);
    } catch (error) {
      console.error("[SyncUp] Failed to fetch profile", error);
      setProfile(null);
    } finally {
      setProfileLoading(false);
    }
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

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    refreshProfile();
  }, [user, pathname, refreshProfile]);

  const profileComplete = isProfileComplete(profile);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        loading,
        profile,
        profileLoading,
        profileComplete,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/* ─── Hook ────────────────────────────────────────────────── */
export function useAuth() {
  return useContext(AuthContext);
}
