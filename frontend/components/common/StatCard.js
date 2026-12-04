"use client";

export default function StatCard({ label, value, hint, icon: Icon, accent = "var(--accent-primary)" }) {
  return (
    <div
      className="orbit-card orbit-card-interactive"
      style={{
        padding: "16px 18px",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span style={{ fontSize: 12.5, fontWeight: 500, color: "var(--text-muted)" }}>{label}</span>
        {Icon && (
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: "var(--radius-sm)",
              backgroundColor: "var(--bg-elevated)",
              border: "1px solid var(--border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: accent,
            }}
          >
            <Icon size={15} />
          </div>
        )}
      </div>
      <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em", color: "var(--text-main)" }}>
        {value}
      </div>
      {hint && <div style={{ fontSize: 12, color: "var(--text-dim)" }}>{hint}</div>}
    </div>
  );
}
