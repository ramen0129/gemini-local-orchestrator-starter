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
  if [ -n "$(git -C "$dir" status --porcelain)" ]; then
    echo "[WARN] Working tree has uncommitted or untracked files (check *.bak before merging)."
  fi

  git -C "$dir" fetch upstream --quiet
  local local_branch upstream_ref
  local_branch="$(git -C "$dir" symbolic-ref --short HEAD 2>/dev/null || echo HEAD)"
  upstream_ref="$(git -C "$dir" symbolic-ref --quiet --short refs/remotes/upstream/HEAD 2>/dev/null || true)"
  if [ -z "$upstream_ref" ]; then
    if git -C "$dir" show-ref --verify --quiet refs/remotes/upstream/main; then
      upstream_ref="upstream/main"
    elif git -C "$dir" show-ref --verify --quiet refs/remotes/upstream/master; then
      upstream_ref="upstream/master"
    else
      echo "[WARN] Could not determine upstream default branch."
      echo ""
      return
    fi
  fi

  local counts ahead behind
  counts="$(git -C "$dir" rev-list --left-right --count "${local_branch}...${upstream_ref}" 2>/dev/null || echo "0 0")"
  ahead="$(awk '{print $1}' <<< "$counts")"
  behind="$(awk '{print $2}' <<< "$counts")"

  if [ "$behind" -eq 0 ]; then
    echo "[UP TO DATE] ${local_branch} vs ${upstream_ref} (ahead: ${ahead}, behind: 0)."
  else
    echo "[UPDATES AVAILABLE] ${behind} commit(s) in ${upstream_ref} not yet merged (local ahead: ${ahead}):"
    git -C "$dir" log --oneline -n 10 "${local_branch}..${upstream_ref}"
    echo "See docs/UPSTREAM_SYNC.md for safe merge instructions."
  fi
  echo ""
}

check_upstream "gemini-mcp-bridge"
check_upstream "gemini-desktop-commander-mcp"
