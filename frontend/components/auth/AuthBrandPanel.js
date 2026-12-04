"use client";

import OrbitLogo from "@/components/common/OrbitLogo";

export default function AuthBrandPanel() {
  return (
    <div className="auth-brand-panel">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", zIndex: 2 }}>
        <OrbitLogo size={32} />
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: "0.06em",
            padding: "4px 10px",
            borderRadius: 999,
            backgroundColor: "var(--accent-primary-soft)",
            color: "var(--accent-primary)",
            border: "1px solid rgba(139, 92, 246, 0.25)",
          }}
        >
          APPZEON PLATFORM
        </span>
      </div>

      {/* Subtle Abstract Orbital Illustration */}
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          margin: "28px 0",
          zIndex: 2,
        }}
      >
        <svg
          width="320"
          height="240"
          viewBox="0 0 320 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <circle cx="160" cy="120" r="96" stroke="rgba(255,255,255,0.06)" strokeDasharray="4 6" />
          <circle cx="160" cy="120" r="64" stroke="rgba(139,92,246,0.22)" />
          <ellipse
            cx="160"
            cy="120"
            rx="118"
            ry="44"
            transform="rotate(-22 160 120)"
            stroke="#8B5CF6"
            strokeOpacity="0.65"
            strokeWidth="1.5"
          />
          <ellipse
            cx="160"
            cy="120"
            rx="108"
            ry="38"
            transform="rotate(24 160 120)"
            stroke="#38BDF8"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          <circle cx="160" cy="120" r="16" fill="#151925" stroke="#8B5CF6" strokeWidth="2" />
          <circle cx="160" cy="120" r="5" fill="#F4F5FA" />
          <circle cx="258" cy="80" r="5" fill="#38BDF8" />
          <circle cx="72" cy="160" r="4" fill="#34D399" />
          <circle cx="210" cy="166" r="4" fill="#FBBF24" />
        </svg>

        <div style={{ maxWidth: 420, textAlign: "center", marginTop: 12 }}>
          <h1
            style={{
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: "-0.025em",
              color: "var(--text-main)",
              lineHeight: 1.25,
            }}
          >
            ORBIT — Intelligent Team Workspace
          </h1>
          <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginTop: 10, lineHeight: 1.6 }}>
            A unified operational workspace for planning projects, orchestrating engineering tasks,
            and tracking team delivery velocity in real time.
          </p>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 12,
          zIndex: 2,
        }}
      >
        {[
          { title: "Role-Scoped", desc: "Admin, PM & Dev isolation" },
          { title: "PostgreSQL", desc: "Real-time SQL analytics" },
          { title: "Audit Trail", desc: "Full task activity history" },
        ].map((item) => (
          <div
            key={item.title}
            style={{
              padding: "12px 14px",
              borderRadius: "var(--radius-md)",
              backgroundColor: "rgba(21, 25, 37, 0.72)",
              border: "1px solid var(--border)",
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-main)" }}>
              {item.title}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>{item.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
