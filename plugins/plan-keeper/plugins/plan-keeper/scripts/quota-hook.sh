#!/usr/bin/env bash
# plan-keeper quota handoff (macOS, Linux, Windows Git Bash).
# Usage: quota-hook.sh <post|prompt|stop>   (PostToolUse, UserPromptSubmit, Stop)
# When the 5-hour plan limit passes PLAN_KEEPER_QUOTA_HANDOFF (90%) and again PLAN_KEEPER_QUOTA_FINAL
# (95%), each working session is told once to write its handoff to PLAN.md and wind down cleanly.
# Quota comes from ~/.claude/quota.env (written by quota-statusline.sh); when that is stale, from the
# /api/oauth/usage endpoint with the CLI's stored token, at most every 5 minutes across all sessions,
# and only while that token is unexpired (it is never refreshed here). Needs bash + sed/grep (+ curl).

HOOK="$1"
ROOT="${CLAUDE_PROJECT_DIR:-$PWD}"; ROOT="${ROOT//\\//}"
PLAN="$ROOT/.claude/PLAN.md"
CACHE="${PLAN_KEEPER_QUOTA_FILE:-$HOME/.claude/quota.env}"
STATE="$HOME/.claude/quota-handoff"
CREDS="$HOME/.claude/.credentials.json"
AT1="${PLAN_KEEPER_QUOTA_HANDOFF:-90}"
AT2="${PLAN_KEEPER_QUOTA_FINAL:-95}"
BACKSTOP="${PLAN_KEEPER_QUOTA_BACKSTOP:-15}"   # tool calls allowed after the final notice; 0 = never force a stop
STALE=600                                      # ignore quota data older than this (seconds)
FETCH_EVERY=300                                # endpoint fallback: at most once per this many seconds
NOW="$(date +%s)"

[ "${PLAN_KEEPER_QUOTA:-1}" = 0 ] && exit 0
INPUT=""; [ -t 0 ] || INPUT="$(cat)"
json_true() { printf '%s' "$INPUT" | grep -Eq "\"$1\"[[:space:]]*:[[:space:]]*true"; }
json_str() { printf '%s' "$INPUT" | sed -nE 's/.*"'"$1"'"[[:space:]]*:[[:space:]]*"([^"]*)".*/\1/p' | head -n 1; }
esc() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }

load() { QUOTA_PCT=""; QUOTA_RESETS=""; QUOTA_UPDATED=0
  [ -f "$CACHE" ] && . "$CACHE" 2>/dev/null; }

# Fallback: ask the usage endpoint when the status line has not refreshed the cache recently.
fetch() {
  command -v curl >/dev/null 2>&1 || return
  [ -f "$CREDS" ] || return
  mkdir -p "$STATE" 2>/dev/null
  TRIED="$STATE/.fetch-tried"
  [ -f "$TRIED" ] && [ $((NOW - $(cat "$TRIED" 2>/dev/null || echo 0))) -lt $FETCH_EVERY ] && return
  mkdir "$STATE/.fetch-lock" 2>/dev/null || return              # another session is fetching
  echo "$NOW" > "$TRIED"
  EXP="$(sed -nE 's/.*"expiresAt"[[:space:]]*:[[:space:]]*([0-9]+).*/\1/p' "$CREDS" | head -n 1)"
  if [ -n "$EXP" ] && [ $((EXP / 1000)) -gt $((NOW + 60)) ]; then
    TOK="$(sed -nE 's/.*"accessToken"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' "$CREDS" | head -n 1)"
    RESP="$(curl -s -m 5 -H "Authorization: Bearer $TOK" -H 'anthropic-beta: oauth-2025-04-20' \
      https://api.anthropic.com/api/oauth/usage 2>/dev/null)"
    unset TOK
    W="$(printf '%s' "$RESP" | grep -o '"five_hour"[[:space:]]*:[[:space:]]*{[^}]*}' | head -n 1)"
    P="$(printf '%s' "$W" | sed -nE 's/.*"utilization"[[:space:]]*:[[:space:]]*([0-9.]+).*/\1/p')"
    R="$(printf '%s' "$W" | sed -nE 's/.*"resets_at"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p')"
    R="$(date -d "$R" +%s 2>/dev/null)"
    if [ -n "$P" ] && [ -n "$R" ]; then
      printf 'QUOTA_PCT=%s\nQUOTA_RESETS=%s\nQUOTA_UPDATED=%s\nQUOTA_SRC=endpoint\n' "${P%%.*}" "$R" "$NOW" \
        > "$CACHE.$$" && mv -f "$CACHE.$$" "$CACHE"
    fi
  fi
  rmdir "$STATE/.fetch-lock" 2>/dev/null
}

