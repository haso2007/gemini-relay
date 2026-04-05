#!/usr/bin/env bash
set -euo pipefail

BASE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$BASE_DIR/state/server.pid"
LOG_FILE="$BASE_DIR/logs/server.log"
HOST="127.0.0.1"
PORT="40321"

is_running() {
  if [[ -f "$PID_FILE" ]]; then
    local pid
    pid="$(cat "$PID_FILE" 2>/dev/null || true)"
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      return 0
    fi
  fi
  return 1
}

case "${1:-}" in
  start)
    mkdir -p "$BASE_DIR/state" "$BASE_DIR/logs"
    if is_running; then
      echo "already_running pid=$(cat "$PID_FILE")"
      exit 0
    fi
    cd "$BASE_DIR"
    nohup node server.js >> "$LOG_FILE" 2>&1 &
    pid=$!
    echo "$pid" > "$PID_FILE"
    echo "started pid=$pid"
    ;;
  stop)
    if is_running; then
      pid="$(cat "$PID_FILE")"
      kill "$pid" 2>/dev/null || true
      rm -f "$PID_FILE"
      echo "stopped pid=$pid"
    else
      echo "not_running"
    fi
    ;;
  status)
    if is_running; then
      echo "running pid=$(cat "$PID_FILE") url=http://$HOST:$PORT"
    else
      echo "not_running url=http://$HOST:$PORT"
      exit 1
    fi
    ;;
  restart)
    "$0" stop || true
    sleep 1
    "$0" start
    ;;
  *)
    echo "usage: $0 {start|stop|status|restart}" >&2
    exit 2
    ;;
esac
