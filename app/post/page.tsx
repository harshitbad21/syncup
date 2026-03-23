"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BottomNav from "../components/BottomNav";
import ProtectedPage from "../components/ProtectedPage";
import { useAuth } from "../lib/auth-context";
import { createClient } from "../lib/supabase";

/* ─── Static data ────────────────────────────────────────────── */
const modes = [
  { id: "spark", icon: "⚡", label: "Spark" },
  { id: "plan",  icon: "🗓", label: "Plan"  },
  { id: "trip",  icon: "✈️", label: "Trip"  },
];

const activityTypes = [
  { id: "smoke",  emoji: "🚬", label: "Smoke"    },
  { id: "coffee", emoji: "☕", label: "Coffee"   },
  { id: "drinks", emoji: "🍺", label: "Drinks"   },
  { id: "club",   emoji: "🎵", label: "Clubbing"  },
  { id: "trek",   emoji: "🥾", label: "Trekking"  },
  { id: "sports", emoji: "🏸", label: "Sports"   },
  { id: "food",   emoji: "🍕", label: "Food"     },
  { id: "movie",  emoji: "🎬", label: "Movie"    },
  { id: "walk",   emoji: "🚶", label: "Walk"     },
  { id: "gaming", emoji: "🎮", label: "Gaming"   },
  { id: "other",  emoji: "✨", label: "Other"    },
];

// Auto-generated title per activity type
const activityTitles: Record<string, string> = {
  smoke:  "Smoke Sesh",
  coffee: "Coffee Run",
  drinks: "Drinks Out",
  club:   "Clubbing Night",
  trek:   "Trek Session",
  sports: "Sports Hangout",
  food:   "Food Run",
  movie:  "Movie Night",
  walk:   "Evening Walk",
  gaming: "Gaming Session",
  other:  "Spontaneous Plan",
};

const ctaLabel: Record<string, string> = {
  spark: "Post Spark",
  plan:  "Post Plan",
  trip:  "Post Trip",
};

/* ─── Helpers ────────────────────────────────────────────────── */
function addHours(date: Date, h: number) {
  return new Date(date.getTime() + h * 60 * 60 * 1000);
}

/**
 * Returns local date string as YYYY-MM-DD — avoids the UTC offset trap.
 * new Date().toISOString().split('T')[0] gives the UTC date, which for
 * IST users at e.g. 02:00 AM is YESTERDAY — making scheduled_at go into
 * the past immediately. We must use local date parts instead.
 */
