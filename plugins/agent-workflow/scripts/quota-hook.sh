#!/usr/bin/env bash
# plan-keeper quota handoff (macOS, Linux, Windows Git Bash).
# Usage: quota-hook.sh <post|prompt|stop>   (PostToolUse, UserPromptSubmit, Stop)
# When the 5-hour plan limit passes PLAN_KEEPER_QUOTA_HANDOFF (90%) and again PLAN_KEEPER_QUOTA_FINAL
# (95%), each working session is told once to write its handoff to PLAN.md and wind down cleanly.
# Quota comes from ~/.claude/quota.env (written by quota-statusline.sh or quota-statusline.ps1) and from
# T3 Code's local cache ~/.t3/caches/claudeAgent.json (passive file read; no network, no credentials).
# The fresher source wins; the 5-hour and weekly windows are both checked and the tighter one is used.
# In desktop sessions (no status line) one working session at a time is asked, at most every 10 minutes,
# to call the app's get_usage tool and save the result with: quota-hook.sh save <percentUsed> <resetsAt>.
# Needs bash + sed/grep.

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
      PLAN_KEEPER_QUOTA)         [ -z "${PLAN_KEEPER_QUOTA:-}" ]         && PLAN_KEEPER_QUOTA="$_v" ;;
    esac
  done <<EOF
$(tr -d '\r' < "$HOME/.plan-keeper.env")
EOF
fi
[ "${PLAN_KEEPER_QUOTA:-1}" = 0 ] && [ "$HOOK" != save ] && exit 0
# cross-delegate settings: quota pause off, or the Claude plan is not windowed -> no handoff.
CD_CFG="$HOME/.agents/cross-delegate.json"
if [ "$HOOK" != save ] && [ -f "$CD_CFG" ] && tr -d '\r\n' < "$CD_CFG" | grep -Eq '"pauseWithPlanKeeper"[[:space:]]*:[[:space:]]*false|"claudeAgent"[[:space:]]*:[[:space:]]*"(none|unlimited)"'; then
  exit 0
fi
CACHE="${PLAN_KEEPER_QUOTA_FILE:-$HOME/.claude/quota.env}"
STATE="$HOME/.claude/quota-handoff"
AT1="${PLAN_KEEPER_QUOTA_HANDOFF:-90}"
AT2="${PLAN_KEEPER_QUOTA_FINAL:-95}"
BACKSTOP="${PLAN_KEEPER_QUOTA_BACKSTOP:-15}"   # tool calls allowed after the final notice; 0 = never force a stop
STALE=900                                      # ignore quota data older than this (seconds)
T3CACHE="${T3_CACHES_DIR:-$HOME/.t3/caches}/claudeAgent.json"
if [ -z "${T3_CACHES_DIR:-}" ] && [ ! -f "$T3CACHE" ]; then
  for _d in \
    "$HOME/Library/Application Support/T3 Code/caches" \
    "$HOME/Library/Caches/T3 Code" \
    "$HOME/Library/Application Support/t3-code/caches" \
    "${APPDATA:-$HOME/AppData/Roaming}/T3 Code/caches" \
    "${APPDATA:-$HOME/AppData/Roaming}/t3-code/caches" \
    "${XDG_CONFIG_HOME:-$HOME/.config}/t3-code/caches" \
    "${XDG_CONFIG_HOME:-$HOME/.config}/T3 Code/caches" \
    "${XDG_CACHE_HOME:-$HOME/.cache}/T3 Code" \
    "${XDG_CACHE_HOME:-$HOME/.cache}/t3"; do
    if [ -f "$_d/claudeAgent.json" ]; then T3CACHE="$_d/claudeAgent.json"; break; fi
  done
fi
ASK_EVERY=600                                  # get_usage request: at most once per this many seconds
NOW="$(date +%s)"
SELF="$(cd "$(dirname "$0")" && { pwd -W 2>/dev/null || pwd; })/quota-hook.sh"

