"use client";

import Link from "next/link";
import { Activity, ArrowRight } from "lucide-react";

function formatRelativeTime(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ActivityTimeline({ activities = [], emptyText = "No activity recorded yet." }) {
  if (!activities.length) {
    return (
      <div style={{ padding: "20px 0", textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
        {emptyText}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {activities.map((item) => (
        <div
          key={item.id}
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 12,
            paddingBottom: 12,
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: "50%",
              backgroundColor: "var(--accent-primary-soft)",
              border: "1px solid rgba(139, 92, 246, 0.25)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--accent-primary)",
              flexShrink: 0,
              marginTop: 2,
            }}
          >
            <Activity size={13} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, color: "var(--text-main)" }}>
              <span style={{ fontWeight: 600 }}>{item.user?.name || "System"}</span>{" "}
              <span style={{ color: "var(--text-muted)" }}>{item.action.toLowerCase()}</span>
              {item.task_title && (
                <>
                  {" "}
                  on{" "}
                  <Link
                    href={`/tasks/${item.task_id}`}
                    style={{ color: "var(--accent-secondary)", fontWeight: 500 }}
                  >
                    {item.task_title}
                  </Link>
                </>
              )}
            </div>
            {(item.old_value || item.new_value) && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  marginTop: 5,
                  fontSize: 11.5,
                  color: "var(--text-muted)",
                  backgroundColor: "var(--bg-elevated)",
                  padding: "3px 8px",
                  borderRadius: 4,
                  border: "1px solid var(--border)",
                }}
              >
                {item.old_value && <span>{item.old_value}</span>}
                {item.old_value && item.new_value && <ArrowRight size={11} />}
                {item.new_value && <span style={{ color: "var(--text-main)" }}>{item.new_value}</span>}
              </div>
            )}
            <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginTop: 4 }}>
              {formatRelativeTime(item.created_at)}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
