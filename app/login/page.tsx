"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchProfileByUserId, isProfileComplete } from "../lib/profile";
import { createClient } from "../lib/supabase";

export default function LoginPage() {
  const router   = useRouter();
  const supabase = createClient();
  const otpRef   = useRef<HTMLInputElement>(null);

  const [email,     setEmail]     = useState("");
  const [otp,       setOtp]       = useState("");
  const [codeSent,  setCodeSent]  = useState(false);
  const [sending,   setSending]   = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error,     setError]     = useState<string | null>(null);

  /* ── Step 1: send OTP ──────────────────────────────────── */
  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || sending) return;
    setSending(true);
    setError(null);

    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
      },
    });

    setSending(false);
    if (err) {
      setError(err.message);
    } else {
      setCodeSent(true);
      // Auto-focus the OTP input after a brief moment for the animation to settle
      setTimeout(() => otpRef.current?.focus(), 120);
    }
  }

  /* ── Step 2: verify OTP ────────────────────────────────── */
  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (otp.length !== 6 || verifying) return;
    setVerifying(true);
    setError(null);

    // verifyOtp with type: 'email' is correct for Supabase email OTP
    const { data, error: err } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: otp.trim(),
      type: "email",
    });

    setVerifying(false);
    if (err) {
      setError(err.message);
      setOtp(""); // clear so user can retry
      setTimeout(() => otpRef.current?.focus(), 60);
    } else {
      // Ensure the returned session is persisted (cookie storage) immediately.
      // This prevents the user from appearing logged-in only in-memory.
      const session = data?.session;
      if (session) {
        const { error: setSessionError } = await supabase.auth.setSession(session);
        if (setSessionError) {
          console.error("[SyncUp] setSession failed after verifyOtp", setSessionError);
          setError(setSessionError.message);
          setOtp("");
          setTimeout(() => otpRef.current?.focus(), 60);
          return;
        }
      }

      const verifiedUserId = data?.user?.id ?? session?.user?.id ?? null;

      if (!verifiedUserId) {
        router.replace("/onboarding/profile");
        return;
      }

      try {
        const profile = await fetchProfileByUserId(supabase, verifiedUserId);
        router.replace(isProfileComplete(profile) ? "/" : "/onboarding/profile");
      } catch (profileError) {
        console.error("[SyncUp] profile check failed after verifyOtp", profileError);
        router.replace("/onboarding/profile");
      }
    }
  }

  /* ── Resend helper ─────────────────────────────────────── */
  function handleResend() {
    setCodeSent(false);
    setOtp("");
    setError(null);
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
      {/* ── Logo ──────────────────────────────────────────── */}
      <div style={{ textAlign: "center", marginBottom: "36px" }}>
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

      {/* ── Card ──────────────────────────────────────────── */}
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
          transition: "all 0.2s ease",
        }}
      >
        {/* ── Email section (always visible) ───────────────── */}
        <form onSubmit={codeSent ? handleVerifyOtp : handleSendOtp}>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>

            {/* Email field */}
            <div>
              <p className="label-upper" style={{ marginBottom: "10px" }}>
                Email Address
              </p>
              <input
                id="email-input"
                type="email"
                required
                autoFocus={!codeSent}
                placeholder="you@example.com"
                value={email}
                disabled={codeSent}
                onChange={(e) => setEmail(e.target.value)}
                style={{
                  width: "100%",
                  background: codeSent ? "var(--bg)" : "var(--input-bg)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  padding: "14px 16px",
                  color: codeSent ? "var(--text-muted)" : "var(--text-primary)",
                  fontSize: "15px",
                  fontFamily: "var(--font-body)",
                  outline: "none",
                  cursor: codeSent ? "default" : "text",
                  transition: "all 0.2s ease",
                }}
                onFocus={(e) => {
                  if (!codeSent) e.target.style.borderColor = "var(--accent)";
                }}
                onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
              />
            </div>

            {/* Send OTP button — transforms to confirmation when sent */}
            {!codeSent ? (
              <button
                type="submit"
                disabled={sending || !email.trim()}
                style={primaryBtnStyle(sending || !email.trim())}
              >
                {sending ? <><Spinner /> Sending…</> : "Send OTP →"}
              </button>
            ) : (
              /* ── Sent confirmation badge ─────────────────── */
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  background: "rgba(37,99,235,0.08)",
                  border: "1px solid var(--accent)",
                  borderRadius: "12px",
                  padding: "12px 16px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ fontSize: "18px" }}>📬</span>
                  <div>
                    <p style={{ color: "var(--accent)", fontSize: "13px", fontWeight: 600, lineHeight: 1.2 }}>
                      Code sent! Check your email
                    </p>
                    <p style={{ color: "var(--text-muted)", fontSize: "11px", marginTop: "2px" }}>
                      Didn&apos;t get it?{" "}
                      <button
                        type="button"
                        onClick={handleResend}
                        style={{
                          background: "none",
                          border: "none",
                          color: "var(--accent)",
                          fontSize: "11px",
                          cursor: "pointer",
                          fontFamily: "var(--font-body)",
                          padding: 0,
                          textDecoration: "underline",
                        }}
                      >
                        Resend
                      </button>
                    </p>
                  </div>
                </div>
                <span style={{ fontSize: "20px" }}>✅</span>
              </div>
            )}

            {/* ── OTP input — slides in after code is sent ─── */}
            {codeSent && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                  animation: "slideIn 0.25s ease",
                }}
              >
                <style>{`
                  @keyframes slideIn {
                    from { opacity: 0; transform: translateY(-8px); }
                    to   { opacity: 1; transform: translateY(0); }
                  }
                  @keyframes spin {
                    to { transform: rotate(360deg); }
                  }
                `}</style>

                <div>
                  <p className="label-upper" style={{ marginBottom: "10px" }}>
                    6-Digit Code
                  </p>
                  <input
                    ref={otpRef}
                    id="otp-input"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    placeholder="• • • • • •"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    style={{
                      width: "100%",
                      background: "var(--input-bg)",
                      border: "1.5px solid var(--border)",
                      borderRadius: "14px",
                      padding: "18px 16px",
                      color: "var(--text-primary)",
                      fontSize: "32px",
                      fontWeight: 700,
                      fontFamily: "var(--font-body)",
                      letterSpacing: "0.4em",
                      textAlign: "center",
                      outline: "none",
                      transition: "border-color 0.15s ease, box-shadow 0.15s ease",
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = "var(--accent)";
                      e.target.style.boxShadow   = "0 0 0 3px rgba(37,99,235,0.15)";
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = "var(--border)";
                      e.target.style.boxShadow   = "none";
                    }}
                  />
                </div>

                {error && <ErrorBanner message={error} />}

                <button
                  type="submit"
                  disabled={verifying || otp.length !== 6}
                  style={primaryBtnStyle(verifying || otp.length !== 6)}
                >
                  {verifying ? <><Spinner /> Verifying…</> : "Verify & Sign In ✓"}
                </button>
              </div>
            )}

            {/* Error shown at top level if code not yet sent */}
            {!codeSent && error && <ErrorBanner message={error} />}

            {!codeSent && (
              <p
                style={{
                  textAlign: "center",
                  color: "var(--text-muted)",
                  fontSize: "11px",
                  lineHeight: 1.6,
                }}
              >
                We&apos;ll email you a 6-digit code. No password needed.
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Helper components ────────────────────────────────────────── */
function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      style={{
        background: "rgba(220,38,38,0.08)",
        border: "1px solid #dc2626",
        borderRadius: "10px",
        padding: "10px 14px",
        color: "#fca5a5",
        fontSize: "12px",
        display: "flex",
        gap: "8px",
        alignItems: "flex-start",
      }}
    >
      <span>⚠️</span>
      <span>{message}</span>
    </div>
  );
}

function Spinner() {
  return (
    <span
      style={{
        display: "inline-block",
        width: "15px",
        height: "15px",
        border: "2px solid rgba(255,255,255,0.35)",
        borderTopColor: "#fff",
        borderRadius: "50%",
        animation: "spin 0.7s linear infinite",
        flexShrink: 0,
      }}
    />
  );
}

function primaryBtnStyle(disabled: boolean): React.CSSProperties {
  return {
    width: "100%",
    padding: "15px",
    background: disabled ? "var(--surface)" : "var(--accent)",
    color: disabled ? "var(--text-muted)" : "#fff",
    border: "1px solid",
    borderColor: disabled ? "var(--border)" : "var(--accent)",
    borderRadius: "12px",
    fontSize: "15px",
    fontWeight: 700,
    fontFamily: "var(--font-heading)",
    cursor: disabled ? "not-allowed" : "pointer",
    letterSpacing: "0.02em",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    transition: "all 0.2s ease",
  };
}
