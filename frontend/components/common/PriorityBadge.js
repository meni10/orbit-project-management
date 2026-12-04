"use client";

import { AlertTriangle, ArrowDown, ArrowRight, ArrowUp } from "lucide-react";

const PRIORITY_CONFIG = {
  LOW: {
    label: "Low",
    color: "var(--text-muted)",
    bg: "rgba(146, 153, 172, 0.14)",
    Icon: ArrowDown,
  },
  MEDIUM: {
    label: "Medium",
    color: "var(--accent-secondary)",
    bg: "var(--accent-secondary-soft)",
    Icon: ArrowRight,
  },
  HIGH: {
    label: "High",
    color: "var(--warning)",
    bg: "var(--warning-soft)",
    Icon: ArrowUp,
  },
  CRITICAL: {
    label: "Critical",
    color: "var(--danger)",
    bg: "var(--danger-soft)",
    Icon: AlertTriangle,
  },
};

export default function PriorityBadge({ priority }) {
  const cfg = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.MEDIUM;
  const Icon = cfg.Icon;

  return (
    <span
      className="badge"
      style={{
        color: cfg.color,
        backgroundColor: cfg.bg,
        border: `1px solid ${cfg.color}33`,
      }}
    >
      <Icon size={12} />
      {cfg.label}
    </span>
  );
}