function localDateStr(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildTimestamps(
  mode: string,
  planTime: string,
  tripDate: string
): { scheduled_at: string; expires_at: string } {
  if (mode === "spark") {
    const now = Date.now();
    return {
      scheduled_at: new Date(now).toISOString(),
      expires_at:   new Date(now + 60 * 60 * 1000).toISOString(),
    };
  }

  if (mode === "plan") {
    // Construct scheduled date using LOCAL date parts + user-chosen time
    const today = localDateStr();
    const scheduledDate = new Date(`${today}T${planTime || "20:00"}:00`);
    return {
      scheduled_at: scheduledDate.toISOString(),
      expires_at:   new Date(scheduledDate.getTime() + 6 * 60 * 60 * 1000).toISOString(),
    };
  }

  // trip
  const dateStr = tripDate || localDateStr();
  const scheduledDate = new Date(`${dateStr}T10:00:00`);
  return {
    scheduled_at: scheduledDate.toISOString(),
    expires_at:   new Date(scheduledDate.getTime() + 24 * 60 * 60 * 1000).toISOString(),
  };
}

/* ─── Component ─────────────────────────────────────────────── */
export default function PostPage() {
  const router   = useRouter();
  const { user } = useAuth();
  const supabase = createClient();

  // Form state
  const [mode,            setMode]           = useState("spark");
  const [activity,        setActivity]       = useState<string | null>(null);
  const [radius,          setRadius]         = useState("2");
  const [note,            setNote]           = useState("");
  const [planTime,        setPlanTime]       = useState("20:00");
  const [maxParticipants, setMaxParticipants] = useState(5);
  // Use local date for default — toISOString() gives UTC date which is
  // yesterday for IST users in the early morning hours
  const [tripDate, setTripDate] = useState(localDateStr);

  // Geolocation state
  const [locLoading,   setLocLoading]   = useState(true);
  const [locError,     setLocError]     = useState<string | null>(null);
  const [coords,       setCoords]       = useState<{ lat: number; lng: number } | null>(null);
  const [locationName, setLocationName] = useState<string>("");

  // Submit state
  const [submitting,  setSubmitting]  = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showToast,   setShowToast]   = useState(false);


  /* ── Geolocation on mount ─────────────────────────────────── */
  useEffect(() => {
    if (!navigator.geolocation) {
      setLocError("Geolocation is not supported by your browser.");
      setLocLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        setLocLoading(false);

        // Reverse geocode with Nominatim
        try {
          const res  = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
            { headers: { "User-Agent": "SyncUp-App/1.0" } }
          );
          const data = await res.json();
          const addr = data.address ?? {};
          const name =
            addr.suburb        ||
            addr.neighbourhood ||
            addr.quarter       ||
            addr.city_district ||
            addr.city          ||
            addr.town          ||
            addr.village       ||
            "Unknown location";
          setLocationName(name);
        } catch {
          // Non-fatal — we still have lat/lng
          setLocationName("Unknown location");
        }
      },
      (err) => {
        setLocLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocError("Location access is required to post an activity.");
        } else {
          setLocError("Could not get your location. Please try again.");
        }
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  /* ── Submit ───────────────────────────────────────────────── */
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activity) { setSubmitError("Please select an activity type."); return; }
    if (!coords)   { setSubmitError("Location is required to post."); return; }
    if (!user)     { router.replace("/login"); return; }

    setSubmitting(true);
    setSubmitError(null);

    const { scheduled_at, expires_at } = buildTimestamps(mode, planTime, tripDate);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from("activities") as any).insert({
      host_id:          user.id,
      mode,
      activity_type:    activity,
      title:            activityTitles[activity] ?? "Activity",
      description:      note.trim() || null,
      latitude:         coords.lat,
      longitude:        coords.lng,
      location_name:    locationName,
      scheduled_at,
      expires_at,
      max_participants: maxParticipants,
      gender_preference: "any",
      is_active:        true,
    });

    setSubmitting(false);

    if (error) {
      setSubmitError(error.message);
    } else {
      setShowToast(true);
      setTimeout(() => router.replace("/"), 1800);
    }
  }

  /* ── Render ───────────────────────────────────────────────── */
  return (
    <ProtectedPage>
      {/* ── Toast notification ──────────────────────────────── */}
      {showToast && (
        <div
          style={{
            position: "fixed",
            bottom: "90px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "#16a34a",
            color: "#fff",
            padding: "12px 24px",
            borderRadius: "999px",
            fontSize: "14px",
            fontWeight: 600,
            fontFamily: "var(--font-body)",
            zIndex: 100,
            boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            animation: "toastIn 0.25s ease",
          }}
        >
          <style>{`
            @keyframes toastIn {
              from { opacity: 0; transform: translateX(-50%) translateY(12px); }
              to   { opacity: 1; transform: translateX(-50%) translateY(0); }
            }
          `}</style>
          <span>✅</span> Activity posted!
        </div>
      )}

      <div className="app-shell" style={{ overflowY: "auto", paddingBottom: "100px" }}>
        <form onSubmit={handleSubmit}>
          <div style={{ padding: "28px 20px 0" }}>

            {/* ── Header ────────────────────────────────────── */}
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

            {/* ── Location status bar ───────────────────────── */}
            <div
              style={{
                marginTop: "16px",
                padding: "10px 14px",
                borderRadius: "10px",
                background: locError
                  ? "rgba(220,38,38,0.08)"
                  : locLoading
                  ? "var(--surface)"
                  : "rgba(22,163,74,0.08)",
                border: "1px solid",
                borderColor: locError
                  ? "#dc2626"
                  : locLoading
                  ? "var(--border)"
                  : "#16a34a",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "12px",
              }}
            >
              {locLoading && (
                <>
                  <Spinner color="var(--text-muted)" />
                  <span style={{ color: "var(--text-muted)" }}>
                    Getting your location…
                  </span>
                </>
              )}
              {locError && (
                <>
                  <span>⚠️</span>
                  <span style={{ color: "#fca5a5" }}>{locError}</span>
                </>
              )}
              {coords && !locError && (
                <>
                  <span>📍</span>
                  <span style={{ color: "#4ade80", fontWeight: 500 }}>
                    {locationName || "Location found"}
                  </span>
                </>
              )}
            </div>

            {/* ── Mode selector ─────────────────────────────── */}
            <div style={{ display: "flex", gap: "10px", marginTop: "24px" }}>
              {modes.map((m) => (
                <button
                  key={m.id}
                  type="button"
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

            {/* ── Plan: time picker ─────────────────────────── */}
            {mode === "plan" && (
              <div style={{ marginTop: "20px" }}>
                <p className="label-upper" style={{ marginBottom: "10px" }}>
                  Time
                </p>
                <div
                  style={{
                    background: "var(--input-bg)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    padding: "12px 16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <span style={{ fontSize: "16px" }}>🕐</span>
                  <input
                    type="time"
                    value={planTime}
                    onChange={(e) => setPlanTime(e.target.value)}
                    style={{
                      background: "transparent",
                      border: "none",
                      outline: "none",
                      color: "var(--text-primary)",
                      fontSize: "16px",
                      fontWeight: 600,
                      fontFamily: "var(--font-body)",
                      colorScheme: "dark",
                    }}
                  />
                </div>
              </div>
            )}

            {/* ── Trip: date picker ─────────────────────────── */}
            {mode === "trip" && (
              <div style={{ marginTop: "20px" }}>
                <p className="label-upper" style={{ marginBottom: "10px" }}>
                  Date
                </p>
                <div
                  style={{
                    background: "var(--input-bg)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    padding: "12px 16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <span style={{ fontSize: "16px" }}>📅</span>
                  <input
                    type="date"
                    value={tripDate}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => setTripDate(e.target.value)}
                    style={{
                      background: "transparent",
                      border: "none",
                      outline: "none",
                      color: "var(--text-primary)",
                      fontSize: "16px",
                      fontWeight: 600,
                      fontFamily: "var(--font-body)",
                      colorScheme: "dark",
                    }}
                  />
                </div>
              </div>
            )}

            {/* ── Spark: radius ─────────────────────────────── */}
            {mode === "spark" && (
              <div style={{ marginTop: "20px" }}>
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

            {/* ── Activity type grid ────────────────────────── */}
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
                  type="button"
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

            {/* Show auto-generated title preview */}
            {activity && (
              <div
                style={{
                  marginTop: "10px",
                  padding: "8px 12px",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "12px",
                  color: "var(--text-muted)",
                }}
              >
                <span>✏️</span>
                <span>
                  Will be posted as:{" "}
                  <strong style={{ color: "var(--text-primary)" }}>
                    {activityTitles[activity]}
                  </strong>
                </span>
              </div>
            )}

            {/* ── Optional note ─────────────────────────────── */}
            <div style={{ marginTop: "24px" }}>
              <p className="label-upper" style={{ marginBottom: "10px" }}>
                Note (optional)
              </p>
              <textarea
                rows={3}
                placeholder="Add a note…"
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

            {/* ── Max Participants stepper ──────────────────── */}
            <div style={{ marginTop: "24px" }}>
              <p className="label-upper" style={{ marginBottom: "10px" }}>
                Max Participants
              </p>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0",
                  background: "var(--input-bg)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  overflow: "hidden",
                }}
              >
                <button
                  type="button"
                  onClick={() => setMaxParticipants((p) => Math.max(2, p - 1))}
                  disabled={maxParticipants <= 2}
                  style={{
                    width: "52px",
                    height: "52px",
                    background: "transparent",
                    border: "none",
                    borderRight: "1px solid var(--border)",
                    color: maxParticipants <= 2 ? "var(--text-muted)" : "var(--text-primary)",
                    fontSize: "22px",
                    cursor: maxParticipants <= 2 ? "not-allowed" : "pointer",
                    fontFamily: "var(--font-body)",
                  }}
                >
                  −
                </button>
                <div
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "10px",
                  }}
                >
                  <span style={{ fontSize: "24px", fontWeight: 700, color: "var(--text-primary)" }}>
                    {maxParticipants}
                  </span>
                  <span style={{ fontSize: "10px", color: "var(--text-muted)", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                    {maxParticipants === 1 ? "person" : "people"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMaxParticipants((p) => Math.min(10, p + 1))}
                  disabled={maxParticipants >= 10}
                  style={{
                    width: "52px",
                    height: "52px",
                    background: "transparent",
                    border: "none",
                    borderLeft: "1px solid var(--border)",
                    color: maxParticipants >= 10 ? "var(--text-muted)" : "var(--accent)",
                    fontSize: "22px",
                    cursor: maxParticipants >= 10 ? "not-allowed" : "pointer",
                    fontFamily: "var(--font-body)",
                  }}
                >
                  +
                </button>
              </div>
            </div>

            {/* ── Submit error ──────────────────────────────── */}
            {submitError && (
              <div
                style={{
                  marginTop: "16px",
                  padding: "10px 14px",
                  background: "rgba(220,38,38,0.08)",
                  border: "1px solid #dc2626",
                  borderRadius: "10px",
                  color: "#fca5a5",
                  fontSize: "12px",
                  display: "flex",
                  gap: "8px",
                  alignItems: "flex-start",
                }}
              >
                <span>⚠️</span>
                <span>{submitError}</span>
              </div>
            )}

            {/* ── CTA Button ────────────────────────────────── */}
            <button
              type="submit"
              disabled={submitting || locLoading || !!locError}
              style={{
                marginTop: "24px",
                width: "100%",
                padding: "16px",
                background:
                  submitting || locLoading || locError
                    ? "var(--surface)"
                    : "var(--accent)",
                color:
                  submitting || locLoading || locError
                    ? "var(--text-muted)"
                    : "#fff",
                border: "1px solid",
                borderColor:
                  submitting || locLoading || locError
                    ? "var(--border)"
                    : "var(--accent)",
                borderRadius: "14px",
                fontSize: "16px",
                fontWeight: 700,
                fontFamily: "var(--font-heading)",
                cursor:
                  submitting || locLoading || locError
                    ? "not-allowed"
                    : "pointer",
                letterSpacing: "0.03em",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                transition: "all 0.2s ease",
              }}
            >
              {submitting ? (
                <>
                  <Spinner color="rgba(255,255,255,0.6)" />
                  Posting…
                </>
              ) : (
                ctaLabel[mode]
              )}
            </button>
          </div>
        </form>

        <BottomNav />
      </div>
    </ProtectedPage>
  );
}

/* ── Spinner ─────────────────────────────────────────────────── */
function Spinner({ color = "#fff" }: { color?: string }) {
  return (
    <span
      style={{
        display: "inline-block",
        width: "15px",
        height: "15px",
        border: `2px solid ${color}`,
        borderTopColor: "transparent",
        borderRadius: "50%",
        animation: "spin 0.7s linear infinite",
        flexShrink: 0,
      }}
    >
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </span>
  );
}
