"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

type ChatInputProps = {
  disabled?: boolean;
  /** Resolve true when the message went out; the draft is only cleared then. */
  onSend: (message: string) => Promise<boolean>;
  quickReplies?: string[];
};

const MAX_LENGTH = 1000;

export default function ChatInput({ disabled = false, onSend, quickReplies = [] }: ChatInputProps) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Grow with content up to ~5 lines.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 124)}px`;
  }, [message]);

  const canSend = !disabled && !sending && message.trim().length > 0;

  async function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || disabled || sending) return;

    setSending(true);
    try {
      const ok = await onSend(trimmed);
      if (ok) setMessage("");
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(message);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter adds a line break.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit(message);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {quickReplies.length > 0 && !message ? (
        <div className="hide-scrollbar" style={{ display: "flex", gap: "8px", overflowX: "auto" }}>
          {quickReplies.map((reply) => (
            <button
              key={reply}
              type="button"
              disabled={disabled || sending}
              onClick={() => void submit(reply)}
              style={{
                flexShrink: 0,
                background: "var(--surface)",
                color: "var(--text-primary)",
                border: "1px solid var(--border)",
                borderRadius: "999px",
                padding: "8px 14px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "var(--shadow-sm)",
              }}
            >
              {reply}
            </button>
          ))}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        style={{
          display: "flex",
          gap: "8px",
          alignItems: "flex-end",
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "28px",
          padding: "6px 6px 6px 18px",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={message}
          maxLength={MAX_LENGTH}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message the group…"
          aria-label="Message"
          disabled={disabled}
          style={{
            flex: 1,
            minHeight: "40px",
            maxHeight: "124px",
            resize: "none",
            border: "none",
            background: "transparent",
            color: "var(--text-primary)",
            padding: "10px 0",
            outline: "none",
            fontSize: "15px",
            lineHeight: 1.4,
            fontFamily: "var(--font-body)",
          }}
        />
        <button
          type="submit"
          aria-label="Send message"
          disabled={!canSend}
          style={{
            width: "42px",
            height: "42px",
            flexShrink: 0,
            borderRadius: "999px",
            border: "none",
            background: canSend ? "var(--accent)" : "var(--accent-disabled)",
            color: "var(--on-accent)",
            cursor: canSend ? "pointer" : "not-allowed",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "background-color 0.15s ease, transform 0.15s ease",
          }}
        >
          {sending ? (
            <span
              aria-hidden="true"
              style={{
                width: "16px",
                height: "16px",
                borderRadius: "999px",
                border: "2px solid currentColor",
                borderTopColor: "transparent",
                animation: "spin 0.7s linear infinite",
              }}
            />
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 19V5M12 5l-6 6M12 5l6 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </form>
    </div>
  );
}
