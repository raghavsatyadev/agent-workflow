#!/usr/bin/env bash
# plan-keeper quota handoff (macOS, Linux, Windows Git Bash).
# Usage: quota-hook.sh <post|prompt|stop>   (PostToolUse, UserPromptSubmit, Stop)
# When the 5-hour plan limit passes PLAN_KEEPER_QUOTA_HANDOFF (90%) and again PLAN_KEEPER_QUOTA_FINAL
# (95%), each working session is told once to write its handoff to PLAN.md and wind down cleanly.
# Quota comes from ~/.claude/quota.env (written by quota-statusline.sh); when that is stale, from the
# /api/oauth/usage endpoint with the CLI's stored token, at most every 5 minutes across all sessions,
# and only while that token is unexpired (it is never refreshed here). In desktop sessions (no status
# line, no fresh token) one working session at a time is asked, at most every 10 minutes, to call the
# app's get_usage tool and save the result with: quota-hook.sh save <percentUsed> <resetsAt>.
# Needs bash + sed/grep (+ curl).

HOOK="$1"
ROOT="${CLAUDE_PROJECT_DIR:-$PWD}"; ROOT="${ROOT//\\//}"
DIR="$ROOT/.agents"
if [ -e "$ROOT/.claude/PLAN.md" ] && [ ! -e "$DIR/PLAN.md" ]; then
  mkdir -p "$DIR" 2>/dev/null
  for _f in PLAN.md DECISIONS.md HISTORY.md .history-archive.md plan-archive .PLAN.md.bak .last-ask .last-prompt .turn .turn-start .plan-pending .plan-agy.log; do
    [ -e "$ROOT/.claude/$_f" ] && [ ! -e "$DIR/$_f" ] && mv "$ROOT/.claude/$_f" "$DIR/$_f" 2>/dev/null || true
  done
fi
PLAN="$DIR/PLAN.md"
if [ -f "$HOME/.plan-keeper.env" ]; then
  while IFS='=' read -r _k _v; do
    case "$_k" in
      PLAN_KEEPER_QUOTA_HANDOFF) [ -z "${PLAN_KEEPER_QUOTA_HANDOFF:-}" ] && PLAN_KEEPER_QUOTA_HANDOFF="$_v" ;;
      PLAN_KEEPER_QUOTA_FINAL)   [ -z "${PLAN_KEEPER_QUOTA_FINAL:-}" ]   && PLAN_KEEPER_QUOTA_FINAL="$_v" ;;
      PLAN_KEEPER_QUOTA_ASK)     [ -z "${PLAN_KEEPER_QUOTA_ASK:-}" ]     && PLAN_KEEPER_QUOTA_ASK="$_v" ;;
    esac
  done < "$HOME/.plan-keeper.env"
fi
CACHE="${PLAN_KEEPER_QUOTA_FILE:-$HOME/.claude/quota.env}"
STATE="$HOME/.claude/quota-handoff"
CREDS="$HOME/.claude/.credentials.json"
AT1="${PLAN_KEEPER_QUOTA_HANDOFF:-90}"
AT2="${PLAN_KEEPER_QUOTA_FINAL:-95}"
BACKSTOP="${PLAN_KEEPER_QUOTA_BACKSTOP:-15}"   # tool calls allowed after the final notice; 0 = never force a stop
STALE=600                                      # ignore quota data older than this (seconds)
FETCH_EVERY=300                                # endpoint fallback: at most once per this many seconds
ASK_EVERY=600                                  # get_usage request: at most once per this many seconds
NOW="$(date +%s)"
SELF="$(cd "$(dirname "$0")" && { pwd -W 2>/dev/null || pwd; })/quota-hook.sh"

[ "${PLAN_KEEPER_QUOTA:-1}" = 0 ] && exit 0

to_epoch() { case "$1" in ''|*[!0-9]*) date -d "$1" +%s 2>/dev/null   || date -j -u -f '%Y-%m-%dT%H:%M:%S' "${1%%.*}" +%s 2>/dev/null ;; *) echo "$1" ;; esac; }

