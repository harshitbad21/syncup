"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import ProtectedPage from "./components/ProtectedPage";
import { supabase } from "@/app/lib/supabase";
import { useAuth } from "./lib/auth-context";
import { haversineDistanceKm } from "./lib/geo";

const ActivityMap = dynamic(() => import("./components/ActivityMap"), {
  ssr: false,
  // Hold the space (and show something warm) while the map chunk loads.
  loading: () => (
    <div
      className="skeleton"
      style={{ position: "absolute", inset: 0, borderRadius: 0 }}
      aria-hidden
    />
  ),
});

/* ─── Types ───────────────────────────────────────────────── */
interface Activity {
  id: string;
  host_id: string;
  host_name: string;
  mode: string;
  activity_type: string;
  title: string;
  description: string | null;
  latitude: number;
  longitude: number;
  scheduled_at: string;
  expires_at: string;
  max_participants: number;
  is_active: boolean;
}

/* ─── Session cache ───────────────────────────────────────────
   Keeps the last result in memory so coming back to the Map tab
   paints instantly, then quietly refreshes in the background.
──────────────────────────────────────────────────────────────── */
let activitiesCache: Activity[] | null = null;
let coordsCache: { lat: number; lng: number } | null = null;

/* ─── Static lookup maps ──────────────────────────────────── */
const typeEmoji: Record<string, string> = {
  smoke:  "🚬", coffee: "☕", drinks: "🍺", club:   "🎵",
  trek:   "🥾", sports: "🏸", food:   "🍕", movie:  "🎬",
  walk:   "🚶", gaming: "🎮", other:  "✨",
};

// Which colour bucket does an activity fall into?
function colorKey(a: Activity): string {
  if (a.mode === "spark")             return "spark";
  if (a.activity_type === "club")     return "clubbing";
  if (a.activity_type === "trek")     return "trekking";
  return "other";
}

// soft = tile / badge background, ink = text on soft, pin = map pin fill
const tones: Record<string, { soft: string; ink: string; pin: string }> = {
  spark:    { soft: "var(--accent-soft)", ink: "var(--accent-ink)", pin: "var(--accent)" },
  clubbing: { soft: "var(--plum-soft)",   ink: "var(--plum)",       pin: "var(--plum)" },
  trekking: { soft: "var(--sage-soft)",   ink: "var(--sage)",       pin: "var(--sage)" },
  other:    { soft: "var(--sun-soft)",    ink: "var(--sun)",        pin: "var(--sun)" },
};

// Human-readable scheduled time
function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMin = (d.getTime() - now.getTime()) / 60000;
  if (diffMin < 5)  return "Now";
  if (diffMin < 60) return `In ${Math.round(diffMin)} min`;
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const filters = [
  { label: "All",       match: (a: Activity) => true },
  { label: "🎵 Club",   match: (a: Activity) => a.activity_type === "club" },
  { label: "🥾 Trek",   match: (a: Activity) => a.activity_type === "trek" },
  { label: "☕ Coffee", match: (a: Activity) => a.activity_type === "coffee" },
  { label: "⚡ Spark",  match: (a: Activity) => a.mode === "spark" },
];

const distanceOptions = [
  { label: "Any", value: "any" },
  { label: "2 km", value: 2 },
  { label: "5 km", value: 5 },
  { label: "10 km", value: 10 },
  { label: "25 km", value: 25 },
] as const;

