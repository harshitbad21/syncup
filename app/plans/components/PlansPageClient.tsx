"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import BottomNav from "@/app/components/BottomNav";
import RequestsList from "@/app/plans/components/RequestsList";
import TabNavigation from "@/app/plans/components/TabNavigation";
import type { PendingJoinRequest } from "@/app/lib/queries/join-requests";
import { createClient } from "@/app/lib/supabase";

export type PlansActivity = {
  id: string;
  mode: string;
  activity_type: string;
  title: string;
  description: string | null;
  location_name: string | null;
  scheduled_at: string;
  expires_at: string;
  max_participants: number;
  is_active: boolean;
};

type PlansPageClientProps = {
  activities: PlansActivity[];
  requests: PendingJoinRequest[];
  userId: string;
};

const tabs = [
  { id: "my-activities", label: "My Activities" },
  { id: "requests", label: "Incoming Requests" },
] as const;

const typeEmoji: Record<string, string> = {
  smoke: "🚬",
  coffee: "☕",
  drinks: "🍺",
  club: "🎵",
  trek: "🥾",
  sports: "🏸",
  food: "🍕",
  movie: "🎬",
  walk: "🚶",
  gaming: "🎮",
  other: "✨",
};

const modeColors: Record<string, { bg: string; color: string }> = {
  spark: { bg: "rgba(153,27,27,0.15)", color: "#fca5a5" },
  plan: { bg: "rgba(37,99,235,0.12)", color: "#93c5fd" },
  trip: { bg: "rgba(124,58,237,0.12)", color: "#c4b5fd" },
};

const modeIcon: Record<string, string> = {
  spark: "⚡",
  plan: "🗓",
  trip: "✈️",
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMin = (d.getTime() - now.getTime()) / 60000;

  if (diffMin < 0) return "Expired";
  if (diffMin < 5) return "Happening now";
  if (diffMin < 60) return `In ${Math.round(diffMin)} min`;
  if (diffMin < 1440) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function isExpired(iso: string) {
  return new Date(iso).getTime() < Date.now();
}

export default function PlansPageClient({
  activities,
  requests,
  userId,
}: PlansPageClientProps) {
  const router = useRouter();
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState<string>("my-activities");
  const [plans, setPlans] = useState<PlansActivity[]>(activities);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function handleDeactivate(id: string) {
    if (deleting === id) return;

    setDeleting(id);

    try {
      setPlans((prev) =>
        prev.map((plan) => (plan.id === id ? { ...plan, is_active: false } : plan))
      );

      const { data: sessionData } = await supabase.auth.getSession();
      console.log("[SyncUp] Cancel session check", {
        userId,
        sessionPresent: !!sessionData.session,
        sessionUserId: sessionData.session?.user?.id ?? null,
        sessionExpiresAt: sessionData.session?.expires_at ?? null,
      });

      const { error } = await supabase
        .from("activities")
        .update({ is_active: false })
        .eq("id", id)
        .eq("host_id", userId);

      if (error) {
        console.error("[SyncUp] Cancel failed", {
          message: error.message,
          code: (error as { code?: string }).code ?? null,
          details: (error as { details?: string }).details ?? null,
          hint: (error as { hint?: string }).hint ?? null,
        });
        setPlans((prev) =>
          prev.map((plan) => (plan.id === id ? { ...plan, is_active: true } : plan))
        );
      }
    } finally {
      setDeleting((current) => (current === id ? null : current));
    }
  }

  const activePlans = plans.filter((plan) => plan.is_active && !isExpired(plan.expires_at));
  const expiredPlans = plans.filter((plan) => !plan.is_active || isExpired(plan.expires_at));

  return (
    <div
      className="app-shell"
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        overflowY: "auto",
        paddingBottom: "100px",
      }}
    >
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
        <TabNavigation
          tabs={tabs.map((tab) => ({ id: tab.id, label: tab.label }))}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          requestCount={requests.length}
        >
          {activeTab === "my-activities" ? (
            <div>
              {plans.length === 0 ? (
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
                    <p
                      style={{
                        color: "var(--text-primary)",
                        fontWeight: 600,
                        fontSize: "16px",
                      }}
                    >
                      No plans yet
                    </p>
                    <p
                      style={{
                        color: "var(--text-muted)",
                        fontSize: "13px",
                        marginTop: "4px",
                      }}
                    >
                      Post your first Spark and see it here.
                    </p>
                  </div>
                  <button
                    type="button"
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
              ) : (
                <>
                  {activePlans.length > 0 ? (
                    <section style={{ marginBottom: expiredPlans.length > 0 ? "28px" : "0" }}>
                      <p className="label-upper" style={{ marginBottom: "12px" }}>
                        Active · {activePlans.length}
                      </p>
                      <div
                        style={{ display: "flex", flexDirection: "column", gap: "10px" }}
                      >
                        {activePlans.map((plan) => (
                          <PlanCard
                            key={plan.id}
                            plan={plan}
                            deleting={deleting === plan.id}
                            onDeactivate={() => handleDeactivate(plan.id)}
                          />
                        ))}
                      </div>
                    </section>
                  ) : null}

                  {expiredPlans.length > 0 ? (
                    <section>
                      <p className="label-upper" style={{ marginBottom: "12px", opacity: 0.6 }}>
                        Past · {expiredPlans.length}
                      </p>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "10px",
                          opacity: 0.55,
                        }}
                      >
                        {expiredPlans.map((plan) => (
                          <PlanCard
                            key={plan.id}
                            plan={plan}
                            deleting={false}
                            onDeactivate={() => {}}
                            past
                          />
                        ))}
                      </div>
                    </section>
                  ) : null}
                </>
              )}
            </div>
          ) : (
            <RequestsList requests={requests} />
          )}
        </TabNavigation>
      </div>

      <BottomNav />
    </div>
  );
}

function PlanCard({
  plan,
  deleting,
  onDeactivate,
  past = false,
}: {
  plan: PlansActivity;
  deleting: boolean;
  onDeactivate: () => void;
  past?: boolean;
}) {
  const emoji = typeEmoji[plan.activity_type] ?? "✨";
  const mc = modeColors[plan.mode] ?? modeColors.plan;
  const mIcon = modeIcon[plan.mode] ?? "🗓";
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
          {plan.location_name ? (
            <span style={{ color: "var(--text-muted)", fontSize: "12px" }}>
              📍 {plan.location_name}
            </span>
          ) : null}
        </div>

        {plan.description ? (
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
        ) : null}
      </div>

      {!past && !expired ? (
        <button
          type="button"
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
      ) : null}
    </div>
  );
}
