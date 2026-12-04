"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const STATUS_COLORS = {
  PENDING: "#FBBF24",
  IN_PROGRESS: "#38BDF8",
  IN_REVIEW: "#8B5CF6",
  COMPLETED: "#34D399",
};

const PRIORITY_COLORS = {
  LOW: "#9299AC",
  MEDIUM: "#38BDF8",
  HIGH: "#FBBF24",
  CRITICAL: "#FB7185",
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div
      style={{
        backgroundColor: "var(--bg-elevated)",
        border: "1px solid var(--border-strong)",
        borderRadius: 8,
        padding: "8px 12px",
        boxShadow: "var(--shadow-md)",
        fontSize: 12,
      }}
    >
      {label && <div style={{ fontWeight: 600, marginBottom: 4, color: "var(--text-main)" }}>{label}</div>}
      {payload.map((entry, i) => (
        <div key={i} style={{ color: entry.color || "var(--text-main)", display: "flex", gap: 8 }}>
          <span>{entry.name}:</span>
          <span style={{ fontWeight: 600 }}>{entry.value}</span>
        </div>
      ))}
    </div>
  );
};

export function TaskStatusChart({ data = [] }) {
  const total = data.reduce((acc, item) => acc + item.count, 0);

  return (
    <div className="orbit-card" style={{ padding: 20 }}>
      <div style={{ marginBottom: 14 }}>
        <h3 className="section-title">Task Status Distribution</h3>
        <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
          Live breakdown across workflow stages
        </p>
      </div>
      {total === 0 ? (
        <div style={{ height: 240, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: 13 }}>
          No tasks available to chart yet.
        </div>
      ) : (
        <div style={{ width: "100%", height: 240 }}>
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={data}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={86}
                paddingAngle={3}
              >
                {data.map((entry) => (
                  <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || "#8B5CF6"} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12, color: "#9299AC" }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function ProjectProgressChart({ data = [] }) {
  const chartData = data.slice(0, 7).map((item) => ({
    name: item.project_name.length > 16 ? `${item.project_name.slice(0, 15)}…` : item.project_name,
    Completed: item.completed_tasks,
    Remaining: Math.max(0, item.total_tasks - item.completed_tasks),
    "Completion %": item.completion_percentage,
  }));

  return (
    <div className="orbit-card" style={{ padding: 20 }}>
      <div style={{ marginBottom: 14 }}>
        <h3 className="section-title">Project Progress Comparison</h3>
        <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
          Completed vs. remaining tasks per project
        </p>
      </div>
      {chartData.length === 0 ? (
        <div style={{ height: 240, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: 13 }}>
          No project data available to chart yet.
        </div>
      ) : (
        <div style={{ width: "100%", height: 240 }}>
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="name" tick={{ fill: "#9299AC", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: "#9299AC", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Completed" stackId="a" fill="#34D399" radius={[0, 0, 4, 4]} />
              <Bar dataKey="Remaining" stackId="a" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function PriorityDistributionChart({ data = [] }) {
  const total = data.reduce((acc, item) => acc + item.count, 0);

  return (
    <div className="orbit-card" style={{ padding: 20 }}>
      <div style={{ marginBottom: 14 }}>
        <h3 className="section-title">Task Priority Distribution</h3>
        <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
          Task urgency across assigned workload
        </p>
      </div>
      {total === 0 ? (
        <div style={{ height: 240, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: 13 }}>
          No priority data available yet.
        </div>
      ) : (
        <div style={{ width: "100%", height: 240 }}>
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="label" tick={{ fill: "#9299AC", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: "#9299AC", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]}>
                {data.map((entry) => (
                  <Cell key={entry.priority} fill={PRIORITY_COLORS[entry.priority] || "#38BDF8"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
