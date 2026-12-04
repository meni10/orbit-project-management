"use client";

export default function FilterPanel({ children, onReset, hasActiveFilters = false }) {
  return (
    <div
      className="orbit-card"
      style={{
        padding: "12px 14px",
        marginBottom: 16,
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 10,
      }}
    >
      {children}
      {hasActiveFilters && onReset && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
          Reset filters
        </button>
      )}
    </div>
  );
}
