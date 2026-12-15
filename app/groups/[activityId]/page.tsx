"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import ProtectedPage from "@/app/components/ProtectedPage";
import ChatInput from "@/app/groups/components/ChatInput";
import ChatMessage from "@/app/groups/components/ChatMessage";
import { createClient } from "@/app/lib/supabase";
import { useAuth } from "@/app/lib/auth-context";
import { getProfileDisplayName } from "@/app/lib/profile";

const PAGE_BG = "var(--bg)";

type ActivityChatRow = {
  activity_id: string | null;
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

type ChatMessageRecord = {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAt: string;
};

type BroadcastMessagePayload = {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAt: string;
};

const liveChatActivityIds = new Set<string>();

const TYPE_EMOJI: Record<string, string> = {
  smoke: "🚬", coffee: "☕", drinks: "🍺", club: "🎵", trek: "🥾", sports: "🏸",
  food: "🍕", movie: "🎬", walk: "🚶", gaming: "🎮", other: "✨",
};

const QUICK_REPLIES = ["👋 Hey everyone!", "📍 Where should we meet?", "⏰ Running 5 min late"];

const GROUP_WINDOW_MS = 5 * 60 * 1000;

function statusTone(status: string): { dot: string; label: string } {
  if (status === "Live") return { dot: "var(--sage)", label: "Live" };
  if (status === "Connection issue") return { dot: "var(--danger)", label: "Connection issue" };
  return { dot: "var(--warning)", label: status.replace("...", "…") };
}

function getSingleRelation<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value;
}

