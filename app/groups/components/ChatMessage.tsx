"use client";

type ChatMessageProps = {
  isOwnMessage: boolean;
  senderName: string;
  text: string;
  timestampLabel: string;
};

export default function ChatMessage({
  isOwnMessage,
  senderName,
  text,
  timestampLabel,
}: ChatMessageProps) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: isOwnMessage ? "flex-end" : "flex-start",
      }}
    >
      <div
        style={{
          maxWidth: "82%",
          display: "flex",
          flexDirection: "column",
          gap: "6px",
          alignItems: isOwnMessage ? "flex-end" : "flex-start",
        }}
      >
        <span
          style={{
            color: "#8A7769",
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
          }}
        >
          {isOwnMessage ? "You" : senderName}
        </span>
        <div
          style={{
            borderRadius: isOwnMessage ? "22px 22px 8px 22px" : "22px 22px 22px 8px",
            background: isOwnMessage ? "#E77FA2" : "#FFFDFC",
            color: isOwnMessage ? "#FFF7FB" : "#2F241F",
            border: isOwnMessage ? "none" : "1px solid #E6D7CC",
            padding: "12px 14px",
            boxShadow: "0 10px 24px rgba(134, 92, 75, 0.08)",
            lineHeight: 1.5,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {text}
        </div>
        <span
          style={{
            color: "#9A867B",
            fontSize: "11px",
          }}
        >
          {timestampLabel}
        </span>
      </div>
    </div>
  );
}
