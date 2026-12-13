"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../lib/auth-context";
import PageSkeleton from "./PageSkeleton";

interface Props {
  children: ReactNode;
  allowIncompleteProfile?: boolean;
}

/**
 * Wraps any page that requires authentication.
 * - While auth is loading → shows the shared page skeleton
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

  // Waiting for the first auth/profile response (or a redirect): paint the
  // shared skeleton rather than a blank screen. After the first load this
  // never shows again, because auth state lives above the pages.
  const waitingForRedirect =
    !!session &&
    !loading &&
    !profileLoading &&
    ((!profileComplete && !allowIncompleteProfile && pathname !== onboardingPath) ||
      (profileComplete && pathname === onboardingPath));

  if (loading || !session || profileLoading || waitingForRedirect) {
    return <PageSkeleton />;
  }

  return <>{children}</>;
}
