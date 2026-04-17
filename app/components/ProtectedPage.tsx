"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../lib/auth-context";

interface Props {
  children: ReactNode;
  allowIncompleteProfile?: boolean;
}

/**
 * Wraps any page that requires authentication.
 * - While auth is loading → shows a minimal dark spinner
 * - No session → silently redirects to /login
 * - Session present → renders children normally
 */
export default function ProtectedPage({
  children,
  allowIncompleteProfile = false,
}: Props) {
  const { session, loading, profileLoading, profileComplete } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const onboardingPath = "/onboarding/profile";

  useEffect(() => {
    if (!loading && !session) {
      router.replace("/login");
    }
  }, [session, loading, router]);

  useEffect(() => {
    if (loading || !session || profileLoading) {
      return;
    }

    if (!profileComplete && !allowIncompleteProfile && pathname !== onboardingPath) {
      router.replace(onboardingPath);
      return;
    }

    if (profileComplete && pathname === onboardingPath) {
      router.replace("/");
    }
  }, [allowIncompleteProfile, loading, pathname, profileComplete, profileLoading, router, session]);

  // Show a centered loading dot while we're waiting for the auth response
  const waitingForRedirect =
    !!session &&
    !loading &&
    !profileLoading &&
    ((!profileComplete && !allowIncompleteProfile && pathname !== onboardingPath) ||
      (profileComplete && pathname === onboardingPath));

  if (loading || !session || profileLoading || waitingForRedirect) {
    return (
      <div
        className="app-shell"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "16px",
          }}
        >
          {/* Pulsing brand dot */}
          <div
            style={{
              width: "12px",
              height: "12px",
              borderRadius: "50%",
              background: "var(--accent)",
              animation: "pulse 1.2s ease-in-out infinite",
            }}
          />
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "12px",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
            }}
          >
            Loading…
          </p>
        </div>

        {/* Inline keyframe — avoids needing a separate CSS file */}
        <style>{`
          @keyframes pulse {
            0%, 100% { opacity: 1; transform: scale(1); }
            50%       { opacity: 0.3; transform: scale(0.75); }
          }
        `}</style>
      </div>
    );
  }

  return <>{children}</>;
}
