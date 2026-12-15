"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ProtectedPage from "../components/ProtectedPage";
import { useAuth } from "../lib/auth-context";
import { createClient } from "../lib/supabase";

/* ─── Static data ────────────────────────────────────────────── */
const modes = [
  { id: "spark", icon: "⚡", label: "Spark" },
  { id: "plan",  icon: "📅", label: "Plan"  },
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

type LocationSearchResult = {
  name: string;
  lat: number;
  lng: number;
};

type NominatimSearchItem = {
  display_name?: string;
  lat: string;
  lon: string;
};

const TITLE_MIN_LENGTH = 3;
const TITLE_MAX_LENGTH = 120;

const ctaLabel: Record<string, string> = {
  spark: "Post Spark",
  plan:  "Post Plan",
  trip:  "Post Trip",
};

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

function isTitleValid(title: string): boolean {
  const trimmedLength = title.trim().length;
  return trimmedLength >= TITLE_MIN_LENGTH && trimmedLength <= TITLE_MAX_LENGTH;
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
  const [customTitle, setCustomTitle] = useState("");
  // Use local date for default — toISOString() gives UTC date which is
  // yesterday for IST users in the early morning hours
  const [tripDate, setTripDate] = useState(localDateStr);

  // Geolocation state
  const [locLoading,   setLocLoading]   = useState(true);
  const [locError,     setLocError]     = useState<string | null>(null);
  const [coords,       setCoords]       = useState<{ lat: number; lng: number } | null>(null);
  const [locationName, setLocationName] = useState<string>("");
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);
  const [locationSearchQuery, setLocationSearchQuery] = useState("");
  const [locationSearchResults, setLocationSearchResults] = useState<LocationSearchResult[]>([]);
  const [searchingLocation, setSearchingLocation] = useState(false);
  const [locationSearchError, setLocationSearchError] = useState<string | null>(null);

  // Submit state
  const [submitting,  setSubmitting]  = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showToast,   setShowToast]   = useState(false);
  const trimmedTitle = customTitle.trim();
  const titleLength = customTitle.length;
  const isNearTitleLimit = titleLength >= 85;
  const showInlineTitleError = customTitle.length > 0 && !isTitleValid(customTitle);
  const isSubmitDisabled =
    submitting ||
    !activity ||
    !trimmedTitle ||
    !isTitleValid(customTitle) ||
    !coords;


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

  useEffect(() => {
    if (!isSearchingLocation) {
      return;
    }

    const query = locationSearchQuery.trim();

    if (query.length < 2) {
      setLocationSearchResults([]);
      setSearchingLocation(false);
      setLocationSearchError(null);
      return;
    }

    const timeoutId = window.setTimeout(async () => {
      setSearchingLocation(true);
      setLocationSearchError(null);

      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5`
        );
        if (!response.ok) {
          throw new Error("Location search failed");
        }

        const data = (await response.json()) as NominatimSearchItem[];

        setLocationSearchResults(
          (data ?? [])
            .map((item) => ({
              name: item.display_name ?? "Unknown location",
              lat: Number(item.lat),
              lng: Number(item.lon),
            }))
            .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng))
        );
      } catch {
        setLocationSearchResults([]);
        setLocationSearchError("Could not search locations right now. Please try again.");
      } finally {
        setSearchingLocation(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [isSearchingLocation, locationSearchQuery]);

  function closeLocationSearch() {
    setIsSearchingLocation(false);
    setLocationSearchQuery("");
    setLocationSearchResults([]);
    setSearchingLocation(false);
    setLocationSearchError(null);
  }

  function handleSelectLocation(result: LocationSearchResult) {
    setCoords({ lat: result.lat, lng: result.lng });
    setLocationName(result.name);
    setLocError(null);
    closeLocationSearch();
  }

  /* ── Submit ───────────────────────────────────────────────── */
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || showToast) return;
    if (!customTitle.trim() || !isTitleValid(customTitle)) {
      setSubmitError("Please enter a title (3–120 characters).");
      return;
    }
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
      title:            customTitle.trim().slice(0, TITLE_MAX_LENGTH),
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
            background: "var(--sage)",
            color: "var(--on-accent)",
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

      {isSearchingLocation && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            zIndex: 50,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "420px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "18px",
              padding: "18px",
              boxShadow: "0 18px 50px rgba(0,0,0,0.35)",
            }}
          >
            <h2
              style={{
                fontFamily: "var(--font-heading)",
                fontSize: "20px",
                fontWeight: 700,
                color: "var(--text-primary)",
              }}
            >
              Search location
            </h2>

            <input
              type="text"
              value={locationSearchQuery}
              onChange={(e) => setLocationSearchQuery(e.target.value)}
              placeholder="Search for a place"
              autoFocus
              style={{
                width: "100%",
                marginTop: "14px",
                background: "var(--input-bg)",
                border: "1px solid var(--border)",
                borderRadius: "12px",
                padding: "12px 14px",
                color: "var(--text-primary)",
                fontSize: "14px",
                fontFamily: "var(--font-body)",
                outline: "none",
              }}
            />

            <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "8px" }}>
              {searchingLocation ? (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    color: "var(--text-muted)",
                    fontSize: "13px",
                  }}
                >
                  <Spinner color="var(--text-muted)" />
                  Searching locations…
                </div>
              ) : null}

              {!searchingLocation &&
              locationSearchQuery.trim().length >= 2 &&
              !locationSearchError &&
              locationSearchResults.length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: "13px" }}>
                  No locations found.
                </p>
              ) : null}

              {locationSearchError ? (
                <p style={{ color: "var(--danger)", fontSize: "13px" }}>
                  {locationSearchError}
                </p>
              ) : null}

              {!searchingLocation && locationSearchQuery.trim().length < 2 ? (
                <p style={{ color: "var(--text-muted)", fontSize: "13px" }}>
                  Type at least 2 characters to search.
                </p>
              ) : null}

              {locationSearchResults.map((result) => (
                <button
                  key={`${result.name}-${result.lat}-${result.lng}`}
                  type="button"
                  onClick={() => handleSelectLocation(result)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    background: "var(--input-bg)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    padding: "12px 14px",
                    color: "var(--text-primary)",
                    fontSize: "13px",
                    fontFamily: "var(--font-body)",
                    cursor: "pointer",
                    transition: "background 0.15s ease, border-color 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = "var(--accent)";
                    e.currentTarget.style.background = "var(--accent-soft)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = "var(--border)";
                    e.currentTarget.style.background = "var(--input-bg)";
                  }}
                >
                  {result.name}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "18px" }}>
              <button
                type="button"
                onClick={closeLocationSearch}
                style={{
                  flex: 1,
                  padding: "11px 14px",
                  background: "var(--input-bg)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  color: "var(--text-primary)",
                  fontSize: "13px",
                  fontWeight: 600,
                  fontFamily: "var(--font-body)",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={closeLocationSearch}
                style={{
                  flex: 1,
                  padding: "11px 14px",
                  background: "var(--accent-soft)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  color: "var(--accent)",
                  fontSize: "13px",
                  fontWeight: 600,
                  fontFamily: "var(--font-body)",
                  cursor: "pointer",
                }}
              >
                Keep current location
              </button>
            </div>
          </div>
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
                  ? "var(--danger-soft)"
                  : locLoading
                  ? "var(--surface)"
                  : "var(--sage-soft)",
                border: "1px solid",
                borderColor: locError
                  ? "var(--danger)"
                  : locLoading
                  ? "var(--border)"
                  : "var(--sage)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                fontSize: "12px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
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
                    <span style={{ color: "var(--danger)" }}>
                      {locError} Choose a location manually to continue.
                    </span>
                  </>
                )}
                {coords && (
                  <>
                    <span>📍</span>
                    <span
                      style={{
                        color: "var(--sage)",
                        fontWeight: 500,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {locationName || "Location found"}
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsSearchingLocation(true)}
                style={{
                  flexShrink: 0,
                  padding: "6px 10px",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "999px",
                  color: "var(--text-primary)",
                  fontSize: "11px",
                  fontWeight: 600,
                  fontFamily: "var(--font-body)",
                  cursor: "pointer",
                }}
              >
                Change location
              </button>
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
                    background: mode === m.id ? "var(--accent-soft)" : "var(--surface)",
                    color: mode === m.id ? "var(--accent)" : "var(--text-muted)",
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                    transition: "background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease",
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
                    background: activity === a.id ? "var(--accent-soft)" : "var(--surface)",
                    color: activity === a.id ? "var(--accent)" : "var(--text-primary)",
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                    transition: "background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease",
                  }}
                >
                  <span style={{ fontSize: "20px" }}>{a.emoji}</span>
                  <span style={{ fontSize: "11px", fontWeight: 500 }}>{a.label}</span>
                </button>
              ))}
            </div>

            {activity && (
              <div style={{ marginTop: "20px" }}>
                <p className="label-upper" style={{ marginBottom: "10px" }}>
                  Title
                </p>
                <input
                  type="text"
                  placeholder="What are you planning? (e.g., 'Coffee at Starbucks')"
                  value={customTitle}
                  onChange={(e) => {
                    setCustomTitle(e.target.value.slice(0, TITLE_MAX_LENGTH));
                    if (submitError === "Please enter a title (3–120 characters).") {
                      setSubmitError(null);
                    }
                  }}
                  aria-invalid={showInlineTitleError}
                  aria-describedby="title-help title-count"
                  style={{
                    width: "100%",
                    background: "var(--input-bg)",
                    border: showInlineTitleError ? "1px solid var(--warning)" : "1px solid var(--border)",
                    borderRadius: "12px",
                    padding: "12px 16px",
                    color: "var(--text-primary)",
                    fontSize: "14px",
                    fontFamily: "var(--font-body)",
                    outline: "none",
                  }}
                />
                <div
                  style={{
                    marginTop: "8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                  }}
                >
                  <p
                    id="title-help"
                    role={showInlineTitleError ? "alert" : undefined}
                    style={{
                      minHeight: "18px",
                      color: showInlineTitleError ? "var(--warning)" : "var(--text-muted)",
                      fontSize: "12px",
                    }}
                  >
                    {showInlineTitleError
                      ? "Please enter a title (3–120 characters)."
                      : "Choose a clear title so people know what you are planning."}
                  </p>
                  <span
                    id="title-count"
                    style={{
                      flexShrink: 0,
                      color: isNearTitleLimit ? "var(--warning)" : "var(--text-muted)",
                      fontSize: "12px",
                    }}
                  >
                    {titleLength} / {TITLE_MAX_LENGTH} characters
                  </span>
                </div>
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
                  background: "var(--danger-soft)",
                  border: "1px solid var(--danger)",
                  borderRadius: "10px",
                  color: "var(--danger)",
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
              disabled={isSubmitDisabled}
              aria-label={
                isSubmitDisabled
                  ? "Complete the activity type, title, and location before posting"
                  : ctaLabel[mode]
              }
              title={
                isSubmitDisabled
                  ? "Complete the activity type, title, and location before posting"
                  : undefined
              }
              style={{
                marginTop: "24px",
                width: "100%",
                padding: "16px",
                background:
                  isSubmitDisabled
                    ? "var(--surface)"
                    : "var(--accent)",
                color:
                  isSubmitDisabled
                    ? "var(--text-muted)"
                    : "var(--on-accent)",
                border: "1px solid",
                borderColor:
                  isSubmitDisabled
                    ? "var(--border)"
                    : "var(--accent)",
                borderRadius: "14px",
                fontSize: "16px",
                fontWeight: 700,
                fontFamily: "var(--font-heading)",
                cursor:
                  isSubmitDisabled
                    ? "not-allowed"
                    : "pointer",
                letterSpacing: "0.03em",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                transition: "background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease, transform 0.2s ease",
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

      </div>
    </ProtectedPage>
  );
}

/* ── Spinner ─────────────────────────────────────────────────── */
function Spinner({ color = "var(--on-accent)" }: { color?: string }) {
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
