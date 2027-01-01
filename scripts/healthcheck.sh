#!/usr/bin/env bash
set -u

# Checks the health and baseline security posture of all 3 local orchestrator components.

LOCAL_AGY_PORT="${LOCAL_AGY_PORT:-8765}"
BRIDGE_PORT="${GEMINI_MCP_BRIDGE_PORT:-14328}"
CDP_PORT="${GEMINI_CDP_PORT:-29229}"
SKILL_FILE="${HOME}/.gemini/config/skills/gemini-mcp-bridge/scripts/dispatch_handoff.mjs"
STATE_FILE="${HOME}/.config/gemini-mcp-bridge/state.json"

ok()   { echo "[OK]   $1"; }
warn() { echo "[WARN] $1"; }

echo "=== 1. Toolchains ==="
for cmd in git python3; do
  if command -v "$cmd" >/dev/null 2>&1; then
    ok "$cmd: $($cmd --version 2>&1 | head -n 1)"
  else
    warn "$cmd: not found"
  fi
done
if command -v node >/dev/null 2>&1; then
  NODE_VER="$(node -v 2>&1)"
  NODE_MAJOR="${NODE_VER#v}"
  NODE_MAJOR="${NODE_MAJOR%%.*}"
  if [ "${NODE_MAJOR:-0}" -ge 22 ] 2>/dev/null; then
    ok "node: ${NODE_VER}"
  else
    warn "node: ${NODE_VER} (Node 22+ LTS recommended; v20 works with --experimental-websocket)"
  fi
else
  warn "node: not found"
fi
if command -v agy >/dev/null 2>&1; then
  ok "agy: $(agy --version 2>&1 | head -n 1)"
else
  warn "agy: not found (install Antigravity CLI if using agy_start)"
fi

echo ""
echo "=== 2. Installed Antigravity Skill ==="
if [ -f "$SKILL_FILE" ]; then
  ok "dispatch_handoff.mjs found at ${SKILL_FILE}"
else
  warn "dispatch_handoff.mjs missing (run: bash scripts/setup.sh)"
fi
for shadow in "${HOME}/.gemini/antigravity-cli/skills/gemini-mcp-bridge" "${HOME}/.gemini/skills/gemini-mcp-bridge"; do
  if [ -d "$shadow" ]; then
    warn "Shadowing skill copy detected at ${shadow} (CLI prioritizes this over ~/.gemini/config/skills/)"
  fi
done

echo ""
echo "=== 3. gemini-local-agy-bridge (127.0.0.1:${LOCAL_AGY_PORT}) ==="
if curl -fsS --max-time 2 "http://127.0.0.1:${LOCAL_AGY_PORT}/health" >/dev/null 2>&1 || \
   curl -s --max-time 2 "http://127.0.0.1:${LOCAL_AGY_PORT}/mcp" >/dev/null 2>&1; then
  ok "local-agy-bridge reachable on 127.0.0.1:${LOCAL_AGY_PORT}"
else
  warn "local-agy-bridge not responding on 127.0.0.1:${LOCAL_AGY_PORT}"
fi

echo ""
echo "=== 4. gemini-mcp-bridge (127.0.0.1:${BRIDGE_PORT}) ==="
if curl -fsS --max-time 2 "http://127.0.0.1:${BRIDGE_PORT}/health" >/dev/null 2>&1; then
  ok "gemini-mcp-bridge gateway healthy on 127.0.0.1:${BRIDGE_PORT}"
  AUTH_JSON="$(curl -fsS --max-time 2 "http://127.0.0.1:${BRIDGE_PORT}/v1/auth/status" 2>/dev/null || true)"
  if echo "$AUTH_JSON" | grep -q '"signedIn":true'; then
    ok "dedicated Chrome is signed in to Gemini Web"
  elif [ -n "$AUTH_JSON" ]; then
    warn "dedicated Chrome not signed in yet (run dispatch_handoff.mjs --check-auth)"
  fi
else
  warn "gemini-mcp-bridge gateway not running (auto-started on demand by dispatch_handoff.mjs)"
fi

if [ -f "$STATE_FILE" ]; then
  PERM="$(stat -c '%a' "$STATE_FILE" 2>/dev/null || stat -f '%Lp' "$STATE_FILE" 2>/dev/null || echo unknown)"
  if [ "$PERM" = "600" ]; then
    ok "state.json exists (mode 600)"
  else
    warn "state.json permissions are ${PERM}; tighten with: chmod 600 ${STATE_FILE}"
  fi
else
  warn "state.json not found yet"
fi

echo ""
echo "=== 5. Security & Exposure Checks ==="
if command -v ss >/dev/null 2>&1; then
  EXPOSED="$(ss -tln 2>/dev/null | awk -v p1=":${LOCAL_AGY_PORT}" -v p2=":${BRIDGE_PORT}" -v p3=":${CDP_PORT}" 'NR>1 && ($4 ~ p1"$" || $4 ~ p2"$" || $4 ~ p3"$") && ($4 ~ /^(0\.0\.0\.0|\*|\[::\]):/) {print $4}' || true)"
  if [ -n "$EXPOSED" ]; then
    warn "Local bridge/CDP port appears bound to 0.0.0.0 or [::]: ${EXPOSED}"
  else
    ok "Listening bridge/CDP ports are restricted to localhost (or not running)"
  fi
fi

if command -v tailscale >/dev/null 2>&1; then
  FUNNEL_OUT="$(tailscale funnel status 2>/dev/null || true)"
  if echo "$FUNNEL_OUT" | grep -qiE "https://|proxy"; then
    warn "Tailscale Funnel is PUBLICLY ACTIVE (persists across reboots if started with --bg). Run 'tailscale funnel reset' when done."
  else
    ok "Tailscale Funnel is currently OFF"
  fi
elif command -v cloudflared >/dev/null 2>&1; then
  if pgrep -f cloudflared >/dev/null 2>&1; then
    warn "cloudflared tunnel process is running (stop it when not in use)"
  else
    ok "cloudflared installed and currently stopped"
  fi
else
  ok "No public tunnel CLI active (Course A: local-only)"
fi
