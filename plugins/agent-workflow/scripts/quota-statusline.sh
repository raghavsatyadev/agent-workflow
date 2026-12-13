#!/usr/bin/env bash
# plan-keeper quota status line. Set as Claude Code's statusLine command:
#   "statusLine": { "type": "command", "command": "bash \"<plugin>/scripts/quota-statusline.sh\"" }
# Saves the account's plan usage (rate_limits, claude.ai Pro/Max only) to ~/.claude/quota.env so the
# quota hook can read it, then prints a short line. Needs only bash + sed/grep.
# Optional: PLAN_KEEPER_STATUSLINE_NEXT="<command>" runs your own status line after this one
# (it gets the same stdin JSON); its output is printed instead of the default line.

IN="$(cat)"
CACHE="${PLAN_KEEPER_QUOTA_FILE:-$HOME/.claude/quota.env}"

# win NAME FIELD: numeric FIELD of rate_limits.NAME (e.g. win five_hour used_percentage)
win() { printf '%s' "$IN" | grep -oE "\"$1\"[[:space:]]*:[[:space:]]*\\{[^}]*\\}" | head -n 1 \
  | sed -nE 's/.*"'"$2"'"[[:space:]]*:[[:space:]]*([0-9.]+).*/\1/p'; }
P5="$(win five_hour used_percentage)"; R5="$(win five_hour resets_at)"
P7="$(win seven_day used_percentage)"; R7="$(win seven_day resets_at)"
CTX="$(printf '%s' "$IN" | grep -oE '"context_window"[[:space:]]*:[[:space:]]*\{[^}]*\}' | head -n 1 \
  | sed -nE 's/.*"used_percentage"[[:space:]]*:[[:space:]]*([0-9.]+).*/\1/p')"

if [ -n "$P5" ] && [ -n "$R5" ]; then
  mkdir -p "$(dirname "$CACHE")" 2>/dev/null || true
  TMP="$CACHE.$$"
  {
    echo "QUOTA_PCT=${P5%%.*}"
    echo "QUOTA_RESETS=${R5%%.*}"
    echo "QUOTA_WEEK_PCT=${P7%%.*}"
    echo "QUOTA_WEEK_RESETS=${R7%%.*}"
    echo "QUOTA_UPDATED=$(date +%s)"
    echo "QUOTA_SRC=statusline"
  } > "$TMP" 2>/dev/null && mv -f "$TMP" "$CACHE" 2>/dev/null
fi

if [ -n "${PLAN_KEEPER_STATUSLINE_NEXT:-}" ]; then
  printf '%s' "$IN" | bash -c "$PLAN_KEEPER_STATUSLINE_NEXT"
  exit 0
fi
LINE=""
[ -n "$P5" ] && LINE="5h ${P5%%.*}%"
[ -n "$P7" ] && LINE="${LINE:+$LINE · }7d ${P7%%.*}%"
[ -n "$CTX" ] && LINE="${LINE:+$LINE · }ctx ${CTX%%.*}%"
echo "${LINE:-plan-keeper}"