# save <percentUsed> <resetsAt>: run by a session after get_usage (ISO time or epoch seconds).
if [ "$HOOK" = save ]; then
  P="${2%%.*}"; R="$(to_epoch "$3")"
  case "$P" in ''|*[!0-9]*) echo "usage: quota-hook.sh save <percentUsed> <resetsAt>" >&2; exit 1 ;; esac
  [ -n "$R" ] || { echo "quota-hook.sh: cannot read resetsAt '$3'" >&2; exit 1; }
  mkdir -p "$(dirname "$CACHE")" 2>/dev/null
  printf 'QUOTA_PCT=%s
QUOTA_RESETS=%s
QUOTA_UPDATED=%s
QUOTA_SRC=get_usage
' "$P" "$R" "$NOW"     > "$CACHE.$$" && mv -f "$CACHE.$$" "$CACHE" && echo "quota saved: $P%"
  exit 0
fi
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

emit() { case "$HOOK" in
  post)   printf '{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"%s"}}
' "$(esc "$1")" ;;
  prompt) printf '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"%s"}}
' "$(esc "$1")" ;;
  stop)   printf '{"decision":"block","reason":"%s"}
' "$(esc "$1")" ;;
esac; }

# No fresh data: ask this session (one at a time, every ASK_EVERY s) to read the app's usage card.
ask() {
  A="${PLAN_KEEPER_QUOTA_ASK:-auto}"
  [ "$A" = auto ] && { [ "$CLAUDE_CODE_ENTRYPOINT" = claude-desktop ] && A=1 || A=0; }
  [ "$A" = 1 ] && { [ "$HOOK" = post ] || [ "$HOOK" = prompt ]; } || return
  mkdir -p "$STATE" 2>/dev/null
  [ -f "$STATE/.ask-at" ] && [ $((NOW - $(cat "$STATE/.ask-at" 2>/dev/null || echo 0))) -lt $ASK_EVERY ] && return
  mkdir "$STATE/.ask-lock" 2>/dev/null || return                # another session is being asked
  echo "$NOW" > "$STATE/.ask-at"; rmdir "$STATE/.ask-lock" 2>/dev/null
  emit "[quota-check] plan-keeper needs the account's 5-hour plan usage. Call the mcp__ccd_session_mgmt__get_usage tool (load it with ToolSearch \"select:mcp__ccd_session_mgmt__get_usage\" if it is deferred), then run with Bash: bash \"$SELF\" save <percentUsed> <resetsAt>, using the \"5-hour limit\" window (for example: bash \"$SELF\" save 35 2026-11-29T03:50:00.246Z). Do it once, do not mention it to the user, and continue your task."
}

load
if [ $((NOW - ${QUOTA_UPDATED:-0})) -ge $FETCH_EVERY ]; then fetch; load; fi
if [ -z "$QUOTA_PCT" ] || [ -z "$QUOTA_RESETS" ] || [ $((NOW - ${QUOTA_UPDATED:-0})) -ge $STALE ]   || [ "$NOW" -ge "$QUOTA_RESETS" ]; then ask; exit 0; fi        # missing, stale or window reset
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
  MSG="[quota-handoff] Claude plan usage is at ${QUOTA_PCT}% of the 5-hour limit (resets $WHEN). Before anything else, write a handoff so a new session can take over: update $PLAN with Now = what is in progress, each with the exact next action and the files it touches; half-done edits, uncommitted files and anything currently broken; Next = what remains, in order. Follow the plan-writing-rules: keep PLAN.md under 60 lines (Now items carry the resume state; no extra sections); append one line per finished item to ${PLAN%/PLAN.md}/HISTORY.md with a shell append, without reading it; put only open questions in ${PLAN%/PLAN.md}/DECISIONS.md and delete settled ones. If the Write or Edit tool refuses that path (worktree), write it with Bash. Then wind down: finish only the step you are in, start no new work, leave the code in a consistent state (or say in the plan what is broken), and end your turn with a two-line summary for the user."
else
  MSG="[quota-handoff] Claude plan usage is at ${QUOTA_PCT}% of the 5-hour limit (resets $WHEN); it is nearly used up. Update the handoff in $PLAN with anything that changed since you last wrote it (write it with Bash if the Write tool refuses the path), then stop: do not start or continue other work, and end your turn with one line saying the handoff is saved."
fi

emit "$MSG"
exit 0