function formatTimeLabel(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return "Just now";
  }

  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function ActivityGroupChatPage() {
  const params = useParams<{ activityId: string }>();
  const { user, profile } = useAuth();
  const activityId = params?.activityId ?? "";
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const [activityTitle, setActivityTitle] = useState("Group chat");
  const [activityEmoji, setActivityEmoji] = useState("💬");
  const [unseenCount, setUnseenCount] = useState(0);
  const stickToBottomRef = useRef(true);
  const [participantCount, setParticipantCount] = useState(1);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState(
    activityId && liveChatActivityIds.has(activityId) ? "Live" : "Connecting..."
  );
  const [sendError, setSendError] = useState<string | null>(null);
  const hasSubscribedRef = useRef(false);

  const senderName = useMemo(() => {
    return (
      getProfileDisplayName(profile) ??
      user?.email?.split("@")[0] ??
      "Someone"
    );
  }, [profile, user?.email]);

  useEffect(() => {
    let cancelled = false;

    async function loadChatMeta() {
      if (!activityId) {
        setLoadingError("Missing activity chat ID.");
        setLoadingMeta(false);
        return;
      }

      const supabase = createClient();

      setLoadingMeta(true);
      setLoadingError(null);

      const { data: chatRow, error: chatError } = await supabase
        .from("activity_chats")
        .select("activity_id, activities!left(id, title, host_id, activity_type)")
        .eq("activity_id", activityId)
        .maybeSingle();

      if (cancelled) {
        return;
      }

      if (chatError) {
        setLoadingError(chatError.message);
        setLoadingMeta(false);
        return;
      }

      const typedChatRow = (chatRow as ActivityChatRow | null) ?? null;

      if (!typedChatRow) {
        setLoadingError("This group chat is not available.");
        setLoadingMeta(false);
        return;
      }

      const activity = getSingleRelation(typedChatRow.activities);
      setActivityTitle(activity?.title?.trim() || "Activity group");
      setActivityEmoji(TYPE_EMOJI[activity?.activity_type ?? ""] ?? "💬");

      const { data: approvedRows, error: approvedError } = await supabase
        .from("join_requests")
        .select("activity_id")
        .eq("activity_id", activityId)
        .eq("status", "approved");

      if (cancelled) {
        return;
      }

      if (approvedError) {
        setLoadingError(approvedError.message);
        setLoadingMeta(false);
        return;
      }

      setParticipantCount(((approvedRows ?? []) as ApprovedCountRow[]).length + 1);
      setLoadingMeta(false);
    }

    loadChatMeta();

    return () => {
      cancelled = true;
    };
  }, [activityId]);

  useEffect(() => {
    if (!activityId || !user) {
      return;
    }

    if (liveChatActivityIds.has(activityId)) {
      hasSubscribedRef.current = true;
      setConnectionStatus("Live");
    } else {
      setConnectionStatus("Connecting...");
    }

    const supabase = createClient();
    const channel = supabase.channel(`activity-chat:${activityId}`, {
      config: {
        broadcast: {
          self: true,
        },
      },
    });

    channelRef.current = channel;

    channel
      .on("broadcast", { event: "message" }, ({ payload }: { payload: BroadcastMessagePayload }) => {
        const message = payload;

        setMessages((currentMessages) => {
          if (currentMessages.some((existingMessage) => existingMessage.id === message.id)) {
            return currentMessages;
          }

          return [
            ...currentMessages,
            {
              id: message.id,
              senderId: message.senderId,
              senderName: message.senderName,
              text: message.text,
              sentAt: message.sentAt,
            },
          ];
        });
      })
      .subscribe((status: string) => {
        if (status === "SUBSCRIBED") {
          hasSubscribedRef.current = true;
          liveChatActivityIds.add(activityId);
          setConnectionStatus("Live");
          return;
        }

        if (status === "CHANNEL_ERROR") {
          if (!hasSubscribedRef.current) {
            setConnectionStatus("Connection issue");
          }
          return;
        }

        if (status === "TIMED_OUT") {
          if (!hasSubscribedRef.current) {
            setConnectionStatus("Reconnecting...");
          }
          return;
        }

        if (!hasSubscribedRef.current) {
          setConnectionStatus("Connecting...");
        }
      });

    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [activityId, user]);

  // Follow new messages only while the reader is at the bottom (or sent the message themselves).
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!last) return;

    if (stickToBottomRef.current || last.senderId === user?.id) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      setUnseenCount(0);
    } else {
      setUnseenCount((count) => count + 1);
    }
  }, [messages, user?.id]);

  function handleScroll() {
    const distanceFromBottom =
      document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    const nearBottom = distanceFromBottom < 140;
    stickToBottomRef.current = nearBottom;
    if (nearBottom) setUnseenCount(0);
  }

  useEffect(() => {
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  async function handleSendMessage(messageText: string): Promise<boolean> {
    if (!channelRef.current || !user) {
      setSendError("Chat connection is not ready yet. Your message is still in the box.");
      return false;
    }

    setSendError(null);

    const payload: BroadcastMessagePayload = {
      id: crypto.randomUUID(),
      senderId: user.id,
      senderName,
      text: messageText,
      sentAt: new Date().toISOString(),
    };

    const sendStatus = await channelRef.current.send({
      type: "broadcast",
      event: "message",
      payload,
    });

    if (sendStatus !== "ok") {
      setSendError("Message could not be sent. Please try again.");
      return false;
    }

    return true;
  }

  const tone = statusTone(connectionStatus);
  const showInput = !loadingError;

  return (
    <ProtectedPage>
      <div
        className="app-shell"
        style={{ minHeight: "100vh", background: PAGE_BG, display: "flex", flexDirection: "column" }}
      >
        <header
          style={{
            padding: "14px 16px",
            borderBottom: "1px solid var(--border)",
            background: "var(--nav-bg)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            position: "sticky",
            top: 0,
            zIndex: 10,
            display: "flex",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <Link
            href="/groups"
            aria-label="Back to groups"
            style={{
              width: "40px",
              height: "40px",
              flexShrink: 0,
              borderRadius: "999px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              color: "var(--text-primary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              textDecoration: "none",
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>

          <div
            aria-hidden="true"
            style={{
              width: "44px",
              height: "44px",
              flexShrink: 0,
              borderRadius: "16px",
              background: "var(--accent-soft)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "22px",
            }}
          >
            {activityEmoji}
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <h1
              style={{
                color: "var(--text-primary)",
                fontSize: "18px",
                lineHeight: 1.2,
                fontWeight: 800,
                fontFamily: "var(--font-heading)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {loadingMeta ? "Loading chat…" : activityTitle}
            </h1>
            <p
              style={{
                marginTop: "3px",
                color: "var(--text-muted)",
                fontSize: "12.5px",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              {loadingError ? (
                <span>Unavailable</span>
              ) : (
                <>
                  <span>
                    {participantCount} {participantCount === 1 ? "person" : "people"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }} role="status">
                    <span
                      aria-hidden="true"
                      style={{ width: "7px", height: "7px", borderRadius: "999px", background: tone.dot }}
                    />
                    {tone.label}
                  </span>
                </>
              )}
            </p>
          </div>
        </header>

        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            padding: "14px 16px 0",
            gap: "10px",
          }}
        >
          {loadingError ? (
            <div
              role="alert"
              style={{
                borderRadius: "24px",
                border: "1px solid var(--accent-line)",
                background: "var(--accent-soft)",
                color: "var(--accent-ink)",
                padding: "16px 18px",
                lineHeight: 1.5,
              }}
            >
              <p style={{ fontWeight: 700 }}>This chat isn&apos;t available</p>
              <p style={{ marginTop: "4px", fontSize: "13.5px" }}>{loadingError}</p>
              <Link
                href="/groups"
                style={{ display: "inline-block", marginTop: "12px", color: "var(--accent-ink)", fontWeight: 700, fontSize: "13px" }}
              >
                ← Back to groups
              </Link>
            </div>
          ) : loadingMeta ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", paddingTop: "8px" }}>
              {[62, 40, 52].map((w, i) => (
                <div
                  key={i}
                  className="skeleton"
                  style={{ height: "42px", width: `${w}%`, borderRadius: "20px", alignSelf: i === 1 ? "flex-end" : "flex-start" }}
                />
              ))}
            </div>
          ) : (
            <>
              <p
                style={{
                  alignSelf: "center",
                  textAlign: "center",
                  color: "var(--text-faint)",
                  fontSize: "11.5px",
                  lineHeight: 1.5,
                  maxWidth: "280px",
                  padding: "2px 0 6px",
                }}
              >
                Live chat · messages aren&apos;t saved, so they&apos;ll be gone after you leave or refresh.
              </p>

              {messages.length === 0 ? (
                <div
                  style={{
                    margin: "40px 0",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    textAlign: "center",
                    gap: "10px",
                  }}
                >
                  <div
                    style={{
                      width: "72px",
                      height: "72px",
                      borderRadius: "26px",
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "32px",
                      boxShadow: "var(--shadow-card)",
                    }}
                  >
                    {activityEmoji}
                  </div>
                  <p className="font-heading" style={{ color: "var(--text-primary)", fontSize: "20px", fontWeight: 700 }}>
                    You&apos;re in. Say hi!
                  </p>
                  <p style={{ color: "var(--text-muted)", fontSize: "14px", lineHeight: 1.5, maxWidth: "260px" }}>
                    Sort out where to meet and who&apos;s bringing what. Tap a quick reply below to break the ice.
                  </p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                  {messages.map((message, index) => {
                    const prev = messages[index - 1];
                    const next = messages[index + 1];
                    const sameAs = (other?: ChatMessageRecord) =>
                      !!other &&
                      other.senderId === message.senderId &&
                      Math.abs(new Date(message.sentAt).getTime() - new Date(other.sentAt).getTime()) < GROUP_WINDOW_MS;

                    return (
                      <ChatMessage
                        key={message.id}
                        isOwnMessage={message.senderId === user?.id}
                        senderName={message.senderName}
                        text={message.text}
                        timestampLabel={formatTimeLabel(message.sentAt)}
                        isFirstInGroup={!sameAs(prev)}
                        isLastInGroup={!sameAs(next)}
                      />
                    );
                  })}
                </div>
              )}
            </>
          )}
          <div ref={bottomRef} style={{ height: "1px" }} />
        </div>

        {showInput ? (
          <div
            style={{
              position: "sticky",
              bottom: "92px",
              zIndex: 5,
              padding: "8px 16px 0",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              marginBottom: "104px",
            }}
          >
            {unseenCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
                  setUnseenCount(0);
                }}
                style={{
                  alignSelf: "center",
                  background: "var(--ink)",
                  color: "var(--on-ink)",
                  border: "none",
                  borderRadius: "999px",
                  padding: "7px 14px",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: "var(--shadow-pop)",
                }}
              >
                ↓ {unseenCount} new {unseenCount === 1 ? "message" : "messages"}
              </button>
            ) : null}

            {sendError ? (
              <div
                role="alert"
                style={{
                  borderRadius: "16px",
                  background: "var(--danger-soft)",
                  color: "var(--danger)",
                  padding: "10px 14px",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                {sendError}
              </div>
            ) : null}

            <ChatInput
              disabled={loadingMeta || !user}
              onSend={handleSendMessage}
              quickReplies={messages.length === 0 && !loadingMeta ? QUICK_REPLIES : []}
            />
          </div>
        ) : null}
      </div>
    </ProtectedPage>
  );
}
