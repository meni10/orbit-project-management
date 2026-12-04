"use client";

export function LoadingSkeleton({ rows = 5, variant = "table" }) {
  if (variant === "cards") {
    return (
      <div className="kpi-grid">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="orbit-card" style={{ padding: 18 }}>
            <div className="skeleton" style={{ height: 12, width: "55%", marginBottom: 14 }} />
            <div className="skeleton" style={{ height: 28, width: "40%", marginBottom: 10 }} />
            <div className="skeleton" style={{ height: 10, width: "70%" }} />
          </div>
        ))}
      </div>
    );
  }

  if (variant === "dashboard") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="kpi-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="orbit-card" style={{ padding: 18 }}>
              <div className="skeleton" style={{ height: 12, width: "50%", marginBottom: 14 }} />
              <div className="skeleton" style={{ height: 28, width: "35%" }} />
            </div>
          ))}
        </div>
        <div className="charts-grid">
          <div className="orbit-card" style={{ padding: 20, height: 280 }}>
            <div className="skeleton" style={{ height: 16, width: "40%", marginBottom: 20 }} />
            <div className="skeleton" style={{ height: 200, width: "100%" }} />
          </div>
          <div className="orbit-card" style={{ padding: 20, height: 280 }}>
            <div className="skeleton" style={{ height: 16, width: "40%", marginBottom: 20 }} />
            <div className="skeleton" style={{ height: 200, width: "100%" }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="orbit-card" style={{ padding: 16 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <div className="skeleton" style={{ height: 16, flex: 2 }} />
            <div className="skeleton" style={{ height: 16, flex: 1 }} />
            <div className="skeleton" style={{ height: 16, flex: 1 }} />
            <div className="skeleton" style={{ height: 22, width: 84 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default LoadingSkeleton;
