"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useAuth } from "../lib/auth-context";
import { createClient } from "../lib/supabase";
import BottomNav from "../components/BottomNav";
import ProtectedPage from "../components/ProtectedPage";

export default function ProfilePage() {
  const { user }                    = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const router                      = useRouter();

  // Avoid theme toggle hydration flash
  const [mounted, setMounted]         = useState(false);
  const [signingOut, setSigningOut]   = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = resolvedTheme === "dark";

  async function handleSignOut() {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <ProtectedPage>
      <div
        className="app-shell"
        style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "16px",
            padding: "32px 24px",
          }}
        >
          {/* Avatar */}
          <div
            style={{
              width: "72px",
              height: "72px",
              borderRadius: "50%",
              background: "var(--surface)",
              border: "2px solid var(--border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "32px",
            }}
          >
            👤
          </div>

          <div style={{ textAlign: "center" }}>
            <h1
              style={{
                fontFamily: "var(--font-heading)",
                fontSize: "22px",
                fontWeight: 700,
                color: "var(--text-primary)",
              }}
            >
              Profile
            </h1>
            {/* Show the logged-in user's email */}
            {user?.email && (
              <p
                style={{
                  color: "var(--text-muted)",
                  fontSize: "13px",
                  marginTop: "4px",
                }}
              >
                {user.email}
              </p>
            )}
          </div>

          {/* ── Appearance toggle ─────────────────────────── */}
          <div
            style={{
              width: "100%",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "16px",
              padding: "20px",
            }}
          >
            <p className="label-upper" style={{ marginBottom: "16px" }}>
              Appearance
            </p>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", gap: "10px" }}>
                <ThemeOption emoji="🌙" label="Dark"  active={mounted && isDark}   onClick={() => setTheme("dark")}  />
                <ThemeOption emoji="☀️" label="Light" active={mounted && !isDark}  onClick={() => setTheme("light")} />
              </div>

              {mounted && (
                <button
                  onClick={() => setTheme(isDark ? "light" : "dark")}
                  aria-label="Toggle theme"
                  style={{
                    position: "relative",
                    width: "52px",
                    height: "28px",
                    borderRadius: "999px",
                    background: isDark ? "var(--accent)" : "#d1d5db",
                    border: "none",
                    cursor: "pointer",
                    transition: "background 0.25s ease",
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      position: "absolute",
                      top: "3px",
                      left: isDark ? "26px" : "3px",
                      width: "22px",
                      height: "22px",
                      borderRadius: "50%",
                      background: "#ffffff",
                      boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
                      transition: "left 0.25s ease",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "11px",
                    }}
                  >
                    {isDark ? "🌙" : "☀️"}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* ── Account section ───────────────────────────── */}
          <div
            style={{
              width: "100%",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "16px",
              padding: "20px",
            }}
          >
            <p className="label-upper" style={{ marginBottom: "16px" }}>
              Account
            </p>

            {/* Email display row */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "12px 0",
                borderBottom: "1px solid var(--border)",
                marginBottom: "16px",
              }}
            >
              <span style={{ fontSize: "18px" }}>📧</span>
              <div>
                <p style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "2px", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                  Email
                </p>
                <p style={{ fontSize: "13px", color: "var(--text-primary)", fontWeight: 500 }}>
                  {user?.email ?? "—"}
                </p>
              </div>
            </div>

            {/* Sign out button */}
            <button
              onClick={handleSignOut}
              disabled={signingOut}
              style={{
                width: "100%",
                padding: "13px",
                background: "transparent",
                color: signingOut ? "var(--text-muted)" : "#ef4444",
                border: "1px solid",
                borderColor: signingOut ? "var(--border)" : "rgba(239,68,68,0.4)",
                borderRadius: "12px",
                fontSize: "14px",
                fontWeight: 600,
                fontFamily: "var(--font-body)",
                cursor: signingOut ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                transition: "all 0.15s ease",
              }}
            >
              <span>{signingOut ? "Signing out…" : "Sign Out"}</span>
              {!signingOut && <span style={{ fontSize: "16px" }}>→</span>}
            </button>
          </div>
        </div>

        <BottomNav />
      </div>
    </ProtectedPage>
  );
}

/* ── Theme option pill ─────────────────────────────────────── */
function ThemeOption({
  emoji, label, active, onClick,
}: {
  emoji: string; label: string; active: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "6px",
        padding: "8px 14px",
        borderRadius: "10px",
        border: "1.5px solid",
        borderColor: active ? "var(--accent)" : "var(--border)",
        background: active ? "rgba(37,99,235,0.12)" : "transparent",
        color: active ? "var(--accent)" : "var(--text-muted)",
        fontSize: "13px",
        fontWeight: 500,
        cursor: "pointer",
        fontFamily: "var(--font-body)",
        transition: "all 0.15s ease",
      }}
    >
      <span>{emoji}</span>
      <span>{label}</span>
    </button>
  );
}
