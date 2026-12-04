#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_DIR="$ROOT_DIR/.pids"

stop_service() {
  local label="$1"
  local pid_file="$2"
  local winpid_file="${3:-}"

  if [ ! -f "$pid_file" ] && [ ! -f "$winpid_file" ]; then
    return 0
  fi

  local pid=""
  local winpid=""
  if [ -f "$pid_file" ]; then
    pid="$(cat "$pid_file" 2>/dev/null | tr -d '[:space:]')"
  fi
  if [ -n "$winpid_file" ] && [ -f "$winpid_file" ]; then
    winpid="$(cat "$winpid_file" 2>/dev/null | tr -d '[:space:]')"
  fi

  echo "[ORBIT] Stopping $label..."

  # Terminate Windows process tree if running under Git Bash / MSYS
  if [ -n "$winpid" ] && command -v taskkill.exe >/dev/null 2>&1; then
    taskkill.exe //PID "$winpid" //T //F >/dev/null 2>&1 || true
  fi

  # Terminate POSIX process and its children on Linux/macOS
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    if command -v pkill >/dev/null 2>&1; then
      pkill -TERM -P "$pid" 2>/dev/null || true
    fi
    kill -TERM "$pid" 2>/dev/null || true

    for _ in $(seq 1 10); do
      if ! kill -0 "$pid" 2>/dev/null; then
        break
      fi
      sleep 0.5
    done

    if kill -0 "$pid" 2>/dev/null; then
      if command -v pkill >/dev/null 2>&1; then
        pkill -KILL -P "$pid" 2>/dev/null || true
      fi
      kill -KILL "$pid" 2>/dev/null || true
    fi
  fi

  rm -f "$pid_file" "$winpid_file"
  echo "[ORBIT] $label stopped."
}

echo "[ORBIT] Shutting down ORBIT services..."
stop_service "Frontend" "$PID_DIR/frontend.pid" "$PID_DIR/frontend.winpid"
stop_service "Backend" "$PID_DIR/backend.pid" "$PID_DIR/backend.winpid"

if [ -f "$PID_DIR/postgres.pid" ]; then
  PG_BIN_DIR=""
  if command -v pg_ctl >/dev/null 2>&1; then
    PG_BIN_DIR="$(dirname "$(command -v pg_ctl)")"
  elif [ -d "/c/Program Files/PostgreSQL" ]; then
    PG_BIN_DIR=$(find "/c/Program Files/PostgreSQL" -maxdepth 2 -type d -name bin 2>/dev/null | head -n 1 || true)
  fi
  if [ -n "$PG_BIN_DIR" ] && [ -d "$ROOT_DIR/.pgdata" ]; then
    echo "[ORBIT] Stopping local PostgreSQL cluster..."
    "$PG_BIN_DIR/pg_ctl" -D "$ROOT_DIR/.pgdata" stop -m fast >/dev/null 2>&1 || true
  fi
  rm -f "$PID_DIR/postgres.pid"
fi

echo "[ORBIT] Shutdown complete."
