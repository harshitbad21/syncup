import BottomNav from "../components/BottomNav";

export default function ProfilePage() {
  return (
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
        {/* Avatar placeholder */}
        <div
          style={{
            width: "72px",
            height: "72px",
            borderRadius: "50%",
            background: "var(--surface)",
            border: "2px solid var(--border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "32px",
          }}
        >
          👤
        </div>
        <h1
          style={{
            fontFamily: "var(--font-heading)",
            fontSize: "24px",
            fontWeight: 700,
            color: "var(--text-primary)",
          }}
        >
          Profile
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: "13px", lineHeight: 1.6 }}>
          Your profile, history, and settings will live here.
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
  );
}
