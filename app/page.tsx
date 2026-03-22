"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import BottomNav from "./components/BottomNav";
import ProtectedPage from "./components/ProtectedPage";

/* ─── Sample data ─────────────────────────────────────────── */
const pins = [
  { id: 1, emoji: "🚬", name: "Smoke sesh", type: "spark",    top: "28%", left: "22%" },
  { id: 2, emoji: "🎵", name: "Clubbing",   type: "clubbing", top: "44%", left: "60%" },
  { id: 3, emoji: "🥾", name: "Trek",       type: "trekking", top: "55%", left: "30%" },
  { id: 4, emoji: "☕", name: "Coffee",     type: "other",    top: "35%", left: "72%" },
];

const activities = [
  { id: 1, emoji: "🚬", name: "Smoke Sesh",   host: "Aditya R.", time: "Now",   slots: "3 slots", type: "spark"    },
  { id: 2, emoji: "🎵", name: "Clubbing Run", host: "Priya M.",  time: "11 PM", slots: "5 slots", type: "clubbing" },
  { id: 3, emoji: "🥾", name: "Dawn Trek",    host: "Rohan S.",  time: "5 AM",  slots: "2 slots", type: "trekking" },
  { id: 4, emoji: "☕", name: "Café Crawl",   host: "Nisha K.",  time: "3 PM",  slots: "4 slots", type: "other"    },
];

const filters = ["All", "🎵 Club", "🥾 Trek", "☕ Coffee", "🚬 Spark"];

/* ─── Theme-aware pin palettes ────────────────────────────── */
const darkPins: Record<string, { bg: string; color: string }> = {
  spark:    { bg: "#991b1b", color: "#fca5a5" },
  clubbing: { bg: "#3b1fa8", color: "#c4b5fd" },
  trekking: { bg: "#166534", color: "#86efac" },
  other:    { bg: "#1e3a5f", color: "#60a5fa" },
};

const lightPins: Record<string, { bg: string; color: string }> = {
  spark:    { bg: "#fee2e2", color: "#991b1b" },
  clubbing: { bg: "#ede9fe", color: "#5b21b6" },
  trekking: { bg: "#dcfce7", color: "#166534" },
  other:    { bg: "#dbeafe", color: "#1e40af" },
};