to_epoch() {
  case "$1" in
    '' | *[!0-9]*)
      if command -v node >/dev/null 2>&1; then
        local e
        e="$(node -e 'const t = Date.parse(process.argv[1]); if (t > 0) console.log(Math.floor(t / 1000));' "$1" 2>/dev/null || true)"
        [ -n "$e" ] && { echo "$e"; return 0; }
      fi
      local s="${1%%.*}"
      s="${s%Z}"
      date -d "$1" +%s 2>/dev/null || date -j -u -f '%Y-%m-%dT%H:%M:%S' "$s" +%s 2>/dev/null
      ;;
    *) echo "$1" ;;
  esac
}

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

# Prints "checkedAt|fiveHourUsed|fiveHourResets|weeklyUsed|weeklyResets" (epoch seconds, % rounded up) from the T3 cache.
t3_read() { local p="$T3CACHE"
  command -v cygpath >/dev/null 2>&1 && p="$(cygpath -w "$p")"   # Windows node.exe cannot read Git Bash /c/... paths
  node -e '
try {
  const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")), u = j.usageLimits || {};
  const t = Math.floor(Date.parse(u.checkedAt || j.checkedAt || "") / 1000);
  if (!(t > 0) || !Array.isArray(u.windows)) process.exit(0);
  const f = (id, kind) => { const w = u.windows.find((x) => x && (x.id === id || x.kind === kind) && typeof x.usedPercent === "number");
    return w ? [Math.ceil(w.usedPercent), Math.floor(Date.parse(w.resetsAt) / 1000) || ""] : ["", ""]; };
  const a = f("five_hour", "session"), b = f("seven_day", "weekly");
  console.log([t, a[0], a[1], b[0], b[1]].join("|"));
} catch {}' "$p" 2>/dev/null; }

# Loads both sources into P5/R5 (5-hour used %, reset epoch), PW/RW (weekly) and UPD (epoch of the reading); fresher source wins.
load() { QUOTA_PCT=""; QUOTA_RESETS=""; QUOTA_UPDATED=0; QUOTA_WEEK_PCT=""; QUOTA_WEEK_RESETS=""
  [ -f "$CACHE" ] && eval "$(tr -d '\r' < "$CACHE" | grep -E '^QUOTA_[A-Z_]*=[0-9A-Za-z_.:+-]*$')"
  P5="${QUOTA_PCT%%.*}"; R5="${QUOTA_RESETS%%.*}"; PW="${QUOTA_WEEK_PCT%%.*}"; RW="${QUOTA_WEEK_RESETS%%.*}"; UPD="${QUOTA_UPDATED:-0}"
  UPD="${UPD%$'\r'}"; case "$UPD" in ''|*[!0-9]*) UPD=0 ;; esac
  if [ -f "$T3CACHE" ] && command -v node >/dev/null 2>&1; then
    IFS='|' read -r T3U T3P5 T3R5 T3PW T3RW <<EOF
$(t3_read)
EOF
    case "$T3U" in ''|*[!0-9]*) ;; *) [ "$T3U" -gt "${UPD:-0}" ] && { UPD="$T3U"; P5="$T3P5"; R5="$T3R5"; PW="$T3PW"; RW="$T3RW"; } ;; esac
  fi
}

