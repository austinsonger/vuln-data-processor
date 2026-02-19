#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

LABEL="${CLOUD_SQL_LAUNCHD_LABEL:-com.gondor.cloud-sql-proxy}"
INSTANCE="${CLOUD_SQL_INSTANCE:-mythic-cocoa-487608-a0:us-central1:gondor}"
PORT="${CLOUD_SQL_PORT:-5433}"
PROXY_BIN="${CLOUD_SQL_PROXY_BIN:-$ROOT_DIR/cloud-sql-proxy}"

LAUNCH_AGENTS_DIR="${HOME}/Library/LaunchAgents"
PLIST_PATH="${LAUNCH_AGENTS_DIR}/${LABEL}.plist"
LOG_DIR="${ROOT_DIR}/.tmp"
OUT_LOG="${LOG_DIR}/cloud-sql-proxy.launchd.out.log"
ERR_LOG="${LOG_DIR}/cloud-sql-proxy.launchd.err.log"

if [[ ! -x "$PROXY_BIN" ]]; then
  echo "Error: cloud-sql-proxy not found or not executable at: $PROXY_BIN" >&2
  echo "Set CLOUD_SQL_PROXY_BIN or run: chmod +x \"$ROOT_DIR/cloud-sql-proxy\"" >&2
  exit 1
fi

mkdir -p "$LAUNCH_AGENTS_DIR" "$LOG_DIR"

cat >"$PLIST_PATH" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>Label</key>
    <string>${LABEL}</string>

    <key>ProgramArguments</key>
    <array>
      <string>${PROXY_BIN}</string>
      <string>-instances=${INSTANCE}=tcp:${PORT}</string>
    </array>

    <key>WorkingDirectory</key>
    <string>${ROOT_DIR}</string>

    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>

    <key>StandardOutPath</key>
    <string>${OUT_LOG}</string>
    <key>StandardErrorPath</key>
    <string>${ERR_LOG}</string>
  </dict>
</plist>
EOF

UID_VALUE="$(id -u)"

launchctl bootout "gui/${UID_VALUE}" "$PLIST_PATH" >/dev/null 2>&1 || true
launchctl bootstrap "gui/${UID_VALUE}" "$PLIST_PATH"
launchctl enable "gui/${UID_VALUE}/${LABEL}" >/dev/null 2>&1 || true
launchctl kickstart -k "gui/${UID_VALUE}/${LABEL}" >/dev/null 2>&1 || true

echo "Installed launchd service: ${LABEL}"
echo "Plist: ${PLIST_PATH}"
echo "Logs:  ${OUT_LOG}"
echo "       ${ERR_LOG}"
echo
echo "Status:"
launchctl print "gui/${UID_VALUE}/${LABEL}" | sed -n '1,40p'