export default function MapPage() {
  const [activeFilter, setActiveFilter] = useState("All");
  const { resolvedTheme } = useTheme();
  const pinStyles = resolvedTheme === "light" ? lightPins : darkPins;

  return (
    <ProtectedPage>
    <div className="app-shell" style={{ display: "flex", flexDirection: "column", overflowY: "auto" }}>

      {/* ── Map area ──────────────────────────────────────── */}
      <div
        style={{
          position: "relative",
          height: "70vh",
          flexShrink: 0,
          background: "var(--map-bg)",
          backgroundImage: `
            linear-gradient(var(--map-grid) 1px, transparent 1px),
            linear-gradient(90deg, var(--map-grid) 1px, transparent 1px)
          `,
          backgroundSize: "36px 36px",
          overflow: "hidden",
          transition: "background 0.2s ease",
        }}
      >
        {/* ── Search bar ──────────────────────────────────── */}
        <div style={{ position: "absolute", top: "16px", left: "16px", right: "16px", zIndex: 10 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "999px",
              padding: "10px 16px",
              transition: "background 0.2s ease, border-color 0.2s ease",
            }}
          >
            <span style={{ fontSize: "16px" }}>🔍</span>
            <input
              type="text"
              placeholder="Search activities..."
              style={{
                background: "transparent",
                border: "none",
                outline: "none",
                color: "var(--text-primary)",
                fontSize: "13px",
                flex: 1,
                fontFamily: "var(--font-body)",
              }}
            />
          </div>

          {/* ── Filter pills ──────────────────────────────── */}
          <div
            className="hide-scrollbar"
            style={{ display: "flex", gap: "8px", marginTop: "10px", overflowX: "auto", paddingBottom: "2px" }}
          >
            {filters.map((f) => (
              <button
                key={f}
                onClick={() => setActiveFilter(f)}
                style={{
                  flexShrink: 0,
                  padding: "6px 14px",
                  borderRadius: "999px",
                  border: "1px solid",
                  borderColor: activeFilter === f ? "var(--accent)" : "var(--border)",
                  background: activeFilter === f ? "rgba(37,99,235,0.15)" : "var(--surface)",
                  color: activeFilter === f ? "var(--accent)" : "var(--text-muted)",
                  fontSize: "12px",
                  fontWeight: 500,
                  cursor: "pointer",
                  fontFamily: "var(--font-body)",
                }}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* ── Activity pins ─────────────────────────────── */}
        {pins.map((pin) => {
          const s = pinStyles[pin.type];
          return (
            <div
              key={pin.id}
              style={{
                position: "absolute",
                top: pin.top,
                left: pin.left,
                display: "flex",
                alignItems: "center",
                gap: "5px",
                background: s.bg,
                color: s.color,
                padding: "5px 10px",
                borderRadius: "20px",
                fontSize: "12px",
                fontWeight: 600,
                boxShadow: "0 2px 12px rgba(0,0,0,0.2)",
                cursor: "pointer",
                zIndex: 5,
                transform: "translateX(-50%) translateY(-50%)",
                whiteSpace: "nowrap",
                transition: "transform 0.15s ease, background 0.2s ease",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLDivElement).style.transform =
                  "translateX(-50%) translateY(-50%) scale(1.08)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLDivElement).style.transform =
                  "translateX(-50%) translateY(-50%) scale(1)";
              }}
            >
              <span>{pin.emoji}</span>
              <span>{pin.name}</span>
            </div>
          );
        })}
      </div>

      {/* ── Bottom Drawer ─────────────────────────────────── */}
      <div
        style={{
          background: "var(--bg)",
          borderTop: "1px solid var(--border)",
          padding: "14px 16px 100px",
          transition: "background 0.2s ease",
        }}
      >
        <p className="label-upper" style={{ marginBottom: "12px" }}>
          3 Plans Nearby
        </p>

        {/* Horizontally scrollable cards */}
        <div className="hide-scrollbar" style={{ display: "flex", gap: "12px", overflowX: "auto" }}>
          {activities.map((a) => {
            const s = pinStyles[a.type];
            return (
              <div
                key={a.id}
                style={{
                  flexShrink: 0,
                  width: "210px",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "16px",
                  padding: "14px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  transition: "background 0.2s ease",
                }}
              >
                {/* Card header */}
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span
                    style={{
                      fontSize: "22px",
                      background: s.bg,
                      borderRadius: "10px",
                      padding: "5px 7px",
                      transition: "background 0.2s ease",
                    }}
                  >
                    {a.emoji}
                  </span>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: "13px", color: "var(--text-primary)" }}>
                      {a.name}
                    </p>
                    <p style={{ color: "var(--text-muted)", fontSize: "11px" }}>by {a.host}</p>
                  </div>
                </div>

                {/* Pills */}
                <div style={{ display: "flex", gap: "6px" }}>
                  {[`🕐 ${a.time}`, `👥 ${a.slots}`].map((pill) => (
                    <span
                      key={pill}
                      style={{
                        fontSize: "11px",
                        background: "var(--input-bg)",
                        border: "1px solid var(--border)",
                        borderRadius: "999px",
                        padding: "3px 10px",
                        color: "var(--text-muted)",
                      }}
                    >
                      {pill}
                    </span>
                  ))}
                </div>

                {/* CTA */}
                <button
                  style={{
                    background: "var(--accent)",
                    color: "#fff",
                    border: "none",
                    borderRadius: "10px",
                    padding: "8px",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                    letterSpacing: "0.02em",
                  }}
                >
                  Request to Join
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <BottomNav />
    </div>
    </ProtectedPage>
  );
}
