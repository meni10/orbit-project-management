"use client";

import { Clock, CheckCircle2, Eye, PlayCircle, PauseCircle, Archive, Compass } from "lucide-react";

const STATUS_CONFIG = {
  PENDING: {
    label: "Pending",
    color: "var(--warning)",
    bg: "var(--warning-soft)",
    Icon: Clock,
  },
  IN_PROGRESS: {
    label: "In Progress",
    color: "var(--accent-secondary)",
    bg: "var(--accent-secondary-soft)",
    Icon: PlayCircle,
  },
  IN_REVIEW: {
    label: "In Review",
    color: "var(--accent-primary)",
    bg: "var(--accent-primary-soft)",
    Icon: Eye,
  },
  COMPLETED: {
    label: "Completed",
    color: "var(--success)",
    bg: "var(--success-soft)",
    Icon: CheckCircle2,
  },
  PLANNING: {
    label: "Planning",
    color: "var(--accent-secondary)",
    bg: "var(--accent-secondary-soft)",
    Icon: Compass,
  },
  ACTIVE: {
    label: "Active",
    color: "var(--success)",
    bg: "var(--success-soft)",
    Icon: PlayCircle,
  },
  ON_HOLD: {
    label: "On Hold",
    color: "var(--warning)",
    bg: "var(--warning-soft)",
    Icon: PauseCircle,
  },
  ARCHIVED: {
    label: "Archived",
    color: "var(--text-muted)",
    bg: "rgba(255,255,255,0.06)",
    Icon: Archive,
  },
};

export default function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || {
    label: status || "Unknown",
    color: "var(--text-muted)",
    bg: "rgba(255,255,255,0.06)",
    Icon: Clock,
  };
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
