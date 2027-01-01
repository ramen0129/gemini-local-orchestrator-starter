#!/usr/bin/env bash
set -u

# Checks the health of all 3 local orchestrator components and installed skills.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCAL_AGY_PORT="${LOCAL_AGY_PORT:-8765}"
BRIDGE_PORT="${GEMINI_MCP_BRIDGE_PORT:-14328}"
SKILL_FILE="${HOME}/.gemini/config/skills/gemini-mcp-bridge/scripts/dispatch_handoff.mjs"

ok()   { echo "[OK]   $1"; }
warn() { echo "[WARN] $1"; }

echo "=== 1. Toolchains ==="
for cmd in git node python3; do
  if command -v "$cmd" >/dev/null 2>&1; then
    ok "$cmd: $($cmd --version 2>&1 | head -n 1)"
  else
    warn "$cmd: not found"
  fi
done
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
else
  warn "gemini-mcp-bridge gateway not running (auto-started on demand by dispatch_handoff.mjs)"
fi

if [ -f "${HOME}/.config/gemini-mcp-bridge/state.json" ]; then
  ok "gemini-mcp-bridge state.json exists"
else
  warn "gemini-mcp-bridge state.json not found yet"
fi

echo ""
echo "=== 5. Tunnel Status (Optional: Course B) ==="
if command -v tailscale >/dev/null 2>&1; then
  if tailscale funnel status >/dev/null 2>&1; then
    ok "tailscale CLI available (check 'tailscale funnel status' to see active tunnels)"
  else
    warn "tailscale installed, funnel not active or requires login"
  fi
elif command -v cloudflared >/dev/null 2>&1; then
  ok "cloudflared CLI available"
else
  warn "No tunnel CLI detected (OK if using Course A: local-only)"
fi
