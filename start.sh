#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
PID_DIR="$ROOT_DIR/.pids"
LOG_DIR="$ROOT_DIR/logs"

mkdir -p "$PID_DIR" "$LOG_DIR"

BACKEND_PID_FILE="$PID_DIR/backend.pid"
BACKEND_WINPID_FILE="$PID_DIR/backend.winpid"
FRONTEND_PID_FILE="$PID_DIR/frontend.pid"
FRONTEND_WINPID_FILE="$PID_DIR/frontend.winpid"
PG_PID_FILE="$PID_DIR/postgres.pid"

is_pid_running() {
  local pid="$1"
  local winpid_file="${2:-}"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    return 0
  fi
  if [ -n "$winpid_file" ] && [ -f "$winpid_file" ]; then
    local winpid
    winpid="$(cat "$winpid_file" 2>/dev/null | tr -d '[:space:]')"
    if [ -n "$winpid" ] && command -v tasklist.exe >/dev/null 2>&1; then
      tasklist.exe /FI "PID eq $winpid" 2>/dev/null | grep -q "$winpid" && return 0
    fi
  fi
  return 1
}

record_winpid() {
  local msys_pid="$1"
  local winpid_file="$2"
  if [ -r "/proc/$msys_pid/winpid" ]; then
    cat "/proc/$msys_pid/winpid" > "$winpid_file" 2>/dev/null || true
  fi
}

cleanup_on_failure() {
  echo "[ORBIT] Startup failed. Cleaning up processes started in this run..."
  "$ROOT_DIR/stop.sh" || true
  exit 1
}

echo "=========================================="
echo "  ORBIT — Starting Intelligent Workspace  "
echo "=========================================="

# 1. Check .env configuration
if [ ! -f "$ROOT_DIR/.env" ]; then
  if [ -f "$ROOT_DIR/.env.example" ]; then
    cp "$ROOT_DIR/.env.example" "$ROOT_DIR/.env"
    echo "[ORBIT] Created .env from .env.example"
  else
    echo "[ORBIT] ERROR: Missing .env and .env.example"
    exit 1
  fi
fi

# Load .env variables safely
set -a
# shellcheck disable=SC1091
source "$ROOT_DIR/.env"
set +a

BACKEND_PORT="${BACKEND_PORT:-8000}"
FRONTEND_PORT="${FRONTEND_PORT:-3000}"

# 2. Check Python virtual environment
if [ -x "$BACKEND_DIR/.venv/Scripts/python.exe" ]; then
  PYTHON_BIN="$BACKEND_DIR/.venv/Scripts/python.exe"
elif [ -x "$BACKEND_DIR/.venv/bin/python" ]; then
  PYTHON_BIN="$BACKEND_DIR/.venv/bin/python"
else
  echo "[ORBIT] ERROR: Python virtual environment not found at $BACKEND_DIR/.venv"
  echo "Run: python -m venv backend/.venv && backend/.venv/bin/pip install -r backend/requirements.txt"
  exit 1
fi

# 3. Check Node.js & Frontend dependencies
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "[ORBIT] ERROR: Node.js and npm are required."
  exit 1
fi

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "[ORBIT] ERROR: Frontend dependencies missing. Run: cd frontend && npm install"
  exit 1
fi

# 4. Prevent duplicate instances
if [ -f "$BACKEND_PID_FILE" ] && is_pid_running "$(cat "$BACKEND_PID_FILE")" "$BACKEND_WINPID_FILE"; then
  echo "[ORBIT] Backend is already running (PID $(cat "$BACKEND_PID_FILE")). Run ./stop.sh first."
  exit 1
fi

if [ -f "$FRONTEND_PID_FILE" ] && is_pid_running "$(cat "$FRONTEND_PID_FILE")" "$FRONTEND_WINPID_FILE"; then
  echo "[ORBIT] Frontend is already running (PID $(cat "$FRONTEND_PID_FILE")). Run ./stop.sh first."
  exit 1
fi

# Clean stale PID files if previous processes exited
rm -f "$BACKEND_PID_FILE" "$BACKEND_WINPID_FILE" "$FRONTEND_PID_FILE" "$FRONTEND_WINPID_FILE"

# 5. Start local PostgreSQL cluster if configured and not already listening
PG_PORT=$(echo "${DATABASE_URL:-}" | sed -n 's/.*:\([0-9]*\)\/.*/\1/p')
PG_PORT="${PG_PORT:-5432}"
PG_BIN_DIR=""
if command -v pg_ctl >/dev/null 2>&1; then
  PG_BIN_DIR="$(dirname "$(command -v pg_ctl)")"
