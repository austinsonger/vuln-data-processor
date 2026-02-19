#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
STATE_DIR="${CLOUD_SQL_STATE_DIR:-$ROOT_DIR/.tmp}"
PID_FILE="$STATE_DIR/cloud-sql-proxy.pid"
LOG_FILE="$STATE_DIR/cloud-sql-proxy.log"

INSTANCE="${CLOUD_SQL_INSTANCE:-mythic-cocoa-487608-a0:us-central1:gondor}"
HOST="${CLOUD_SQL_HOST:-127.0.0.1}"
PORT="${CLOUD_SQL_PORT:-5433}"
DB_USER="${CLOUD_SQL_DB_USER:-gondor_dev}"
DB_NAME="${CLOUD_SQL_DB_NAME:-gondor}"
DB_PASSWORD_ENCODED="${CLOUD_SQL_DB_PASSWORD_ENCODED:-MnOR7R6g%3A%24%2F8_xoR}"
PROXY_BIN="${CLOUD_SQL_PROXY_BIN:-$ROOT_DIR/cloud-sql-proxy}"

DATABASE_URL_DEFAULT="postgresql://${DB_USER}:${DB_PASSWORD_ENCODED}@${HOST}:${PORT}/${DB_NAME}"
DATABASE_URL_VALUE="${DATABASE_URL:-$DATABASE_URL_DEFAULT}"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info() {
  printf "${BLUE}%s${NC}\n" "$1"
}

ok() {
  printf "${GREEN}%s${NC}\n" "$1"
}

warn() {
  printf "${YELLOW}%s${NC}\n" "$1"
}

err() {
  printf "${RED}%s${NC}\n" "$1" >&2
}

usage() {
  cat <<EOF
Cloud SQL local helper

Usage:
  $(basename "$0") start
  $(basename "$0") stop
  $(basename "$0") restart
  $(basename "$0") status
  $(basename "$0") env
  $(basename "$0") doctor

Commands:
  start    Start Cloud SQL Proxy (idempotent)
  stop     Stop Cloud SQL Proxy
  restart  Restart Cloud SQL Proxy
  status   Show proxy and port status
  env      Print export command for DATABASE_URL
  doctor   Start proxy and run a DB health query

Examples:
  bun run db:start
  eval "\$($(basename "$0") env)"
  bun run db:doctor
EOF
}

decode_password() {
  if [[ -n "${CLOUD_SQL_DB_PASSWORD:-}" ]]; then
    printf "%s" "${CLOUD_SQL_DB_PASSWORD}"
    return
  fi

  local decoded="$DB_PASSWORD_ENCODED"
  decoded="${decoded//%3A/:}"
  decoded="${decoded//%24/\$}"
  decoded="${decoded//%2F/\/}"
  printf "%s" "$decoded"
}

port_is_open() {
  if command -v nc >/dev/null 2>&1; then
    nc -z "$HOST" "$PORT" >/dev/null 2>&1
    return
  fi

  (echo >"/dev/tcp/${HOST}/${PORT}") >/dev/null 2>&1
}

is_alive() {
  local pid="$1"
  kill -0 "$pid" >/dev/null 2>&1
}

find_proxy_pid() {
  ps ax -o pid=,command= | awk -v inst="$INSTANCE" -v tcp="tcp:$PORT" '
    index($0, "cloud-sql-proxy") && index($0, inst) && index($0, tcp) { print $1; exit }
  '
}

ensure_prereqs() {
  if [[ ! -x "$PROXY_BIN" ]]; then
    err "cloud-sql-proxy not found or not executable at: $PROXY_BIN"
    err "Set CLOUD_SQL_PROXY_BIN to your binary path or run chmod +x on the proxy file."
    exit 1
  fi
}

