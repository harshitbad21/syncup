"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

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
  spark: { bg: "var(--accent-soft)", color: "var(--accent-ink)" },
  plan: { bg: "var(--sage-soft)", color: "var(--sage)" },
  trip: { bg: "var(--plum-soft)", color: "var(--plum)" },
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
      <div style={{ padding: "30px 20px 0" }}>
        <p className="label-upper" style={{ color: "var(--accent)" }}>
          Your plans
        </p>
        <h1
          style={{
            marginTop: "8px",
            fontSize: "34px",
            lineHeight: 1.05,
            fontWeight: 800,
            color: "var(--text-primary)",
          }}
        >
          What you&apos;re hosting
        </h1>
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
                  <span
                    aria-hidden
                    style={{
                      width: "84px",
                      height: "84px",
                      borderRadius: "28px",
                      background: "var(--accent-soft)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "40px",
                      transform: "rotate(-5deg)",
                    }}
                  >
                    🗓️
                  </span>
                  <div>
                    <p
                      className="font-heading"
                      style={{
                        color: "var(--text-primary)",
                        fontWeight: 700,
                        fontSize: "22px",
                      }}
                    >
                      Nothing on the calendar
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
                      padding: "13px 28px",
                      background: "var(--ink)",
                      color: "var(--on-ink)",
                      border: "none",
                      borderRadius: "999px",
                      fontSize: "14px",
                      fontWeight: 700,
                      fontFamily: "var(--font-body)",
                      cursor: "pointer",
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
        borderRadius: "22px",
        padding: "16px",
        display: "flex",
        gap: "14px",
        alignItems: "flex-start",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <div
        style={{
          width: "48px",
          height: "48px",
          borderRadius: "16px",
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
        <p
          className="font-heading"
          style={{
            fontWeight: 700,
            fontSize: "16px",
            lineHeight: 1.25,
            color: "var(--text-primary)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            marginBottom: "6px",
          }}
        >
          {plan.title}
        </p>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <span
            style={{
              fontSize: "10px",
              fontWeight: 800,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              background: mc.bg,
              color: mc.color,
              borderRadius: "999px",
              padding: "3px 9px",
            }}
          >
            {mIcon} {plan.mode}
          </span>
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
            borderRadius: "999px",
            padding: "6px 12px",
            color: deleting ? "var(--text-muted)" : "var(--danger)",
            fontSize: "11px",
            fontWeight: 600,
            cursor: deleting ? "not-allowed" : "pointer",
            fontFamily: "var(--font-body)",
          }}
        >
          {deleting ? "…" : "Cancel"}
        </button>
      ) : null}
    </div>
  );
}