/* ─── Component ───────────────────────────────────────────── */
export default function MapPage() {
  const { user }          = useAuth();

  const [activeFilter, setActiveFilter] = useState("All");
  const [activities,   setActivities]   = useState<Activity[]>(() => activitiesCache ?? []);
  const [loading,      setLoading]      = useState(activitiesCache === null);
  const [locLoading,   setLocLoading]   = useState(coordsCache === null);
  const [locError,     setLocError]     = useState<string | null>(null);
  const [userCoords,   setUserCoords]   = useState<{ lat: number; lng: number } | null>(coordsCache);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | "any">("any");
  const [searchText,   setSearchText]   = useState("");
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [requestedIds, setRequestedIds] = useState<Record<string, true>>({});
  const [requestErrors, setRequestErrors] = useState<Record<string, string>>({});
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  /* ── Geolocation on mount ──────────────────────────────── */
  useEffect(() => {
    if (!navigator.geolocation) {
      setLocError("Geolocation is not supported by your browser.");
      setLocLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        coordsCache = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserCoords(coordsCache);
        setLocLoading(false);
      },
      (err) => {
        setLocLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocError("Location permission denied. Distance filtering is disabled.");
        } else {
          setLocError("Could not get your location. Distance filtering is disabled.");
        }
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  /* ── Fetch live activities ──────────────────────────────── */
  useEffect(() => {
    let cancelled = false;

    const fetchMapData = async () => {
      // Stale-while-revalidate: only show the loading state when we have nothing cached.
      if (activitiesCache === null) setLoading(true);
      setLoadFailed(false);

      const nowIso = new Date().toISOString();
      const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

      // Step 1: fetch activities normally (no join)
      const {
        data: activitiesData,
        error: activitiesError,
      } = await supabase
        .from("activities")
        .select("*")
        .eq("is_active", true)
        .gt("scheduled_at", cutoffIso)
        .gt("expires_at", nowIso)
        .order("scheduled_at")
        .limit(30);

      if (cancelled) return;

      if (activitiesError) {
        console.error("[SyncUp] Map fetch FAILED", {
          message: activitiesError.message,
          details: (activitiesError as any).details,
          hint: (activitiesError as any).hint,
          code: (activitiesError as any).code,
        });
        // Keep whatever we already have on screen; just flag the failure.
        setLoadFailed(true);
        setLoading(false);
        return;
      }

      const activities = (activitiesData ?? []) as Omit<Activity, "host_name">[];

      // Step 2: fetch host names
      const hostIds = Array.from(new Set(activities.map((a) => a.host_id).filter(Boolean)));
      let profiles: Array<{ id: string; name: string }> = [];

      if (hostIds.length > 0) {
        const {
          data: profilesData,
          error: profilesError,
        } = await supabase
          .from("profiles")
          .select("id, name")
          .in("id", hostIds);

        if (profilesError) {
          console.error("[SyncUp] Host profile fetch FAILED", {
            message: profilesError.message,
            details: (profilesError as any).details,
            hint: (profilesError as any).hint,
            code: (profilesError as any).code,
          });
        } else {
          profiles = (profilesData ?? []) as Array<{ id: string; name: string }>;
        }
      }

      // Step 3: merge into activities
      const activitiesWithHosts: Activity[] = activities.map((a) => ({
        ...(a as any),
        host_name: profiles.find((p) => p.id === a.host_id)?.name ?? "Unknown",
      }));

      activitiesCache = activitiesWithHosts;
      setActivities(activitiesWithHosts);
      setLoading(false);
    };

    fetchMapData().catch((err) => {
      if (cancelled) return;
      console.error("[SyncUp] Map fetch threw", err);
      setLoadFailed(true);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  /* ── Preload pending join requests for current user ─────── */
  const activityIdsKey = useMemo(() => activities.map((a) => a.id).sort().join(","), [activities]);

  useEffect(() => {
    if (!user || activities.length === 0) {
      setRequestedIds({});
      return;
    }

    let cancelled = false;

    const fetchPendingRequests = async () => {
      const activityIds = activities.map((a) => a.id);

      const { data, error } = await supabase
        .from("join_requests")
        .select("activity_id")
        .eq("requester_id", user.id)
        .in("status", ["pending", "approved"])
        .in("activity_id", activityIds);

      if (cancelled) return;

      if (error) {
        console.error("[SyncUp] Pending request fetch failed", {
          message: error.message,
          code: (error as any).code ?? null,
          details: (error as any).details ?? null,
          hint: (error as any).hint ?? null,
          status: (error as any).status ?? null,
          raw: error,
        });
        return;
      }

      const nextRequestedIds = Object.fromEntries(
        (data ?? []).map((row: { activity_id: string }) => [row.activity_id, true as const])
      );
      setRequestedIds(nextRequestedIds);
    };

    fetchPendingRequests();

    return () => {
      cancelled = true;
    };
  }, [user, activityIdsKey]);

  async function handleRequestToJoin(activityId: string) {
    if (!user || requestingId === activityId || requestedIds[activityId]) return;

    setRequestingId(activityId);
    setRequestErrors((prev) => {
      const next = { ...prev };
      delete next[activityId];
      return next;
    });

    try {
      const { error } = await supabase
        .from("join_requests")
        .insert({
          activity_id: activityId,
          requester_id: user.id,
          status: "pending",
          created_at: new Date().toISOString(),
        });

      if (error) {
        console.error("[SyncUp] Request to join failed", {
          message: error.message,
          code: (error as any).code ?? null,
          details: (error as any).details ?? null,
          hint: (error as any).hint ?? null,
          status: (error as any).status ?? null,
          raw: error,
        });
        setRequestErrors((prev) => ({
          ...prev,
          [activityId]: error.message,
        }));
        return;
      }

      setRequestedIds((prev) => ({
        ...prev,
        [activityId]: true,
      }));
    } finally {
      setRequestingId((curr) => (curr === activityId ? null : curr));
    }
  }

  /* ── Client-side filtering ──────────────────────────────── */
  const filtered = useMemo(() => {
    const filterFn = filters.find((f) => f.label === activeFilter)?.match ?? (() => true);
    return activities.filter((a) => {
      const matchesFilter = filterFn(a);
      const matchesSearch =
        !searchText.trim() ||
        a.title.toLowerCase().includes(searchText.toLowerCase()) ||
        (a.host_name ?? "").toLowerCase().includes(searchText.toLowerCase());

      const matchesDistance =
        maxDistanceKm === "any" ||
        !userCoords ||
        haversineDistanceKm(userCoords, { lat: a.latitude, lng: a.longitude }) <= maxDistanceKm;

      return matchesFilter && matchesSearch && matchesDistance;
    });
  }, [activities, activeFilter, searchText, maxDistanceKm, userCoords]);

  useEffect(() => {
    if (!selectedActivityId) {
      return;
    }

    if (!filtered.some((activity) => activity.id === selectedActivityId)) {
      setSelectedActivityId(null);
    }
  }, [filtered, selectedActivityId]);

  useEffect(() => {
    if (!selectedActivityId) {
      return;
    }

    const selectedCard = cardRefs.current[selectedActivityId];

    if (!selectedCard) {
      return;
    }

    selectedCard.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [filtered, selectedActivityId]);

  /* ── Render ─────────────────────────────────────────────── */
  const mapItems = filtered.map((activity) => {
    const tone = tones[colorKey(activity)];
    return {
      id: activity.id,
      latitude: activity.latitude,
      longitude: activity.longitude,
      title: activity.title,
      emoji: typeEmoji[activity.activity_type] ?? "✨",
      color: tone.pin,
    };
  });

  return (
    <ProtectedPage>
      <div className="app-shell" style={{ display: "flex", flexDirection: "column", overflowY: "auto" }}>

        {/* ── Map area ──────────────────────────────────────── */}
        <div
          style={{
            position: "relative",
            height: "64vh",
            minHeight: "380px",
            flexShrink: 0,
            background: "var(--map-bg)",
            overflow: "hidden",
          }}
        >
          <div style={{ position: "absolute", inset: 0, zIndex: 1 }}>
            <ActivityMap
              activities={mapItems}
              selectedActivityId={selectedActivityId}
              onMarkerClick={setSelectedActivityId}
              userCoords={userCoords}
            />
          </div>

          {/* Search + filters (float over the map) */}
          <div style={{ position: "absolute", top: "14px", left: "14px", right: "14px", zIndex: 10 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: "999px",
                padding: "11px 16px",
                boxShadow: "var(--shadow-card)",
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="text"
                aria-label="Search activities"
                placeholder="Search plans or people"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                style={{
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  color: "var(--text-primary)",
                  fontSize: "14px",
                  flex: 1,
                  minWidth: 0,
                  fontFamily: "var(--font-body)",
                }}
              />
              {searchText && (
                <button
                  onClick={() => setSearchText("")}
                  aria-label="Clear search"
                  style={{
                    background: "var(--surface-2)",
                    border: "none",
                    color: "var(--text-muted)",
                    cursor: "pointer",
                    fontSize: "14px",
                    width: "22px",
                    height: "22px",
                    borderRadius: "50%",
                    lineHeight: 1,
                  }}
                >
                  ×
                </button>
              )}
            </div>

            {/* Activity filters */}
            <div
              className="hide-scrollbar"
              style={{ display: "flex", gap: "8px", marginTop: "10px", overflowX: "auto", padding: "2px 2px 4px" }}
            >
              {filters.map((f) => {
                const active = activeFilter === f.label;
                return (
                  <button
                    key={f.label}
                    onClick={() => setActiveFilter(f.label)}
                    aria-pressed={active}
                    style={{
                      flexShrink: 0,
                      padding: "7px 14px",
                      borderRadius: "999px",
                      border: "1px solid",
                      borderColor: active ? "var(--ink)" : "var(--border)",
                      background: active ? "var(--ink)" : "var(--surface)",
                      color: active ? "var(--on-ink)" : "var(--text-primary)",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                      fontFamily: "var(--font-body)",
                      boxShadow: active ? "none" : "var(--shadow-sm)",
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            {/* Distance filter */}
            <div
              className="hide-scrollbar"
              style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "2px", overflowX: "auto", padding: "2px" }}
            >
              <span
                style={{
                  flexShrink: 0,
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "var(--text-muted)",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "999px",
                  padding: "5px 10px",
                  boxShadow: "var(--shadow-sm)",
                }}
              >
                📍 Within
              </span>
              {distanceOptions.map((option) => {
                const active = maxDistanceKm === option.value;
                const disabled = !userCoords && option.value !== "any";
                return (
                  <button
                    key={option.label}
                    onClick={() => setMaxDistanceKm(option.value)}
                    disabled={disabled}
                    aria-pressed={active}
                    style={{
                      flexShrink: 0,
                      padding: "5px 11px",
                      borderRadius: "999px",
                      border: "1px solid",
                      borderColor: active ? "var(--accent)" : "var(--border)",
                      background: active ? "var(--accent-soft)" : "var(--surface)",
                      color: active ? "var(--accent-ink)" : "var(--text-muted)",
                      fontSize: "11.5px",
                      fontWeight: 700,
                      cursor: disabled ? "not-allowed" : "pointer",
                      opacity: disabled ? 0.5 : 1,
                      fontFamily: "var(--font-body)",
                      boxShadow: "var(--shadow-sm)",
                    }}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            {locLoading ? (
              <p style={{ marginTop: "6px", fontSize: "11px", color: "var(--text-muted)" }}>
                Finding you…
              </p>
            ) : locError ? (
              <p
                style={{
                  marginTop: "6px",
                  display: "inline-block",
                  fontSize: "11px",
                  color: "var(--warning)",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                  padding: "4px 10px",
                }}
              >
                {locError}
              </p>
            ) : null}
          </div>

          {/* Empty state on the map */}
          {!loading && filtered.length === 0 && !loadFailed && (
            <div
              style={{
                position: "absolute",
                left: "20px",
                right: "20px",
                bottom: "44px",
                zIndex: 6,
                display: "flex",
                alignItems: "center",
                gap: "14px",
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: "22px",
                padding: "16px",
                boxShadow: "var(--shadow-pop)",
              }}
            >
              <span style={{ fontSize: "30px" }} aria-hidden>🌤️</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="font-heading" style={{ fontSize: "16px", fontWeight: 700 }}>
                  Quiet around here
                </p>
                <p style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
                  Be the spark — post a plan and see who joins.
                </p>
              </div>
              <Link
                href="/post"
                style={{
                  flexShrink: 0,
                  background: "var(--ink)",
                  color: "var(--on-ink)",
                  textDecoration: "none",
                  fontSize: "12px",
                  fontWeight: 700,
                  borderRadius: "999px",
                  padding: "9px 14px",
                }}
              >
                Post
              </Link>
            </div>
          )}
        </div>

        {/* ── Bottom drawer ─────────────────────────────────── */}
        <div
          style={{
            position: "relative",
            zIndex: 5,
            marginTop: "-28px",
            background: "var(--bg)",
            borderRadius: "30px 30px 0 0",
            boxShadow: "0 -10px 30px rgba(80, 52, 30, 0.10)",
            padding: "10px 0 120px",
          }}
        >
          <div
            style={{
              width: "40px",
              height: "4px",
              borderRadius: "999px",
              background: "var(--border-strong)",
              margin: "0 auto 14px",
            }}
          />

          {/* Header row */}
          <div style={{ padding: "0 20px", marginBottom: "12px" }}>
            {loading ? (
              <p className="label-upper" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <MiniSpinner /> Finding plans near you…
              </p>
            ) : (
              <>
                <h2 style={{ fontSize: "24px", lineHeight: 1.1 }}>
                  {filtered.length === 0
                    ? "Nothing yet"
                    : `${filtered.length} ${filtered.length === 1 ? "plan" : "plans"} happening nearby`}
                </h2>
                <p style={{ marginTop: "4px", fontSize: "12.5px", color: "var(--text-muted)" }}>
                  Tap a card to find it on the map, then ask to join.
                </p>
              </>
            )}
          </div>

          {/* Cards */}
          {loading ? (
            <div className="hide-scrollbar" style={{ display: "flex", gap: "12px", overflowX: "auto", padding: "4px 20px" }}>
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="skeleton"
                  style={{ flexShrink: 0, width: "262px", height: "196px", borderRadius: "24px" }}
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            loadFailed ? (
              <div style={{ textAlign: "center", padding: "8px 24px" }}>
                <p style={{ color: "var(--text-muted)", fontSize: "13px" }}>
                  Couldn&apos;t load plans. Check your connection and try again.
                </p>
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  style={{ marginTop: "10px", background: "var(--ink)", color: "var(--on-ink)", border: "none", borderRadius: "999px", padding: "9px 18px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                >
                  Try again
                </button>
              </div>
            ) : (
            <p style={{ color: "var(--text-muted)", fontSize: "13px", textAlign: "center", padding: "8px 24px" }}>
              No activities match these filters. Try widening the distance or clearing the search.
            </p>
            )
          ) : (
            <div
              className="hide-scrollbar"
              style={{ display: "flex", gap: "12px", overflowX: "auto", padding: "4px 20px 12px", scrollSnapType: "x proximity" }}
            >
              {filtered.map((a) => {
                const tone  = tones[colorKey(a)];
                const emoji = typeEmoji[a.activity_type] ?? "✨";
                const isSelected = selectedActivityId === a.id;
                const distanceKm = userCoords
                  ? haversineDistanceKm(userCoords, { lat: a.latitude, lng: a.longitude })
                  : null;
                const requested = !!requestedIds[a.id];
                const sending = requestingId === a.id;
                return (
                  <div
                    key={a.id}
                    ref={(node) => {
                      cardRefs.current[a.id] = node;
                    }}
                    onClick={() => setSelectedActivityId(a.id)}
                    style={{
                      flexShrink: 0,
                      width: "262px",
                      scrollSnapAlign: "start",
                      background: "var(--surface)",
                      border: isSelected ? "1.5px solid var(--accent)" : "1px solid var(--border)",
                      borderRadius: "24px",
                      padding: "16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                      transition: "border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease",
                      boxShadow: isSelected ? "var(--shadow-pop)" : "var(--shadow-card)",
                      transform: isSelected ? "translateY(-3px)" : "translateY(0)",
                      cursor: "pointer",
                    }}
                  >
                    {/* Header */}
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <span
                        aria-hidden
                        style={{
                          width: "46px",
                          height: "46px",
                          borderRadius: "16px",
                          background: tone.soft,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "23px",
                          flexShrink: 0,
                        }}
                      >
                        {emoji}
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <p
                          className="font-heading"
                          style={{
                            fontWeight: 700,
                            fontSize: "17px",
                            lineHeight: 1.2,
                            color: "var(--text-primary)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {a.title}
                        </p>
                        <p style={{ color: "var(--text-muted)", fontSize: "12px", marginTop: "2px" }}>
                          Hosted by {a.host_name}
                        </p>
                      </div>
                    </div>

                    {/* Mode badge + meta */}
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <span
                        style={{
                          fontSize: "10.5px",
                          fontWeight: 800,
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                          background: tone.soft,
                          color: tone.ink,
                          borderRadius: "999px",
                          padding: "4px 10px",
                        }}
                      >
                        {a.mode}
                      </span>
                      <span className="pill">🕐 {formatTime(a.scheduled_at)}</span>
                      <span className="pill">👥 {a.max_participants} max</span>
                      {distanceKm !== null ? (
                        <span className="pill">
                          📍 {distanceKm < 1 ? `${(distanceKm * 1000).toFixed(0)} m` : `${distanceKm.toFixed(1)} km`}
                        </span>
                      ) : null}
                    </div>

                    {/* Note preview */}
                    {a.description && (
                      <p
                        style={{
                          fontSize: "12.5px",
                          lineHeight: 1.45,
                          color: "var(--text-muted)",
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {a.description}
                      </p>
                    )}

                    {/* CTA — 'Your activity' badge for own posts, join button for others */}
                    {a.host_id === user?.id ? (
                      <div
                        style={{
                          background: "var(--surface-2)",
                          border: "1px dashed var(--border-strong)",
                          borderRadius: "999px",
                          padding: "10px",
                          fontSize: "12.5px",
                          fontWeight: 700,
                          color: "var(--text-muted)",
                          textAlign: "center",
                        }}
                      >
                        ✦ Your activity
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRequestToJoin(a.id);
                          }}
                          disabled={sending || requested}
                          style={{
                            background: requested ? "var(--sage-soft)" : "var(--ink)",
                            color: requested ? "var(--sage)" : "var(--on-ink)",
                            border: requested ? "1px solid var(--sage-line)" : "none",
                            borderRadius: "999px",
                            padding: "11px",
                            fontSize: "13px",
                            fontWeight: 700,
                            cursor: sending || requested ? "default" : "pointer",
                            fontFamily: "var(--font-body)",
                            opacity: sending ? 0.8 : 1,
                          }}
                        >
                          {sending ? (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                              <MiniSpinner /> Sending…
                            </span>
                          ) : requested ? (
                            "✓ Request sent"
                          ) : (
                            "Request to join"
                          )}
                        </button>
                        {requestErrors[a.id] && (
                          <p style={{ color: "var(--danger)", fontSize: "11.5px" }}>
                            {requestErrors[a.id]}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </ProtectedPage>
  );
}

function MiniSpinner() {
  return (
    <span
      style={{
        display: "inline-block",
        width: "11px",
        height: "11px",
        border: "2px solid currentColor",
        borderTopColor: "transparent",
        borderRadius: "50%",
        animation: "spin 0.8s linear infinite",
      }}
    />
  );
}
