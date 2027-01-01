#!/usr/bin/env bash
set -euo pipefail

# Read-only check for upstream updates on the 2 forked repositories.
# Does NOT modify working trees or branches.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPOS_DIR="${ROOT_DIR}/repos"

check_upstream() {
  local name="$1"
  local dir="${REPOS_DIR}/${name}"
  if [ ! -d "${dir}/.git" ]; then
    echo "[skip] ${name} is not cloned in ${dir}"
    return
  fi
  if ! git -C "$dir" remote get-url upstream >/dev/null 2>&1; then
    echo "[warn] ${name} has no 'upstream' remote (run bash scripts/setup.sh)"
    return
  fi

  echo "=== Checking upstream: ${name} ==="
  git -C "$dir" fetch upstream --quiet
  local default_branch
  default_branch="$(git -C "$dir" symbolic-ref --short HEAD 2>/dev/null || echo main)"
  local behind
  behind="$(git -C "$dir" rev-list --count "${default_branch}..upstream/main" 2>/dev/null || echo 0)"

  if [ "$behind" -eq 0 ]; then
    echo "[UP TO DATE] No new commits in upstream/main."
  else
    echo "[UPDATES AVAILABLE] ${behind} commit(s) in upstream/main not yet merged:"
    git -C "$dir" log --oneline -n 10 "${default_branch}..upstream/main"
    echo "See docs/UPSTREAM_SYNC.md for safe merge instructions."
  fi
  echo ""
}

check_upstream "gemini-mcp-bridge"
check_upstream "gemini-desktop-commander-mcp"
