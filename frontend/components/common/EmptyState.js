"use client";

import { Inbox } from "lucide-react";

export default function EmptyState({ icon: Icon = Inbox, title, description, action = null }) {
  return (
    <div
      className="orbit-card"
      style={{
        padding: "44px 24px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        gap: 10,
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: "var(--radius-md)",
          backgroundColor: "var(--bg-elevated)",
          border: "1px solid var(--border-strong)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--text-muted)",
          marginBottom: 4,
        }}
      >
        <Icon size={20} />
      </div>
      <div style={{ fontSize: 15, fontWeight: 600, color: "var(--text-main)" }}>{title}</div>
      {description && (
        <div style={{ fontSize: 13, color: "var(--text-muted)", maxWidth: 420 }}>{description}</div>
      )}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}
