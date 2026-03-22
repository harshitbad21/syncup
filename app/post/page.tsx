"use client";

import { useState } from "react";
import BottomNav from "../components/BottomNav";
import ProtectedPage from "../components/ProtectedPage";

/* ─── Data ────────────────────────────────────────────────── */
const modes = [
  { id: "spark", icon: "⚡", label: "Spark" },
  { id: "plan",  icon: "🗓", label: "Plan"  },
  { id: "trip",  icon: "✈️", label: "Trip"  },
];

const activityTypes = [
  { id: "smoke",   emoji: "🚬", label: "Smoke"   },
  { id: "coffee",  emoji: "☕", label: "Coffee"  },
  { id: "drinks",  emoji: "🍺", label: "Drinks"  },
  { id: "club",    emoji: "🎵", label: "Clubbing" },
  { id: "trek",    emoji: "🥾", label: "Trekking" },
  { id: "sports",  emoji: "🏸", label: "Sports"  },
  { id: "food",    emoji: "🍕", label: "Food"    },
  { id: "movie",   emoji: "🎬", label: "Movie"   },
  { id: "walk",    emoji: "🚶", label: "Walk"    },
  { id: "gaming",  emoji: "🎮", label: "Gaming"  },
  { id: "other",   emoji: "✨", label: "Other"   },
];

const ctaLabel: Record<string, string> = {
  spark: "Post Spark",
  plan:  "Post Plan",
  trip:  "Post Trip",
};

export default function PostPage() {
  const [mode, setMode]           = useState("spark");
  const [activity, setActivity]   = useState<string | null>(null);
  const [radius, setRadius]       = useState("2");
  const [note, setNote]           = useState("");

  return (
    <ProtectedPage>
    <div className="app-shell" style={{ overflowY: "auto", paddingBottom: "100px" }}>
      <div style={{ padding: "28px 20px 0" }}>
        {/* Header */}
        <h1
          style={{
            fontFamily: "var(--font-heading)",
            fontSize: "28px",
            fontWeight: 700,
            color: "var(--text-primary)",
            lineHeight: 1.1,
          }}
        >
          Post a plan
        </h1>
        <p className="label-upper" style={{ marginTop: "6px" }}>
          What are you doing?
        </p>

        {/* ── Mode selector ────────────────────────────────── */}
        <div
          style={{
            display: "flex",
            gap: "10px",
            marginTop: "24px",
          }}
        >
          {modes.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "6px",
                padding: "14px 8px",
                borderRadius: "14px",
                border: "1.5px solid",
                borderColor: mode === m.id ? "var(--accent)" : "var(--border)",
                background: mode === m.id ? "rgba(37,99,235,0.10)" : "var(--surface)",
                color: mode === m.id ? "var(--accent)" : "var(--text-muted)",
                cursor: "pointer",
                fontFamily: "var(--font-body)",
                transition: "all 0.15s ease",
              }}
            >
              <span style={{ fontSize: "22px" }}>{m.icon}</span>
              <span style={{ fontSize: "12px", fontWeight: 600, letterSpacing: "0.04em" }}>
                {m.label.toUpperCase()}
              </span>
            </button>
          ))}
        </div>

        {/* ── Activity type grid ───────────────────────────── */}
        <p className="label-upper" style={{ marginTop: "28px", marginBottom: "12px" }}>
          Activity Type
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "10px",
          }}
        >
          {activityTypes.map((a) => (
            <button
              key={a.id}
              onClick={() => setActivity(a.id === activity ? null : a.id)}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "5px",
                padding: "14px 8px",
                borderRadius: "12px",
                border: "1.5px solid",
                borderColor: activity === a.id ? "var(--accent)" : "var(--border)",
                background: activity === a.id ? "rgba(37,99,235,0.10)" : "var(--surface)",
                color: activity === a.id ? "var(--accent)" : "var(--text-primary)",
                cursor: "pointer",
                fontFamily: "var(--font-body)",
                transition: "all 0.15s ease",
              }}
            >
              <span style={{ fontSize: "20px" }}>{a.emoji}</span>
              <span style={{ fontSize: "11px", fontWeight: 500 }}>{a.label}</span>
            </button>
          ))}
        </div>

        {/* ── Radius field (Spark only) ────────────────────── */}
        {mode === "spark" && (
          <div style={{ marginTop: "24px" }}>
            <p className="label-upper" style={{ marginBottom: "10px" }}>
              Radius (km)
            </p>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                background: "var(--input-bg)",
                border: "1px solid var(--border)",
                borderRadius: "12px",
                padding: "12px 16px",
              }}
            >
              <input
                type="number"
                min={1}
                max={50}
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
                style={{
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  color: "var(--text-primary)",
                  fontSize: "20px",
                  fontWeight: 600,
                  width: "60px",
                  fontFamily: "var(--font-body)",
                }}
              />
              <span style={{ color: "var(--text-muted)", fontSize: "16px" }}>km</span>
            </div>
          </div>
        )}

        {/* ── Optional note ────────────────────────────────── */}
        <div style={{ marginTop: "24px" }}>
          <p className="label-upper" style={{ marginBottom: "10px" }}>
            Note (optional)
          </p>
          <textarea
            rows={3}
            placeholder="Add a note..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{
              width: "100%",
              background: "var(--input-bg)",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              padding: "12px 16px",
              color: "var(--text-primary)",
              fontSize: "14px",
              fontFamily: "var(--font-body)",
              resize: "none",
              outline: "none",
            }}
          />
        </div>

        {/* ── CTA Button ───────────────────────────────────── */}
        <button
          style={{
            marginTop: "24px",
            width: "100%",
            padding: "16px",
            background: "var(--accent)",
            color: "#fff",
            border: "none",
            borderRadius: "14px",
            fontSize: "16px",
            fontWeight: 700,
            fontFamily: "var(--font-heading)",
            cursor: "pointer",
            letterSpacing: "0.03em",
          }}
          onMouseEnter={(e) =>
            ((e.currentTarget as HTMLButtonElement).style.opacity = "0.88")
          }
          onMouseLeave={(e) =>
            ((e.currentTarget as HTMLButtonElement).style.opacity = "1")
          }
        >
          {ctaLabel[mode]}
        </button>
      </div>

      <BottomNav />
    </div>
    </ProtectedPage>
  );
}