start_proxy() {
  mkdir -p "$STATE_DIR"
  ensure_prereqs

  local existing_pid
  existing_pid="$(find_proxy_pid || true)"
  if [[ -n "$existing_pid" ]] && is_alive "$existing_pid"; then
    echo "$existing_pid" >"$PID_FILE"
    ok "Cloud SQL Proxy already running (pid: $existing_pid) on ${HOST}:${PORT}"
    return
  fi

  if port_is_open; then
    warn "Port ${PORT} is already open, but no matching Cloud SQL Proxy process was found."
    warn "If this is expected, keep using it. Otherwise stop whatever is bound to port ${PORT}."
    return
  fi

  info "Starting Cloud SQL Proxy..."
  nohup "$PROXY_BIN" "-instances=${INSTANCE}=tcp:${PORT}" >>"$LOG_FILE" 2>&1 &
  local pid=$!
  echo "$pid" >"$PID_FILE"

  local i
  for i in $(seq 1 20); do
    if port_is_open; then
      ok "Cloud SQL Proxy is ready on ${HOST}:${PORT} (pid: $pid)"
      ok "DATABASE_URL -> ${DATABASE_URL_VALUE}"
      return
    fi

    if ! is_alive "$pid"; then
      err "Cloud SQL Proxy exited before becoming ready."
      tail -n 40 "$LOG_FILE" >&2 || true
      exit 1
    fi

    sleep 1
  done

  err "Cloud SQL Proxy did not become ready within 20s."
  tail -n 40 "$LOG_FILE" >&2 || true
  exit 1
}

stop_proxy() {
  local pid_from_file=""
  local pid_from_scan=""
  local pids=()

  if [[ -f "$PID_FILE" ]]; then
    pid_from_file="$(cat "$PID_FILE" 2>/dev/null || true)"
  fi

  pid_from_scan="$(find_proxy_pid || true)"

  if [[ -n "$pid_from_file" ]]; then
    pids+=("$pid_from_file")
  fi
  if [[ -n "$pid_from_scan" && "$pid_from_scan" != "$pid_from_file" ]]; then
    pids+=("$pid_from_scan")
  fi

  if [[ "${#pids[@]}" -eq 0 ]]; then
    ok "Cloud SQL Proxy is not running."
    rm -f "$PID_FILE"
    return
  fi

  local pid
  for pid in "${pids[@]}"; do
    if is_alive "$pid"; then
      info "Stopping Cloud SQL Proxy (pid: $pid)..."
      kill "$pid" >/dev/null 2>&1 || true
    fi
  done

  sleep 1
  for pid in "${pids[@]}"; do
    if is_alive "$pid"; then
      warn "Process $pid still running, sending SIGKILL..."
      kill -9 "$pid" >/dev/null 2>&1 || true
    fi
  done

  rm -f "$PID_FILE"
  ok "Cloud SQL Proxy stopped."
}

status_proxy() {
  local pid
  pid="$(find_proxy_pid || true)"

  echo "Instance:    $INSTANCE"
  echo "Proxy bin:   $PROXY_BIN"
  echo "Host/Port:   $HOST:$PORT"
  echo "PID file:    $PID_FILE"
  echo "Log file:    $LOG_FILE"
  echo "DATABASE_URL $DATABASE_URL_VALUE"
  echo

  if [[ -n "$pid" ]] && is_alive "$pid"; then
    ok "Proxy process running (pid: $pid)"
  else
    warn "Proxy process not running"
  fi

  if port_is_open; then
    ok "Port ${PORT} is reachable"
  else
    warn "Port ${PORT} is not reachable"
  fi
}

doctor_proxy() {
  start_proxy

  if ! command -v psql >/dev/null 2>&1; then
    warn "psql is not installed; skipping SQL health check."
    return
  fi

  local db_password
  db_password="$(decode_password)"

  info "Running DB health check query..."
  PGPASSWORD="$db_password" psql \
    -h "$HOST" \
    -p "$PORT" \
    -U "$DB_USER" \
    -d "$DB_NAME" \
    -c "SELECT current_database(), current_user, to_regclass('public.cve_vulnerabilities') AS cve_table;"

  ok "DB health check completed."
}

print_env() {
  printf "export DATABASE_URL=%q\n" "$DATABASE_URL_VALUE"
}

case "${1:-}" in
  start|up)
    start_proxy
    ;;
  stop|down)
    stop_proxy
    ;;
  restart)
    stop_proxy
    start_proxy
    ;;
  status)
    status_proxy
    ;;
  env)
    print_env
    ;;
  doctor)
    doctor_proxy
    ;;
  *)
    usage
    exit 1
    ;;
esac