# consider <id> <label> <usedPct> <resetsEpoch>: keep the tightest non-expired window as WIN_*.
consider() {
  case "$3" in ''|*[!0-9]*) return ;; esac
  case "$4" in ''|*[!0-9]*) return ;; esac
  [ "$4" -gt "$NOW" ] || return
  [ -z "$WIN_ID" ] || [ "$3" -gt "$WIN_PCT" ] || return
  WIN_ID="$1"; WIN_LABEL="$2"; WIN_PCT="$3"; WIN_RESETS="$4"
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
  mkdir "$STATE/.ask-lock" 2>/dev/null || return                # another session is being asked
  # The recent-ask check runs under the lock, so two sessions cannot both pass it.
  if [ -f "$STATE/.ask-at" ] && [ $((NOW - $(cat "$STATE/.ask-at" 2>/dev/null || echo 0))) -lt $ASK_EVERY ]; then
    rmdir "$STATE/.ask-lock" 2>/dev/null; return
  fi
  echo "$NOW" > "$STATE/.ask-at"; rmdir "$STATE/.ask-lock" 2>/dev/null
  emit "[quota-check] plan-keeper needs the account's 5-hour plan usage. Call the mcp__ccd_session_mgmt__get_usage tool (load it with ToolSearch \"select:mcp__ccd_session_mgmt__get_usage\" if it is deferred), then run with Bash: bash \"$SELF\" save <percentUsed> <resetsAt>, using the \"5-hour limit\" window (for example: bash \"$SELF\" save 35 2026-11-29T03:50:00.246Z). Do it once, do not mention it to the user, and continue your task."
}

load
WIN_ID=""; WIN_LABEL=""; WIN_PCT=0; WIN_RESETS=0
case "$UPD" in ''|*[!0-9]*) UPD=0 ;; esac
if [ $((NOW - UPD)) -lt $STALE ]; then consider 5h 5-hour "$P5" "$R5"; consider 7d weekly "$PW" "$RW"; fi
[ -n "$WIN_ID" ] || { ask; exit 0; }                              # missing, stale or every window reset
TIER=0; [ "$WIN_PCT" -ge "$AT1" ] && TIER=1; [ "$WIN_PCT" -ge "$AT2" ] && TIER=2
[ "$TIER" = 0 ] && exit 0

SID="$(json_str session_id)"; SID="${SID:-nosession}"
mkdir -p "$STATE" 2>/dev/null
KEY="$STATE/$SID-$WIN_ID-$WIN_RESETS"                            # 5-hour and weekly tracked apart; markers reset with the window
FMT=%H:%M; [ "$WIN_ID" = 7d ] && FMT="%a %H:%M"
WHEN="$(date -d "@$WIN_RESETS" +"$FMT" 2>/dev/null || date -r "$WIN_RESETS" +"$FMT" 2>/dev/null)"

if [ -f "$KEY-$TIER" ]; then
  # Already told. Backstop: if a session keeps working long after the final notice, end its turn once.
  [ "$TIER" = 2 ] && [ "$HOOK" = post ] && [ "$BACKSTOP" -gt 0 ] && [ ! -f "$KEY-stopped" ] || exit 0
  N=$(( $(cat "$KEY-2" 2>/dev/null || echo 0) + 1 )); echo "$N" > "$KEY-2"
  [ "$N" -gt "$BACKSTOP" ] || exit 0
  : > "$KEY-stopped"
  printf '{"continue":false,"stopReason":"%s"}\n' \
    "$(esc "quota-handoff: ${WIN_PCT}% of the ${WIN_LABEL} limit used; handoff written. Resume in a new session after $WHEN.")"
  exit 0
fi
[ "$HOOK" = stop ] && json_true stop_hook_active && exit 0      # never block a stop twice in a row

echo 0 > "$KEY-$TIER"; [ "$TIER" = 2 ] && echo 0 > "$KEY-1"     # 95% first: skip the 90% notice
if [ "$TIER" = 1 ]; then
  MSG="[quota-handoff] Claude plan at ${WIN_PCT}% of the ${WIN_LABEL} limit (resets $WHEN). Write a handoff now per plan-writing-rules: in $PLAN set Now = in-progress items with exact next action and files, half-done or broken state; Next = what remains, in order. Shell-append finished items to HISTORY.md unread; only open questions in DECISIONS.md (use Bash if Write refuses the path). Then finish only the current step, start nothing new, and end with a two-line summary."
else
  MSG="[quota-handoff] Claude plan nearly used up (${WIN_PCT}% of ${WIN_LABEL}, resets $WHEN). Update the handoff in $PLAN with any changes (Bash if Write refuses), then stop and say in one line that it is saved."
fi

emit "$MSG"
exit 0
