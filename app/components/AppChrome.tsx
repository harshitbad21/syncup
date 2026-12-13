"use client";

import { usePathname } from "next/navigation";
import { useAuth } from "../lib/auth-context";
import BottomNav from "./BottomNav";

// Screens that are full-bleed and must not show the tab bar.
const HIDE_NAV_ON = ["/login", "/onboarding"];

/**
 * App-level chrome rendered once in the root layout. Keeping the tab bar here
 * (instead of inside every page) means it stays mounted across navigations,
 * so switching tabs no longer tears down and rebuilds the nav.
 */
export default function AppChrome() {
  const pathname = usePathname();
  const { session, loading } = useAuth();

  if (loading || !session) return null;
  if (HIDE_NAV_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;

  return <BottomNav />;
}
