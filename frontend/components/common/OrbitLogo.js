"use client";

export default function OrbitLogo({ size = 28, showText = true, compact = false }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="ORBIT Logo"
      >
        <rect x="1.5" y="1.5" width="33" height="33" rx="8" fill="#151925" stroke="rgba(255,255,255,0.12)" />
        <ellipse
          cx="18"
          cy="18"
          rx="12"
          ry="5.5"
          transform="rotate(-28 18 18)"
          stroke="#8B5CF6"
          strokeWidth="2"
        />
        <ellipse
          cx="18"
          cy="18"
          rx="12"
          ry="5.5"
          transform="rotate(28 18 18)"
          stroke="#38BDF8"
          strokeWidth="1.5"
          strokeOpacity="0.8"
        />
        <circle cx="18" cy="18" r="3.2" fill="#F4F5FA" />
        <circle cx="27.2" cy="13.2" r="2" fill="#38BDF8" />
      </svg>
      {showText && !compact && (
        <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
          <span
            style={{
              fontWeight: 700,
              fontSize: 15,
              letterSpacing: "0.08em",
              color: "var(--text-main)",
            }}
          >
            ORBIT
          </span>
          <span style={{ fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.04em" }}>
            APPZEON
          </span>
        </div>
      )}
    </div>
  );
}
