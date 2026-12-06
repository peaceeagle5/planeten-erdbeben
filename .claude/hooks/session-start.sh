#!/usr/bin/env bash
# Runs when Claude Code opens this project. Its output is added to Claude's context.
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

specs=()
for f in docs/specs/*.md; do
  [ -e "$f" ] && [ "$(basename "$f")" != "TEMPLATE.md" ] && specs+=("$f")
done

echo "Senior Coder setup is active in this project (see CLAUDE.md). Pascal is the product owner."

if [ ${#specs[@]} -eq 0 ]; then
  cat <<'EOF'
No spec exists yet – this is a fresh project.
In your first reply, greet Pascal briefly and offer to start:
- "/ask <idea>" for the full team, or "/light <idea>" for a small project
- or paste a filled-in project brief (template: docs/BRIEF.md)
Do not start planning or coding before the question step.
EOF
else
  echo "Specs in this project:"
  for f in "${specs[@]}"; do
    mode=$(grep -m1 -ioE 'mode: *(light|full)' "$f" | sed 's/.*: *//')
    echo "- $f (mode: ${mode:-not set})"
  done
  if command -v git >/dev/null 2>&1 && git rev-parse --git-dir >/dev/null 2>&1; then
    changed=$(git status --porcelain 2>/dev/null | wc -l | tr -d ' ')
    [ "$changed" != "0" ] && echo "Uncommitted changes: $changed file(s) – the work may be mid-step (check, review, docs)."
  fi
  echo "Pick up where the workflow left off; ask Pascal what he wants to work on if unclear."
fi
exit 0
