"use client";

import { useState, type FormEvent } from "react";

type ChatInputProps = {
  disabled?: boolean;
  onSend: (message: string) => Promise<void>;
};

export default function ChatInput({ disabled = false, onSend }: ChatInputProps) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage || disabled || sending) {
      return;
    }

    setSending(true);

    try {
      await onSend(trimmedMessage);
      setMessage("");
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        display: "flex",
        gap: "10px",
        alignItems: "flex-end",
      }}
    >
      <textarea
        rows={1}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        placeholder="Write a message..."
        disabled={disabled || sending}
        style={{
          flex: 1,
          minHeight: "54px",
          maxHeight: "132px",
          resize: "none",
          borderRadius: "999px",
          border: "1px solid var(--border)",
          background: "var(--surface)",
          color: "var(--text-primary)",
          padding: "16px 18px",
          outline: "none",
          fontSize: "15px",
          fontFamily: "var(--font-body)",
          boxShadow: "0 10px 24px rgba(134, 92, 75, 0.08)",
        }}
      />
      <button
        type="submit"
        disabled={disabled || sending || !message.trim()}
        style={{
          minWidth: "96px",
          minHeight: "54px",
          borderRadius: "999px",
          border: "none",
          background: disabled || sending || !message.trim() ? "var(--accent-disabled)" : "var(--accent)",
          color: "var(--on-accent)",
          padding: "0 20px",
          fontSize: "14px",
          fontWeight: 700,
          fontFamily: "var(--font-heading)",
          cursor: disabled || sending || !message.trim() ? "not-allowed" : "pointer",
          boxShadow:
            disabled || sending || !message.trim()
              ? "none"
              : "0 14px 24px rgba(231, 127, 162, 0.28)",
        }}
      >
        {sending ? "Sending..." : "Send"}
      </button>
    </form>
  );
}
