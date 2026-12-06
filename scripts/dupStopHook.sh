#!/bin/sh
# Claude Code Stop hook: when Claude finishes a turn with uncommitted changes
# in src, run the duplicate code check. On new clones, exit 2 so the report
# goes back to Claude and it keeps working to remove the duplication.

input=$(cat)

# Only bounce Claude back once per stop, so it can never loop on a clone
# the user may want to keep.
case "$input" in
  *'"stop_hook_active":true'* | *'"stop_hook_active": true'*) exit 0 ;;
esac

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

# Skip turns that didn't touch production code.
if [ -z "$(git status --porcelain -- src)" ]; then
  exit 0
fi

if output=$(npm run -s dup:check 2>&1); then
  exit 0
fi

{
  echo "$output"
  echo
  echo "Refactor to remove this duplication before finishing."
  echo "Do not run 'npm run dup:baseline' yourself: if the duplication is"
  echo "intentional, explain why and let the user decide whether to accept it."
} >&2
exit 2
