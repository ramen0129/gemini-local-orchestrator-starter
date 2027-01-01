#!/usr/bin/env bash
set -euo pipefail

# Template wrapper to dispatch a Task-mode + @Desktop Commander handoff via gemini-mcp-bridge.
# Usage:
#   bash templates/dispatch-task.sh <workspace_dir> <handoff_file> <task_id> "<goal>"

if [ "$#" -lt 4 ]; then
  echo "Usage: bash templates/dispatch-task.sh <workspace_dir> <handoff_file> <task_id> \"<goal>\""
  exit 1
fi

WORKSPACE="$1"
HANDOFF="$2"
TASK_ID="$3"
GOAL="$4"

DISPATCHER="${HOME}/.gemini/config/skills/gemini-mcp-bridge/scripts/dispatch_handoff.mjs"
if [ ! -f "$DISPATCHER" ]; then
  echo "Error: ${DISPATCHER} not found. Run 'bash scripts/setup.sh' first." >&2
  exit 1
fi

node "$DISPATCHER" \
  --workspace "$WORKSPACE" \
  --handoff "$HANDOFF" \
  --task-id "$TASK_ID" \
  --goal "$GOAL" \
  --surface task \
  --fresh-tab \
  --model gemini-web-auto \
  --timeout-ms 1800000 \
  --keep-gateway
