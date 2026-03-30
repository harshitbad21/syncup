"use client";

import { useEffect, useState, useMemo } from "react";
import { useTheme } from "next-themes";
import BottomNav from "./components/BottomNav";
import ProtectedPage from "./components/ProtectedPage";
import { supabase } from "@/app/lib/supabase";
import { useAuth } from "./lib/auth-context";

/* ─── Types ───────────────────────────────────────────────── */
interface Activity {
  id: string;
  host_id: string;
  host_name: string;
  status: string | null;
  datetime: string;
  mode: string;
  activity_type: string;
  title: string;
  description: string | null;
  latitude: number;
  longitude: number;
  scheduled_at: string;
  expires_at: string;
  max_participants: number;
}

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

// Deterministic (but visually spread) pin position derived from the UUID
function stablePos(id: string) {
  let h = 0;
  for (const c of id) h = (((h << 5) - h) + c.charCodeAt(0)) | 0;
  const abs  = Math.abs(h);
  const top  = 20 + (abs % 48);          // 20–68 %
  const left = 12 + ((abs * 1337) % 75); // 12–87 %
  return { top: `${top}%`, left: `${left}%` };
}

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
  { label: "🚬 Spark",  match: (a: Activity) => a.mode === "spark" },
];

/* ─── Component ───────────────────────────────────────────── */
export default function MapPage() {
  const { resolvedTheme } = useTheme();
  const { user }          = useAuth();
  const pinStyles = resolvedTheme === "light" ? lightPins : darkPins;

  const [activeFilter, setActiveFilter] = useState("All");
  const [activities,   setActivities]   = useState<Activity[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [searchText,   setSearchText]   = useState("");
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [requestedIds, setRequestedIds] = useState<Record<string, true>>({});
  const [requestErrors, setRequestErrors] = useState<Record<string, string>>({});

  /* ── Fetch live activities ──────────────────────────────── */
  useEffect(() => {
    let cancelled = false;

    const fetchMapData = async () => {
      setLoading(true);
      console.log("[SyncUp] Starting map fetch...");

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
        .or("status.is.null,status.not.in.(completed,cancelled)")
        .gt("datetime", cutoffIso)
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
        setActivities([]);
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

      console.log(
        `[SyncUp] Map fetched ${activitiesWithHosts.length} activities (with host names)`
      );
      setActivities(activitiesWithHosts);
      setLoading(false);
    };

    fetchMapData();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ── Preload pending join requests for current user ─────── */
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
        .eq("status", "pending")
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
  }, [user, activities]);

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
      return matchesFilter && matchesSearch;
    });
  }, [activities, activeFilter, searchText]);

  /* ── Render ─────────────────────────────────────────────── */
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
          {/* Search bar */}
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
              }}
            >
              <span style={{ fontSize: "16px" }}>🔍</span>
              <input
                type="text"
                placeholder="Search activities..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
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
              {searchText && (
                <button
                  onClick={() => setSearchText("")}
                  style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: "16px", padding: 0 }}
                >
                  ×
                </button>
              )}
            </div>

            {/* Filter pills */}
            <div
              className="hide-scrollbar"
              style={{ display: "flex", gap: "8px", marginTop: "10px", overflowX: "auto", paddingBottom: "2px" }}
            >
              {filters.map((f) => (
                <button
                  key={f.label}
                  onClick={() => setActiveFilter(f.label)}
                  style={{
                    flexShrink: 0,
                    padding: "6px 14px",
                    borderRadius: "999px",
                    border: "1px solid",
                    borderColor: activeFilter === f.label ? "var(--accent)" : "var(--border)",
                    background: activeFilter === f.label ? "rgba(37,99,235,0.15)" : "var(--surface)",
                    color: activeFilter === f.label ? "var(--accent)" : "var(--text-muted)",
                    fontSize: "12px",
                    fontWeight: 500,
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Activity pins — stable positions from UUID hash */}
          {filtered.map((act) => {
            const pos   = stablePos(act.id);
            const s     = pinStyles[colorKey(act)];
            const emoji = typeEmoji[act.activity_type] ?? "✨";
            return (
              <div
                key={act.id}
                style={{
                  position: "absolute",
                  top: pos.top,
                  left: pos.left,
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                  background: s.bg,
                  color: s.color,
                  padding: "5px 10px",
                  borderRadius: "20px",
                  fontSize: "12px",
                  fontWeight: 600,
                  boxShadow: "0 2px 12px rgba(0,0,0,0.25)",
                  cursor: "pointer",
                  zIndex: 5,
                  transform: "translateX(-50%) translateY(-50%)",
                  whiteSpace: "nowrap",
                  transition: "transform 0.15s ease",
                  userSelect: "none",
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLDivElement).style.transform =
                    "translateX(-50%) translateY(-50%) scale(1.1)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLDivElement).style.transform =
                    "translateX(-50%) translateY(-50%) scale(1)";
                }}
              >
                <span>{emoji}</span>
                <span>{act.title}</span>
              </div>
            );
          })}

          {/* Empty state on the map */}
          {!loading && filtered.length === 0 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                color: "var(--text-muted)",
                paddingTop: "80px",
              }}
            >
              <span style={{ fontSize: "32px" }}>🌐</span>
              <p style={{ fontSize: "13px", fontWeight: 500 }}>No activities nearby</p>
              <p style={{ fontSize: "11px" }}>Be the first — post a Spark!</p>
            </div>
          )}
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
          {/* Header row */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
            {loading ? (
              <p className="label-upper" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <MiniSpinner /> Loading nearby…
              </p>
            ) : (
              <p className="label-upper">
                {filtered.length} {filtered.length === 1 ? "Plan" : "Plans"} Nearby
              </p>
            )}
          </div>

          {/* Cards */}
          {loading ? (
            /* Skeleton shimmer cards */
            <div className="hide-scrollbar" style={{ display: "flex", gap: "12px", overflowX: "auto" }}>
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  style={{
                    flexShrink: 0,
                    width: "210px",
                    height: "130px",
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "16px",
                    opacity: 0.5,
                    animation: "pulse 1.5s ease-in-out infinite",
                  }}
                />
              ))}
              <style>{`@keyframes pulse { 0%,100%{opacity:.5} 50%{opacity:.25} }`}</style>
            </div>
          ) : filtered.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: "13px", textAlign: "center", paddingTop: "8px" }}>
              No activities match this filter.
            </p>
          ) : (
            <div className="hide-scrollbar" style={{ display: "flex", gap: "12px", overflowX: "auto" }}>
              {filtered.map((a) => {
                const s     = pinStyles[colorKey(a)];
                const emoji = typeEmoji[a.activity_type] ?? "✨";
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
                    {/* Header */}
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span
                        style={{
                          fontSize: "22px",
                          background: s.bg,
                          borderRadius: "10px",
                          padding: "5px 7px",
                          flexShrink: 0,
                        }}
                      >
                        {emoji}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <p
                          style={{
                            fontWeight: 600,
                            fontSize: "13px",
                            color: "var(--text-primary)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {a.title}
                        </p>
                        <p style={{ color: "var(--text-muted)", fontSize: "11px" }}>
                          {a.host_name}
                        </p>
                      </div>
                    </div>

                    {/* Mode badge + time pill */}
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <span
                        style={{
                          fontSize: "10px",
                          fontWeight: 700,
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                          background: s.bg,
                          color: s.color,
                          borderRadius: "999px",
                          padding: "3px 10px",
                        }}
                      >
                        {a.mode}
                      </span>
                      <span
                        style={{
                          fontSize: "11px",
                          background: "var(--input-bg)",
                          border: "1px solid var(--border)",
                          borderRadius: "999px",
                          padding: "3px 10px",
                          color: "var(--text-muted)",
                        }}
                      >
                        🕐 {formatTime(a.scheduled_at)}
                      </span>
                      <span
                        style={{
                          fontSize: "11px",
                          background: "var(--input-bg)",
                          border: "1px solid var(--border)",
                          borderRadius: "999px",
                          padding: "3px 10px",
                          color: "var(--text-muted)",
                        }}
                      >
                        👥 {a.max_participants} max
                      </span>
                    </div>

                    {/* Note preview — no quotes */}
                    {a.description && (
                      <p
                        style={{
                          fontSize: "11px",
                          color: "var(--text-muted)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {a.description}
                      </p>
                    )}

                    {/* CTA — 'Your activity' badge for own posts, join button for others */}
                    {a.host_id === user?.id ? (
                      <div
                        style={{
                          background: "var(--surface)",
                          border: "1px solid var(--border)",
                          borderRadius: "10px",
                          padding: "8px",
                          fontSize: "11px",
                          fontWeight: 600,
                          color: "var(--text-muted)",
                          textAlign: "center",
                          letterSpacing: "0.04em",
                        }}
                      >
                        ✦ Your activity
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => handleRequestToJoin(a.id)}
                          disabled={requestingId === a.id || !!requestedIds[a.id]}
                          style={{
                            background: requestedIds[a.id] ? "var(--input-bg)" : "var(--accent)",
                            color: requestedIds[a.id] ? "var(--text-muted)" : "#fff",
                            border: requestedIds[a.id] ? "1px solid var(--border)" : "none",
                            borderRadius: "10px",
                            padding: "8px",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor:
                              requestingId === a.id || !!requestedIds[a.id]
                                ? "not-allowed"
                                : "pointer",
                            fontFamily: "var(--font-body)",
                            letterSpacing: "0.02em",
                            opacity: requestingId === a.id ? 0.8 : 1,
                          }}
                        >
                          {requestingId === a.id ? (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                              <MiniSpinner /> Sending...
                            </span>
                          ) : requestedIds[a.id] ? (
                            "Request Sent"
                          ) : (
                            "Request to Join"
                          )}
                        </button>
                        {requestErrors[a.id] && (
                          <p style={{ color: "#ef4444", fontSize: "11px", marginTop: "4px" }}>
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

        <BottomNav />
      </div>
    </ProtectedPage>
  );
}

function MiniSpinner() {
  return (
    <span
      style={{
        display: "inline-block",
        width: "10px",
        height: "10px",
        border: "1.5px solid var(--text-muted)",
        borderTopColor: "transparent",
        borderRadius: "50%",
        animation: "spin 0.8s linear infinite",
      }}
    >
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </span>
  );
}
