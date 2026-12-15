"use client";

type ChatMessageProps = {
  isOwnMessage: boolean;
  senderName: string;
  text: string;
  timestampLabel: string;
  /** First message of a run from the same sender: shows name + avatar. */
  isFirstInGroup?: boolean;
  /** Last message of a run: shows time and the bubble tail. */
  isLastInGroup?: boolean;
};

const AVATAR_TONES = [
  { bg: "var(--accent-soft)", fg: "var(--accent-ink)" },
  { bg: "var(--sage-soft)", fg: "var(--sage)" },
  { bg: "var(--sun-soft)", fg: "var(--warning)" },
  { bg: "var(--surface-2)", fg: "var(--text-muted)" },
];

function toneFor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

export default function ChatMessage({
  isOwnMessage,
  senderName,
  text,
  timestampLabel,
  isFirstInGroup = true,
  isLastInGroup = true,
}: ChatMessageProps) {
  const tone = toneFor(senderName);
  const big = "20px";
  const small = "6px";

  const radius = isOwnMessage
    ? `${big} ${isFirstInGroup ? big : small} ${isLastInGroup ? small : small} ${big}`
    : `${isFirstInGroup ? big : small} ${big} ${big} ${isLastInGroup ? small : small}`;

  return (
    <div
      style={{
        display: "flex",
        justifyContent: isOwnMessage ? "flex-end" : "flex-start",
        alignItems: "flex-end",
        gap: "8px",
        marginTop: isFirstInGroup ? "10px" : 0,
      }}
    >
      {!isOwnMessage ? (
        <div
          aria-hidden="true"
          style={{
            width: "28px",
            height: "28px",
            flexShrink: 0,
            borderRadius: "999px",
            background: isLastInGroup ? tone.bg : "transparent",
            color: tone.fg,
            fontSize: "11px",
            fontWeight: 800,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {isLastInGroup ? initialsFor(senderName) : null}
        </div>
      ) : null}

      <div
        style={{
          maxWidth: "78%",
          display: "flex",
          flexDirection: "column",
          gap: "3px",
          alignItems: isOwnMessage ? "flex-end" : "flex-start",
        }}
      >
        {!isOwnMessage && isFirstInGroup ? (
          <span
            style={{
              color: "var(--text-muted)",
              fontSize: "11.5px",
              fontWeight: 700,
              marginLeft: "4px",
            }}
          >
            {senderName}
          </span>
        ) : null}
        <div
          style={{
            borderRadius: radius,
            background: isOwnMessage ? "var(--ink)" : "var(--surface)",
            color: isOwnMessage ? "var(--on-ink)" : "var(--text-primary)",
            border: isOwnMessage ? "1px solid transparent" : "1px solid var(--border)",
            padding: "10px 14px",
            boxShadow: "var(--shadow-sm)",
            fontSize: "15px",
            lineHeight: 1.45,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {text}
        </div>
        {isLastInGroup ? (
          <span
            style={{
              color: "var(--text-faint)",
              fontSize: "10.5px",
              margin: isOwnMessage ? "0 4px 0 0" : "0 0 0 4px",
            }}
          >
            {timestampLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
