#!/usr/bin/env bash
set -euo pipefail

# gemini-local-orchestrator-starter setup script
# Clones the 3 component repositories, configures upstream remotes on the 2 forks,
# links gemini-mcp-bridge to the default lookup path, and installs the Antigravity skill.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPOS_DIR="${ROOT_DIR}/repos"
LOCAL_ONLY=0
SKIP_SKILL_INSTALL=0

for arg in "$@"; do
  case "$arg" in
    --local-only) LOCAL_ONLY=1 ;;
    --skip-skill-install) SKIP_SKILL_INSTALL=1 ;;
    -h|--help)
      echo "Usage: bash scripts/setup.sh [--local-only] [--skip-skill-install]"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

mkdir -p "$REPOS_DIR"

clone_or_update() {
  local name="$1"
  local origin_url="$2"
  local upstream_url="${3:-}"
  local target="${REPOS_DIR}/${name}"

  if [ -d "${target}/.git" ]; then
    echo "[skip] ${name} already exists at ${target}"
  else
    echo "[clone] ${name} <- ${origin_url}"
    git clone "$origin_url" "$target"
  fi

  if [ -n "$upstream_url" ]; then
    if git -C "$target" remote get-url upstream >/dev/null 2>&1; then
      git -C "$target" remote set-url upstream "$upstream_url"
    else
      git -C "$target" remote add upstream "$upstream_url"
    fi
    echo "[upstream] ${name} -> ${upstream_url}"
  fi
}

echo "=== 1. Component Repositories ==="
clone_or_update \
  "gemini-local-agy-bridge" \
  "https://github.com/ramen0129/gemini-local-agy-bridge.git"

clone_or_update \
  "gemini-mcp-bridge" \
  "https://github.com/ramen0129/gemini-mcp-bridge.git" \
  "https://github.com/DaBinBinah/gemini-mcp-bridge.git"

if [ "$LOCAL_ONLY" -eq 0 ]; then
  clone_or_update \
    "gemini-desktop-commander-mcp" \
    "https://github.com/ramen0129/gemini-desktop-commander-mcp.git" \
    "https://github.com/kuraneko1/gemini-desktop-commander-mcp.git"
else
  echo "[skip] gemini-desktop-commander-mcp (--local-only specified)"
fi

# Link default lookup path so dispatch_handoff.mjs works without GEMINI_MCP_BRIDGE_DIR
DEFAULT_BRIDGE_LINK="${HOME}/.gemini/antigravity/scratch/gemini-mcp-bridge"
if [ ! -e "$DEFAULT_BRIDGE_LINK" ]; then
  mkdir -p "$(dirname "$DEFAULT_BRIDGE_LINK")"
  ln -s "${REPOS_DIR}/gemini-mcp-bridge" "$DEFAULT_BRIDGE_LINK"
  echo "[link] ${DEFAULT_BRIDGE_LINK} -> ${REPOS_DIR}/gemini-mcp-bridge"
fi

echo ""
echo "=== 2. Antigravity (agy) Skill Installation ==="
if [ "$SKIP_SKILL_INSTALL" -eq 0 ]; then
  SKILL_SRC="${ROOT_DIR}/skills/antigravity/gemini-mcp-bridge"
  SKILL_DEST="${HOME}/.gemini/config/skills/gemini-mcp-bridge"
  mkdir -p "${SKILL_DEST}/references" "${SKILL_DEST}/scripts"
  cp "${SKILL_SRC}/SKILL.md" "${SKILL_DEST}/SKILL.md"
  cp "${SKILL_SRC}/references/handoff_template.md" "${SKILL_DEST}/references/handoff_template.md"
  cp "${SKILL_SRC}/scripts/dispatch_handoff.mjs" "${SKILL_DEST}/scripts/dispatch_handoff.mjs"
  chmod +x "${SKILL_DEST}/scripts/dispatch_handoff.mjs"
  echo "[installed] ${SKILL_DEST}"
  echo "  (Tip: In an active agy CLI session, run /skills reload to pick up the skill.)"
else
  echo "[skip] Antigravity skill install (--skip-skill-install specified)"
fi

echo ""
echo "=== Setup Complete ==="
echo "Next steps:"
echo "  1. Follow ANTIGRAVITY_SETUP.md Step 3 (or ask Antigravity to continue)."
echo "  2. Upload skills/gemini/antigravity-bridge-parallel-waves/SKILL.md in Gemini Web."
echo "  3. Run: bash scripts/healthcheck.sh"
