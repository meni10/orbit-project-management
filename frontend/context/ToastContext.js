"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => removeToast(id), 4000);
    },
    [removeToast]
  );

  const iconFor = (type) => {
    if (type === "success") return <CheckCircle2 size={16} color="var(--success)" />;
    if (type === "error") return <AlertCircle size={16} color="var(--danger)" />;
    return <Info size={16} color="var(--accent-secondary)" />;
  };

  const borderFor = (type) => {
    if (type === "success") return "rgba(52, 211, 153, 0.35)";
    if (type === "error") return "rgba(251, 113, 133, 0.35)";
    return "rgba(56, 189, 248, 0.35)";
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        style={{
          position: "fixed",
          bottom: 20,
          right: 20,
          display: "flex",
          flexDirection: "column",
          gap: 10,
          zIndex: 200,
          maxWidth: 380,
          width: "calc(100vw - 40px)",
          pointerEvents: "none",
        }}
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            style={{
              pointerEvents: "auto",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              backgroundColor: "var(--bg-elevated)",
              border: `1px solid ${borderFor(toast.type)}`,
              borderRadius: "var(--radius-md)",
              padding: "12px 14px",
              boxShadow: "var(--shadow-lg)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {iconFor(toast.type)}
              <span style={{ fontSize: 13, color: "var(--text-main)" }}>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="btn-ghost"
              style={{ border: "none", padding: 4, borderRadius: 4, cursor: "pointer" }}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return ctx;
}
