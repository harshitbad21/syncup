/**
 * Shared loading shell. Mirrors the real layout (header, a hero block, cards)
 * so navigation feels instant instead of flashing a blank screen.
 */
export default function PageSkeleton({ label = "Loading" }: { label?: string }) {
  return (
    <div
      className="app-shell"
      role="status"
      aria-label={label}
      style={{ padding: "28px 20px 110px", display: "flex", flexDirection: "column", gap: "18px" }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <div className="skeleton" style={{ height: "12px", width: "84px" }} />
        <div className="skeleton" style={{ height: "34px", width: "72%" }} />
        <div className="skeleton" style={{ height: "14px", width: "56%" }} />
      </div>

      <div className="skeleton" style={{ height: "148px", borderRadius: "22px" }} />

      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton" style={{ height: "88px", borderRadius: "22px" }} />
        ))}
      </div>
    </div>
  );
}
