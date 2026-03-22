"use client";

import BottomNav from "../components/BottomNav";
import ProtectedPage from "../components/ProtectedPage";

export default function PlansPage() {
  return (
    <ProtectedPage>
      <div className="app-shell" style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "12px",
            padding: "32px",
            textAlign: "center",
          }}
        >
          <span style={{ fontSize: "48px" }}>📋</span>
          <h1
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: "24px",
              fontWeight: 700,
              color: "var(--text-primary)",
            }}
          >
            My Plans
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: "13px", lineHeight: 1.6 }}>
            Your joined and hosted plans will appear here.
            <br />
            <span
              style={{
                display: "inline-block",
                marginTop: "6px",
                padding: "4px 12px",
                borderRadius: "999px",
                background: "var(--surface)",
                border: "1px solid var(--border)",
                fontSize: "11px",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: "var(--text-muted)",
              }}
            >
              Coming Soon
            </span>
          </p>
        </div>
        <BottomNav />
      </div>
    </ProtectedPage>
  );
}