load
if [ $((NOW - ${QUOTA_UPDATED:-0})) -ge $FETCH_EVERY ]; then fetch; load; fi
[ -n "$QUOTA_PCT" ] && [ -n "$QUOTA_RESETS" ] || exit 0
[ $((NOW - ${QUOTA_UPDATED:-0})) -lt $STALE ] || exit 0        # stale
[ "$NOW" -lt "$QUOTA_RESETS" ] || exit 0                         # window already reset
TIER=0; [ "$QUOTA_PCT" -ge "$AT1" ] && TIER=1; [ "$QUOTA_PCT" -ge "$AT2" ] && TIER=2
[ "$TIER" = 0 ] && exit 0

SID="$(json_str session_id)"; SID="${SID:-nosession}"
mkdir -p "$STATE" 2>/dev/null
KEY="$STATE/$SID-$QUOTA_RESETS"                                  # markers reset with the window
WHEN="$(date -d "@$QUOTA_RESETS" +%H:%M 2>/dev/null || date -r "$QUOTA_RESETS" +%H:%M 2>/dev/null)"

if [ -f "$KEY-$TIER" ]; then
  # Already told. Backstop: if a session keeps working long after the final notice, end its turn once.
  [ "$TIER" = 2 ] && [ "$HOOK" = post ] && [ "$BACKSTOP" -gt 0 ] && [ ! -f "$KEY-stopped" ] || exit 0
  N=$(( $(cat "$KEY-2" 2>/dev/null || echo 0) + 1 )); echo "$N" > "$KEY-2"
  [ "$N" -gt "$BACKSTOP" ] || exit 0
  : > "$KEY-stopped"
  printf '{"continue":false,"stopReason":"%s"}\n' \
    "$(esc "quota-handoff: ${QUOTA_PCT}% of the 5-hour limit used; handoff written. Resume in a new session after $WHEN.")"
  exit 0
fi
[ "$HOOK" = stop ] && json_true stop_hook_active && exit 0      # never block a stop twice in a row

echo 0 > "$KEY-$TIER"; [ "$TIER" = 2 ] && echo 0 > "$KEY-1"     # 95% first: skip the 90% notice
if [ "$TIER" = 1 ]; then
  MSG="[quota-handoff] Claude plan usage is at ${QUOTA_PCT}% of the 5-hour limit (resets $WHEN). Before anything else, write a handoff so a new session can take over: update $PLAN with Now = what is in progress, each with the exact next action and the files it touches; half-done edits, uncommitted files and anything currently broken; Next = what remains, in order. If the Write or Edit tool refuses that path (worktree), write it with Bash. Then wind down: finish only the step you are in, start no new work, leave the code in a consistent state (or say in the plan what is broken), and end your turn with a two-line summary for the user."
else
  MSG="[quota-handoff] Claude plan usage is at ${QUOTA_PCT}% of the 5-hour limit (resets $WHEN); it is nearly used up. Update the handoff in $PLAN with anything that changed since you last wrote it (write it with Bash if the Write tool refuses the path), then stop: do not start or continue other work, and end your turn with one line saying the handoff is saved."
fi

case "$HOOK" in
  post)   printf '{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"%s"}}\n' "$(esc "$MSG")" ;;
  prompt) printf '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"%s"}}\n' "$(esc "$MSG")" ;;
  stop)   printf '{"decision":"block","reason":"%s"}\n' "$(esc "$MSG")" ;;
esac
exit 0
