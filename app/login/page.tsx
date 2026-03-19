"use client";

import { useState } from "react";

export default function LoginPage() {
  const [phone, setPhone]     = useState("");
  const [sent, setSent]       = useState(false);
  const [loading, setLoading] = useState(false);

  function handleSend() {
    if (phone.length < 10) return;
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSent(true);
    }, 1200);
  }

  return (
    <div
      className="app-shell"
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "32px 24px",
      }}
    >
      {/* Logo / wordmark */}
      <div style={{ textAlign: "center", marginBottom: "40px" }}>
        <div style={{ fontSize: "40px", marginBottom: "10px" }}>🌐</div>
        <h1
          style={{
            fontFamily: "var(--font-heading)",
            fontSize: "30px",
            fontWeight: 800,
            color: "var(--text-primary)",
            letterSpacing: "-0.02em",
          }}
        >
          SyncUp
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: "13px", marginTop: "6px" }}>
          Spontaneous. Hyper-local. Real.
        </p>
      </div>

      {/* Card */}
      <div
        style={{
          width: "100%",
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "20px",
          padding: "28px 20px",
          display: "flex",
          flexDirection: "column",
          gap: "20px",
        }}
      >
        <div>
          <p className="label-upper" style={{ marginBottom: "10px" }}>
            Phone Number
          </p>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              background: "var(--input-bg)",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              overflow: "hidden",
            }}
          >
            {/* Country prefix */}
            <span
              style={{
                padding: "14px 14px",
                borderRight: "1px solid var(--border)",
                color: "var(--text-muted)",
                fontSize: "14px",
                whiteSpace: "nowrap",
              }}
            >
              🇮🇳 +91
            </span>
            <input
              id="phone-input"
              type="tel"
              maxLength={10}
              placeholder="98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/, ""))}
              style={{
                flex: 1,
                background: "transparent",
                border: "none",
                outline: "none",
                padding: "14px 14px",
                color: "var(--text-primary)",
                fontSize: "16px",
                fontFamily: "var(--font-body)",
                letterSpacing: "0.05em",
              }}
            />
          </div>
        </div>

        {!sent ? (
          <button
            id="send-otp-btn"
            onClick={handleSend}
            disabled={loading || phone.length < 10}
            style={{
              width: "100%",
              padding: "15px",
              background: phone.length >= 10 ? "var(--accent)" : "var(--surface)",
              color: phone.length >= 10 ? "#fff" : "var(--text-muted)",
              border: "1px solid",
              borderColor: phone.length >= 10 ? "var(--accent)" : "var(--border)",
              borderRadius: "12px",
              fontSize: "15px",
              fontWeight: 700,
              fontFamily: "var(--font-heading)",
              cursor: phone.length >= 10 ? "pointer" : "not-allowed",
              letterSpacing: "0.03em",
              opacity: loading ? 0.7 : 1,
              transition: "all 0.2s ease",
            }}
          >
            {loading ? "Sending…" : "Send OTP"}
          </button>
        ) : (
          <div
            style={{
              textAlign: "center",
              padding: "12px",
              background: "rgba(37,99,235,0.1)",
              border: "1px solid var(--accent)",
              borderRadius: "12px",
              color: "var(--accent)",
              fontSize: "13px",
              fontWeight: 500,
            }}
          >
            ✅ OTP sent to +91 {phone}
          </div>
        )}

        <p
          style={{
            textAlign: "center",
            color: "var(--text-muted)",
            fontSize: "11px",
            lineHeight: 1.5,
          }}
        >
          By continuing you agree to our Terms of Service &amp; Privacy Policy.
        </p>
      </div>
    </div>
  );
}
