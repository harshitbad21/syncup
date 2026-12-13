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
      }
    | {
        id: string;
        title: string | null;
        host_id: string;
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
        .select("activity_id, activities!left(id, title, host_id)")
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

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages]);

  async function handleSendMessage(messageText: string): Promise<void> {
    if (!channelRef.current || !user) {
      setSendError("Chat connection is not ready yet.");
      return;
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
    }
  }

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
        <header
          style={{
            padding: "22px 20px 18px",
            borderBottom: "1px solid var(--border)",
            background: "rgba(250,247,240,0.92)",
            backdropFilter: "blur(12px)",
            position: "sticky",
            top: 0,
            zIndex: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
            <div>
              <Link
                href="/groups"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  textDecoration: "none",
                  color: "var(--text-muted)",
                  fontSize: "12px",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                ← Groups
              </Link>
              <h1
                style={{
                  marginTop: "10px",
                  color: "var(--text-primary)",
                  fontSize: "24px",
                  lineHeight: 1.15,
                  fontWeight: 800,
                  fontFamily: "var(--font-heading)",
                }}
              >
                {loadingMeta ? "Loading chat..." : activityTitle}
              </h1>
              <p
                style={{
                  marginTop: "8px",
                  color: "var(--text-muted)",
                  fontSize: "13px",
                }}
              >
                {participantCount} participant{participantCount === 1 ? "" : "s"} · {connectionStatus}
              </p>
            </div>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "18px",
                background: "var(--accent-soft)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "22px",
                flexShrink: 0,
              }}
            >
              💬
            </div>
          </div>
        </header>

        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            padding: "18px 20px 104px",
            gap: "16px",
          }}
        >
          <div
            style={{
              borderRadius: "20px",
              background: "var(--sun-soft)",
              border: "1px solid var(--border)",
              color: "var(--warning)",
              padding: "12px 14px",
              fontSize: "13px",
              lineHeight: 1.5,
            }}
          >
            Live-only chat for the MVP. Messages disappear when everyone leaves or refreshes.
          </div>

          {loadingError ? (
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
              Could not load this group: {loadingError}
            </div>
          ) : (
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "14px",
                overflowY: "auto",
                paddingRight: "2px",
              }}
            >
              {messages.length === 0 ? (
                <div
                  style={{
                    margin: "auto 0",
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
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "30px",
                      boxShadow: "0 12px 30px rgba(134, 92, 75, 0.08)",
                    }}
                  >
                    👋
                  </div>
                  <div>
                    <p style={{ color: "var(--text-primary)", fontSize: "18px", fontWeight: 700 }}>
                      Group is live
                    </p>
                    <p style={{ marginTop: "6px", fontSize: "14px", lineHeight: 1.6 }}>
                      Say hi to get the conversation going.
                    </p>
                  </div>
                </div>
              ) : (
                messages.map((message) => (
                  <ChatMessage
                    key={message.id}
                    isOwnMessage={message.senderId === user?.id}
                    senderName={message.senderName}
                    text={message.text}
                    timestampLabel={formatTimeLabel(message.sentAt)}
                  />
                ))
              )}
              <div ref={bottomRef} />
            </div>
          )}

          {sendError ? (
            <div
              style={{
                borderRadius: "18px",
                background: "var(--accent-soft)",
                border: "1px solid var(--accent-line)",
                color: "var(--accent-ink)",
                padding: "12px 14px",
                fontSize: "13px",
              }}
            >
              {sendError}
            </div>
          ) : null}

          <div
            style={{
              position: "sticky",
              bottom: "88px",
            }}
          >
            <ChatInput
              disabled={!!loadingError || loadingMeta || !user}
              onSend={handleSendMessage}
            />
          </div>
        </div>

      </div>
    </ProtectedPage>
  );
}
