"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from "react";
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
  // Which user id the current `profile` state was fetched for. `profileLoading`
  // is derived from this, so there is never a render where a signed-in user
  // looks "profile not loaded, but not loading either", which would send a hard
  // reload of /groups, /post or /profile through onboarding.
  const [profileFetchedFor, setProfileFetchedFor] = useState<string | null>(null);
  const profileRef = useRef<ProfileRecord | null>(null);

  // Only touch React state when the session actually changed. Token refreshes
  // and re-reads of the same session hand us a fresh object every time, which
  // used to re-render the whole app (and re-fetch the profile) on every route.
  const handleSession = useCallback((s: Session | null) => {
    setSession((prev) => {
      if (
        prev?.access_token === s?.access_token &&
        prev?.user?.id === s?.user?.id
      ) {
        return prev;
      }
      return s;
    });
    setUser((prev) => {
      const next = s?.user ?? null;
      return prev?.id === next?.id ? prev : next;
    });
  }, []);

  /**
   * Fetch the signed-in user's profile. Refreshes are silent: the current
   * profile stays on screen and is swapped when the new one arrives.
   */
  const refreshProfile = useCallback(async () => {
    const supabase = createClient();
    // getSession reads the local cookie/storage; no network round trip.
    const { data } = await supabase.auth.getSession();
    const currentUserId = data.session?.user?.id ?? null;

    if (!currentUserId) {
      profileRef.current = null;
      setProfile(null);
      setProfileFetchedFor(null);
      return;
    }

    try {
      const nextProfile = await fetchProfileByUserId(supabase, currentUserId);
      profileRef.current = nextProfile;
      setProfile(nextProfile);
    } catch (error) {
      console.error("[SyncUp] Failed to fetch profile", error);
      if (profileRef.current?.id !== currentUserId) {
        profileRef.current = null;
        setProfile(null);
      }
    } finally {
      setProfileFetchedFor(currentUserId);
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

    // 3️⃣  Re-sync when the tab regains focus, in case the middleware refreshed
    //     the auth cookies while this tab was in the background. This replaces
    //     the old "re-read the session on every navigation" effect.
    const resync = () => {
      if (document.visibilityState !== "visible") return;
      supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
        handleSession(data.session);
      });
    };
    document.addEventListener("visibilitychange", resync);

    return () => {
      listener.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", resync);
    };
  }, [handleSession]);

  // Load the profile once per signed-in user, not once per page visit.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!userId) {
      profileRef.current = null;
      setProfile(null);
      setProfileFetchedFor(null);
      return;
    }

    if (profileRef.current && profileRef.current.id !== userId) {
      // A different account signed in: don't show the previous user's profile.
      profileRef.current = null;
      setProfile(null);
    }

    refreshProfile();
  }, [userId, refreshProfile]);

  const profileLoading = !!userId && profileFetchedFor !== userId;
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
