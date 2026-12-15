"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import ProtectedPage from "@/app/components/ProtectedPage";
import { createClient } from "@/app/lib/supabase";
import { useAuth } from "@/app/lib/auth-context";

const PAGE_BG = "var(--bg)";

type GroupRow = {
  activity_id: string | null;
  created_at: string;
  activities:
    | {
        id: string;
        title: string | null;
        host_id: string;
        activity_type?: string | null;
      }
    | {
        id: string;
        title: string | null;
        host_id: string;
        activity_type?: string | null;
      }[]
    | null;
};

type ApprovedCountRow = {
  activity_id: string;
};

type GroupListItem = {
  activityId: string;
  title: string;
  participantCount: number;
  lastActivityLabel: string;
  emoji: string;
  isHost: boolean;
};

const TYPE_EMOJI: Record<string, string> = {
  smoke: "🚬", coffee: "☕", drinks: "🍺", club: "🎵", trek: "🥾", sports: "🏸",
  food: "🍕", movie: "🎬", walk: "🚶", gaming: "🎮", other: "✨",
};

function getSingleRelation<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value;
}

export default function GroupsPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<GroupListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadGroups() {
      const supabase = createClient();

      setLoading(true);
      setError(null);

      const { data: chatRows, error: chatError } = await supabase
        .from("activity_chats")
        .select("activity_id, created_at, activities!left(id, title, host_id, activity_type)")
        .order("created_at", { ascending: false });

      if (cancelled) {
        return;
      }

      if (chatError) {
        setError(chatError.message);
        setGroups([]);
        setLoading(false);
        return;
      }

      const typedChatRows = (chatRows ?? []) as GroupRow[];
      const activityIds = typedChatRows
        .map((row) => row.activity_id)
        .filter((value): value is string => !!value);

      let approvedCountByActivity: Record<string, number> = {};

      if (activityIds.length > 0) {
        const { data: approvedRows, error: approvedError } = await supabase
          .from("join_requests")
          .select("activity_id")
          .eq("status", "approved")
          .in("activity_id", activityIds);

        if (approvedError) {
          setError(approvedError.message);
          setGroups([]);
          setLoading(false);
          return;
        }

        approvedCountByActivity = ((approvedRows ?? []) as ApprovedCountRow[]).reduce<
          Record<string, number>
        >((acc, row) => {
          acc[row.activity_id] = (acc[row.activity_id] ?? 0) + 1;
          return acc;
        }, {});
      }

      const nextGroups = typedChatRows
        .map((row) => {
          if (!row.activity_id) {
            return null;
          }

          const activity = getSingleRelation(row.activities);

          return {
            activityId: row.activity_id,
            title: activity?.title?.trim() || "Untitled activity",
            participantCount: (approvedCountByActivity[row.activity_id] ?? 0) + 1,
            lastActivityLabel: "Just now",
            emoji: TYPE_EMOJI[activity?.activity_type ?? ""] ?? "💬",
            isHost: !!activity && activity.host_id === user?.id,
          } satisfies GroupListItem;
        })
        .filter((value): value is GroupListItem => value !== null);

      if (!cancelled) {
        setGroups(nextGroups);
        setLoading(false);
      }
    }

    loadGroups();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return (
    <ProtectedPage>
      <div
        className="app-shell"
        style={{
          minHeight: "100vh",
          background: PAGE_BG,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            flex: 1,
            padding: "28px 20px 104px",
          }}
        >
          <div style={{ marginBottom: "24px" }}>
            <p
              style={{
                color: "var(--accent)",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
              }}
            >
              Groups
            </p>
            <h1
              style={{
                marginTop: "10px",
                color: "var(--text-primary)",
                fontSize: "32px",
                lineHeight: 1.05,
                fontWeight: 800,
                fontFamily: "var(--font-heading)",
              }}
            >
              Your activity chats
            </h1>
            <p
              style={{
                marginTop: "10px",
                color: "var(--text-muted)",
                fontSize: "14px",
                lineHeight: 1.6,
              }}
            >
              Jump into the groups created when plans start filling up.
            </p>
          </div>

          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {[1, 2, 3].map((item) => (
                <div key={item} className="skeleton" style={{ height: "82px", borderRadius: "24px" }} />
              ))}
            </div>
          ) : error ? (
            <div
              style={{
                borderRadius: "24px",
                border: "1px solid var(--accent-line)",
                background: "var(--accent-soft)",
                color: "var(--accent-ink)",
                padding: "16px 18px",
                lineHeight: 1.5,
              }}
            >
              Could not load your groups: {error}
            </div>
          ) : groups.length === 0 ? (
            <div
              style={{
                marginTop: "56px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
                gap: "12px",
                color: "var(--text-muted)",
              }}
            >
              <div
                style={{
                  width: "72px",
                  height: "72px",
                  borderRadius: "24px",
                  background: "var(--accent-soft)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "30px",
                }}
              >
                💬
              </div>
              <div>
                <p style={{ color: "var(--text-primary)", fontSize: "18px", fontWeight: 700 }}>
                  No active groups yet
                </p>
                <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: 1.6 }}>
                  When someone is accepted into an activity, the group chat will show up here.
                </p>
              </div>
              <Link
                href="/"
                style={{
                  marginTop: "4px",
                  background: "var(--ink)",
                  color: "var(--on-ink)",
                  textDecoration: "none",
                  fontSize: "14px",
                  fontWeight: 700,
                  borderRadius: "999px",
                  padding: "12px 20px",
                }}
              >
                Find a plan to join
              </Link>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {groups.map((group) => (
                <Link
                  key={group.activityId}
                  href={`/groups/${group.activityId}`}
                  style={{
                    textDecoration: "none",
                    color: "inherit",
                  }}
                >
                  <article
                    className="card"
                    style={{
                      borderRadius: "24px",
                      padding: "14px 16px",
                      display: "flex",
                      alignItems: "center",
                      gap: "14px",
                    }}
                  >
                    <div
                      aria-hidden="true"
                      style={{
                        width: "52px",
                        height: "52px",
                        borderRadius: "18px",
                        background: "var(--accent-soft)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "24px",
                        flexShrink: 0,
                      }}
                    >
                      {group.emoji}
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <p
                        className="font-heading"
                        style={{
                          color: "var(--text-primary)",
                          fontSize: "17px",
                          fontWeight: 700,
                          lineHeight: 1.25,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {group.title}
                      </p>
                      <div style={{ marginTop: "6px", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span
                          className="pill"
                          style={{
                            background: group.isHost ? "var(--ink)" : "var(--sage-soft)",
                            color: group.isHost ? "var(--on-ink)" : "var(--sage)",
                            fontSize: "11px",
                            fontWeight: 700,
                            padding: "3px 9px",
                          }}
                        >
                          {group.isHost ? "Hosting" : "Joined"}
                        </span>
                        <span style={{ color: "var(--text-muted)", fontSize: "12.5px" }}>
                          {group.participantCount} {group.participantCount === 1 ? "person" : "people"}
                        </span>
                      </div>
                    </div>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ color: "var(--text-faint)", flexShrink: 0 }}>
                      <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </article>
                </Link>
              ))}
            </div>
          )}
        </div>

      </div>
    </ProtectedPage>
  );
}
