"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import BottomNav from "../components/BottomNav";

export default function ProfilePage() {
  const { resolvedTheme, setTheme } = useTheme();
  // Avoid hydration flash — only show toggle after client mounts
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = resolvedTheme === "dark";

  return (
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
          gap: "12px",
          padding: "32px",
          textAlign: "center",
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

        <h1
          style={{
            fontFamily: "var(--font-heading)",
            fontSize: "24px",
            fontWeight: 700,
            color: "var(--text-primary)",
          }}
        >
          Profile
        </h1>

        <p style={{ color: "var(--text-muted)", fontSize: "13px", lineHeight: 1.6 }}>
          Your profile, history, and settings will live here.
          <br />
          <span
            style={{
              display: "inline-block",
              marginTop: "6px",
              padding: "4px 12px",
              borderRadius: "999px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              fontSize: "11px",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "var(--text-muted)",
            }}
          >
            Coming Soon
          </span>
        </p>

        {/* ── Appearance / Theme Toggle ────────────────────── */}
        <div
          style={{
            marginTop: "32px",
            width: "100%",
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "16px",
            padding: "20px",
            textAlign: "left",
          }}
        >
          <p className="label-upper" style={{ marginBottom: "16px" }}>
            Appearance
          </p>

          {/* Toggle row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            {/* Left: icons + labels */}
            <div style={{ display: "flex", gap: "12px" }}>
              <ThemeOption
                emoji="🌙"
                label="Dark"
                active={mounted && isDark}
                onClick={() => setTheme("dark")}
              />
              <ThemeOption
                emoji="☀️"
                label="Light"
                active={mounted && !isDark}
                onClick={() => setTheme("light")}
              />
            </div>

            {/* Right: sliding toggle switch */}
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
                {/* Sliding knob */}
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
      </div>

      <BottomNav />
    </div>
  );
}

/* ── Small sub-component: theme option pill ─────────────────── */
function ThemeOption({
  emoji,
  label,
  active,
  onClick,
}: {
  emoji: string;
  label: string;
  active: boolean;
  onClick: () => void;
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