elif [ -d "/c/Program Files/PostgreSQL" ]; then
  PG_BIN_DIR=$(find "/c/Program Files/PostgreSQL" -maxdepth 2 -type d -name bin 2>/dev/null | head -n 1 || true)
fi

if [ -d "$ROOT_DIR/.pgdata" ] && [ -n "$PG_BIN_DIR" ]; then
  if ! "$PG_BIN_DIR/pg_isready" -h 127.0.0.1 -p "$PG_PORT" >/dev/null 2>&1; then
    "$PG_BIN_DIR/pg_ctl" -D "$ROOT_DIR/.pgdata" -l "$LOG_DIR/postgres.log" -o "-p $PG_PORT" start >/dev/null
    head -n 1 "$ROOT_DIR/.pgdata/postmaster.pid" > "$PG_PID_FILE" 2>/dev/null || true
    echo "[ORBIT] Started local PostgreSQL on port $PG_PORT"
  fi
fi

# 6. Start FastAPI backend
echo "[ORBIT] Launching FastAPI backend on port $BACKEND_PORT..."
(
  cd "$BACKEND_DIR"
  nohup "$PYTHON_BIN" -m uvicorn app.main:app --host "${BACKEND_HOST:-0.0.0.0}" --port "$BACKEND_PORT" \
    > "$LOG_DIR/backend.log" 2>&1 &
  pid=$!
  echo "$pid" > "$BACKEND_PID_FILE"
  record_winpid "$pid" "$BACKEND_WINPID_FILE"
)

sleep 2
BACKEND_PID="$(cat "$BACKEND_PID_FILE")"
if ! is_pid_running "$BACKEND_PID" "$BACKEND_WINPID_FILE"; then
  echo "[ORBIT] ERROR: Backend exited unexpectedly. Check logs/backend.log"
  cat "$LOG_DIR/backend.log" || true
  cleanup_on_failure
fi

# Wait for backend health check
HEALTH_OK=0
for _ in $(seq 1 20); do
  if "$PYTHON_BIN" -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:${BACKEND_PORT}/health', timeout=2)" >/dev/null 2>&1; then
    HEALTH_OK=1
    break
  fi
  sleep 1
done

if [ "$HEALTH_OK" -ne 1 ]; then
  echo "[ORBIT] ERROR: Backend health check failed on port $BACKEND_PORT. Check logs/backend.log"
  cleanup_on_failure
fi
echo "[ORBIT] Backend healthy (PID $BACKEND_PID) -> http://localhost:$BACKEND_PORT/docs"

# 7. Start Next.js frontend
echo "[ORBIT] Launching Next.js frontend on port $FRONTEND_PORT..."
(
  cd "$FRONTEND_DIR"
  if [ -d "$FRONTEND_DIR/.next" ]; then
    nohup npx next start -p "$FRONTEND_PORT" > "$LOG_DIR/frontend.log" 2>&1 &
  else
    nohup npx next dev -p "$FRONTEND_PORT" > "$LOG_DIR/frontend.log" 2>&1 &
  fi
  pid=$!
  echo "$pid" > "$FRONTEND_PID_FILE"
  record_winpid "$pid" "$FRONTEND_WINPID_FILE"
)

FRONTEND_OK=0
for _ in $(seq 1 25); do
  if "$PYTHON_BIN" -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:${FRONTEND_PORT}/login', timeout=2)" >/dev/null 2>&1; then
    FRONTEND_OK=1
    break
  fi
  sleep 1
done

FRONTEND_PID="$(cat "$FRONTEND_PID_FILE")"
if [ "$FRONTEND_OK" -ne 1 ] || ! is_pid_running "$FRONTEND_PID" "$FRONTEND_WINPID_FILE"; then
  echo "[ORBIT] ERROR: Frontend failed readiness check on port $FRONTEND_PORT. Check logs/frontend.log"
  cat "$LOG_DIR/frontend.log" || true
  cleanup_on_failure
fi

echo "[ORBIT] Frontend running (PID $FRONTEND_PID) -> http://localhost:$FRONTEND_PORT"
echo "=========================================="
echo "  ORBIT is ready!"
echo "  Frontend : http://localhost:$FRONTEND_PORT"
echo "  API Docs : http://localhost:$BACKEND_PORT/docs"
echo "  Stop     : ./stop.sh"
echo "=========================================="
