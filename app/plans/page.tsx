"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BottomNav from "../components/BottomNav";
import ProtectedPage from "../components/ProtectedPage";
import { useAuth } from "../lib/auth-context";
import { supabase } from "../lib/supabase";

/* ─── Types ───────────────────────────────────────────────── */
interface Activity {
  id: string;
  status: string | null;
  datetime: string;
  mode: string;
  activity_type: string;
  title: string;
  description: string | null;
  location_name: string | null;
  scheduled_at: string;
  expires_at: string;
  max_participants: number;
  is_active: boolean;
}

/* ─── Helpers ────────────────────────────────────────────── */
const typeEmoji: Record<string, string> = {
  smoke:  "🚬", coffee: "☕", drinks: "🍺", club:   "🎵",
  trek:   "🥾", sports: "🏸", food:   "🍕", movie:  "🎬",
  walk:   "🚶", gaming: "🎮", other:  "✨",
};

const modeColors: Record<string, { bg: string; color: string }> = {
  spark: { bg: "rgba(153,27,27,0.15)", color: "#fca5a5" },
  plan:  { bg: "rgba(37,99,235,0.12)", color: "#93c5fd" },
  trip:  { bg: "rgba(124,58,237,0.12)", color: "#c4b5fd" },
};

const modeIcon: Record<string, string> = {
  spark: "⚡", plan: "🗓", trip: "✈️",
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMin = (d.getTime() - now.getTime()) / 60000;

  if (diffMin < 0)    return "Expired";
  if (diffMin < 5)    return "Happening now";
  if (diffMin < 60)   return `In ${Math.round(diffMin)} min`;
  if (diffMin < 1440) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function isExpired(iso: string) {
  return new Date(iso).getTime() < Date.now();
}

/* ─── Component ───────────────────────────────────────────── */
export default function PlansPage() {
  const { user }    = useAuth();
  const router      = useRouter();
  const [plans,     setPlans]     = useState<Activity[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [deleting,  setDeleting]  = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    supabase
      .from("activities")
      .select("id,status,datetime,mode,activity_type,title,description,location_name,scheduled_at,expires_at,max_participants,is_active")
      .eq("host_id", user.id)
      .or("status.is.null,status.not.in.(completed,cancelled)")
      .gt("datetime", cutoffIso)
      .order("scheduled_at", { ascending: false })
      .limit(50)
      .then(({ data, error }: { data: Activity[] | null; error: unknown }) => {
        if (!error && data) setPlans(data as Activity[]);
        setLoading(false);
      });
  }, [user]);

  async function handleDeactivate(id: string) {
    if (!user || deleting === id) return;

    setDeleting(id);

    try {
      // Optimistic update — remove from the active list immediately
      // so the UI responds instantly regardless of Supabase latency or RLS
      setPlans((prev) =>
        prev.map((p) => (p.id === id ? { ...p, is_active: false } : p))
      );

      // Log session/user so we can confirm auth is attached to this request.
      // Avoid logging tokens; just confirm presence + user id.
      const { data: sessionData } = await supabase.auth.getSession();
      console.log("[SyncUp] Cancel session check", {
        authContextUserId: user?.id ?? null,
        sessionPresent: !!sessionData.session,
        sessionUserId: sessionData.session?.user?.id ?? null,
        sessionExpiresAt: sessionData.session?.expires_at ?? null,
      });

      const { error } = await supabase
        .from("activities")
        .update({ is_active: false })
        .eq("id", id)
        .eq("host_id", user.id);

      if (error) {
        // Roll back the optimistic update if Supabase rejected it
        console.error("[SyncUp] Cancel failed", {
          message: error.message,
          code: (error as any).code ?? null,
          details: (error as any).details ?? null,
          hint: (error as any).hint ?? null,
          status: (error as any).status ?? null,
          // Useful for debugging mismatched error shapes between client versions.
          raw: error,
        });
        setPlans((prev) =>
          prev.map((p) => (p.id === id ? { ...p, is_active: true } : p))
        );
      }
    } finally {
      setDeleting((curr) => (curr === id ? null : curr));
    }
  }

  const active  = plans.filter((p) => p.is_active && !isExpired(p.expires_at));
  const expired = plans.filter((p) => !p.is_active || isExpired(p.expires_at));

  return (
    <ProtectedPage>
      <div
        className="app-shell"
        style={{ display: "flex", flexDirection: "column", minHeight: "100vh", overflowY: "auto", paddingBottom: "100px" }}
      >
        {/* ── Header ────────────────────────────────────────── */}
        <div style={{ padding: "28px 20px 0" }}>
          <h1
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: "28px",
              fontWeight: 700,
              color: "var(--text-primary)",
            }}
          >
            My Plans
          </h1>
          <p className="label-upper" style={{ marginTop: "6px" }}>
            Activities you&apos;ve posted
          </p>
        </div>

        <div style={{ padding: "20px" }}>
          {/* ── Loading ─────────────────────────────────────── */}
          {loading && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  style={{
                    height: "90px",
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "16px",
                    opacity: 0.5,
                    animation: "pulse 1.5s ease-in-out infinite",
                  }}
                />
              ))}
              <style>{`@keyframes pulse { 0%,100%{opacity:.5} 50%{opacity:.2} }`}</style>
            </div>
          )}

          {/* ── Empty state ──────────────────────────────────── */}
          {!loading && plans.length === 0 && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "14px",
                paddingTop: "60px",
                textAlign: "center",
              }}
            >
              <span style={{ fontSize: "48px" }}>📋</span>
              <div>
                <p style={{ color: "var(--text-primary)", fontWeight: 600, fontSize: "16px" }}>
                  No plans yet
                </p>
                <p style={{ color: "var(--text-muted)", fontSize: "13px", marginTop: "4px" }}>
                  Post your first Spark and see it here.
                </p>
              </div>
              <button
                onClick={() => router.push("/post")}
                style={{
                  marginTop: "8px",
                  padding: "12px 28px",
                  background: "var(--accent)",
                  color: "#fff",
                  border: "none",
                  borderRadius: "12px",
                  fontSize: "14px",
                  fontWeight: 700,
                  fontFamily: "var(--font-heading)",
                  cursor: "pointer",
                  letterSpacing: "0.03em",
                }}
              >
                Post a Spark ⚡
              </button>
            </div>
          )}

          {/* ── Active plans ─────────────────────────────────── */}
          {!loading && active.length > 0 && (
            <section style={{ marginBottom: "28px" }}>
              <p className="label-upper" style={{ marginBottom: "12px" }}>
                Active · {active.length}
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {active.map((p) => (
                  <PlanCard
                    key={p.id}
                    plan={p}
                    deleting={deleting === p.id}
                    onDeactivate={() => handleDeactivate(p.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* ── Past / cancelled plans ───────────────────────── */}
          {!loading && expired.length > 0 && (
            <section>
              <p className="label-upper" style={{ marginBottom: "12px", opacity: 0.6 }}>
                Past · {expired.length}
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", opacity: 0.55 }}>
                {expired.map((p) => (
                  <PlanCard key={p.id} plan={p} deleting={false} onDeactivate={() => {}} past />
                ))}
              </div>
            </section>
          )}
        </div>

        <BottomNav />
      </div>
    </ProtectedPage>
  );
}

/* ── Plan Card sub-component ─────────────────────────────────── */
function PlanCard({
  plan,
  deleting,
  onDeactivate,
  past = false,
}: {
  plan:         Activity;
  deleting:     boolean;
  onDeactivate: () => void;
  past?:        boolean;
}) {
  const emoji  = typeEmoji[plan.activity_type] ?? "✨";
  const mc     = modeColors[plan.mode] ?? modeColors.plan;
  const mIcon  = modeIcon[plan.mode] ?? "🗓";
  const expired = isExpired(plan.expires_at);

  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "16px",
        padding: "14px 16px",
        display: "flex",
        gap: "14px",
        alignItems: "flex-start",
      }}
    >
      {/* Emoji icon */}
      <div
        style={{
          width: "44px",
          height: "44px",
          borderRadius: "12px",
          background: mc.bg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "22px",
          flexShrink: 0,
        }}
      >
        {emoji}
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
          <p
            style={{
              fontWeight: 600,
              fontSize: "14px",
              color: "var(--text-primary)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {plan.title}
          </p>
          {/* Mode badge */}
          <span
            style={{
              fontSize: "10px",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              background: mc.bg,
              color: mc.color,
              borderRadius: "999px",
              padding: "2px 8px",
              flexShrink: 0,
            }}
          >
            {mIcon} {plan.mode}
          </span>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ color: "var(--text-muted)", fontSize: "12px" }}>
            🕐 {formatDateTime(plan.scheduled_at)}
          </span>
          {plan.location_name && (
            <span style={{ color: "var(--text-muted)", fontSize: "12px" }}>
              📍 {plan.location_name}
            </span>
          )}
        </div>

        {plan.description && (
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "11px",
              marginTop: "4px",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {plan.description}
          </p>
        )}
      </div>

      {/* Cancel button — only for active plans */}
      {!past && !expired && (
        <button
          onClick={onDeactivate}
          disabled={deleting}
          title="Cancel this activity"
          style={{
            flexShrink: 0,
            background: "transparent",
            border: "1px solid var(--border)",
            borderRadius: "8px",
            padding: "6px 10px",
            color: deleting ? "var(--text-muted)" : "#ef4444",
            fontSize: "11px",
            fontWeight: 600,
            cursor: deleting ? "not-allowed" : "pointer",
            fontFamily: "var(--font-body)",
            transition: "all 0.15s ease",
          }}
        >
          {deleting ? "…" : "Cancel"}
        </button>
      )}
    </div>
  );
}
