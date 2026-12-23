#!/usr/bin/env bash
# plan-keeper hook dispatcher for Claude Code (macOS, Linux, Windows Git Bash).
# Usage: plan-hook.sh <session-start|prompt|stop|stop-llm>
# Needs only bash + sed/awk/grep. No jq/python/node.
# Shares one canonical plan location across all agents (Claude Code, Antigravity, Codex, Cursor): .agents/PLAN.md.

HOOK="$1"
ROOT="${CLAUDE_PROJECT_DIR:-$PWD}"
ROOT="${ROOT//\\//}"                      # Windows backslashes -> forward slashes

INPUT=""
if [ ! -t 0 ]; then INPUT="$(cat)"; fi

json_true() { printf '%s' "$INPUT" | grep -Eq "\"$1\"[[:space:]]*:[[:space:]]*true"; }

# json_str KEY [JSON]: decoded value of string field KEY (single-line JSON; default $INPUT).
json_str() {
  printf '%s' "${2-$INPUT}" \
  | sed -nE 's/.*"'"$1"'"[[:space:]]*:[[:space:]]*"(([^"\\]|\\.)*)".*/\1/p' | head -n 1 \
  | awk '{ gsub(/\\\\/, "\001"); gsub(/\\r/, ""); gsub(/\\n/, "\n"); gsub(/\\t/, " "); gsub(/\\"/, "\""); gsub(/\001/, "\\"); print }'
}

# WT = the session's own git top level (hook "cwd"; may be a linked worktree), MAIN = the main checkout.
# Each worktree keeps its own .agents/PLAN.md; DECISIONS.md and HISTORY.md are shared (linked into the
# worktree's .agents/ by link-agent-files.sh, else read from the main checkout's .agents/).
WT="$(json_str cwd)"; WT="${WT//\\//}"
WT="$(git -C "${WT:-$ROOT}" rev-parse --show-toplevel 2>/dev/null)"
[ -n "$WT" ] || WT="$ROOT"
MAIN="$WT"
_common="$(git -C "$WT" rev-parse --git-common-dir 2>/dev/null)"; _common="${_common//\\//}"
case "$_common" in "" | /* | ?:*) ;; *) _common="$WT/$_common" ;; esac
[ "${_common##*/}" = .git ] && MAIN="${_common%/.git}"

# Always use .agents/; auto-migrate legacy .claude/ plan files if present (never overwrite).
DIR="$WT/.agents"; REL=".agents"
LEGACY_DIR="$WT/.claude"
if [ -e "$LEGACY_DIR/PLAN.md" ] || [ -e "$LEGACY_DIR/DECISIONS.md" ] || [ -e "$LEGACY_DIR/HISTORY.md" ]; then
  mkdir -p "$DIR"
  for _f in PLAN.md DECISIONS.md HISTORY.md .history-archive.md plan-archive .PLAN.md.bak .last-ask .last-prompt .turn .turn-start .plan-pending .plan-agy.log; do
    if [ -e "$LEGACY_DIR/$_f" ] && [ ! -e "$DIR/$_f" ]; then
      mv "$LEGACY_DIR/$_f" "$DIR/$_f" 2>/dev/null || true
    fi
  done
fi

# shared NAME: the worktree's .agents/NAME if present (or not in a linked worktree), else the main checkout's.
shared() { if [ -e "$DIR/$1" ] || [ "$MAIN" = "$WT" ]; then printf '%s' "$DIR/$1"; else printf '%s' "$MAIN/.agents/$1"; fi; }
SID="$(json_str session_id | tr -cd 'A-Za-z0-9_.-' | cut -c1-64)"
PLAN="$DIR/PLAN.md"
DEC="$(shared DECISIONS.md)"              # decisions still waiting on the user
DREL="$REL/DECISIONS.md"; [ "$DEC" = "$DIR/DECISIONS.md" ] || DREL="$DEC"
LASTASK="$DIR/.last-ask${SID:+-$SID}"     # questions from latest reply (per session)
LEGACY_LASTASK="$DIR/.last-ask"
TURN="$DIR/.turn"                         # per-prompt id, only with the optional Ollama classifier
TSTATE="$DIR/.turn-start${SID:+-$SID}"    # git fingerprint when the prompt was sent (per session)
HIST="$(shared HISTORY.md)"               # timeline, one line per working turn; never loaded at session start
MAX_LINES=150
PLAN_LIMIT=60                             # warn at session start when PLAN.md is longer
HIST_MAX=150; HIST_KEEP=100               # HISTORY.md over HIST_MAX lines: older lines move to .history-archive.md

real_path() {
  local p="$1" d b
  if command -v realpath >/dev/null 2>&1; then realpath "$p" 2>/dev/null && return 0; fi
  if command -v readlink >/dev/null 2>&1; then readlink -f "$p" 2>/dev/null && return 0; fi
  d="$(cd "$(dirname "$p")" 2>/dev/null && pwd -P)" || d="$(dirname "$p")"
  b="$(basename "$p")"
  printf '%s/%s\n' "$d" "$b"
}

# write_asks TEXT: atomically replace .last-ask (stop and stop-llm may race).
write_asks() { mkdir -p "$DIR" && printf '%s\n' "$1" > "$LASTASK.tmp.$$" && mv -f "$LASTASK.tmp.$$" "$LASTASK"; }

# print_plan: PLAN.md with the Log section cut to its first 2 entries (140 chars each) + a count line.
print_plan() {
  awk '
    function flush() { if (n > 2) print "- ... (+" (n - 2) " older log entries in .agents/PLAN.md)"; n = 0 }
    { l = $0; sub(/\r$/, "", l) }
    l ~ /^## / { if (inlog) flush(); inlog = (l ~ /^## Log/); print l; next }
    inlog && l ~ /^- / { n++; if (n <= 2) { if (length(l) > 140) l = substr(l, 1, 137) "..."; print l }; next }
    inlog && n > 2 { next }
    { print l }
    END { if (inlog) flush() }
  ' "$PLAN" | head -n "$MAX_LINES"
}

in_git() { git -C "$WT" rev-parse --is-inside-work-tree >/dev/null 2>&1; }
# Checksum of uncommitted changes outside plan/state files. One git call per prompt and per stop.
# HEAD is included, so a turn that only commits (clean tree before and after) still counts as work.
fingerprint() {
  {
    git -C "$WT" rev-parse HEAD
    git -C "$WT" status --porcelain -- . ':!.claude' ':!.agents/PLAN.md' ':!.agents/DECISIONS.md' ':!.agents/HISTORY.md' ':!.agents/plan-archive' ':!.agents/.*'
    git -C "$WT" diff -- . ':!.claude' ':!.agents/PLAN.md' ':!.agents/DECISIONS.md' ':!.agents/HISTORY.md' ':!.agents/plan-archive' ':!.agents/.*'
  } 2>/dev/null | cksum
}
work_done() { [ -f "$TSTATE" ] && in_git && [ "$(fingerprint)" != "$(cat "$TSTATE")" ]; }
plan_touched() { [ -f "$PLAN" ] && [ -f "$TSTATE" ] && [ "$PLAN" -nt "$TSTATE" ]; }

# Print the questions in the last reply, one per line (max 5).
# 1) lines starting with "DECIDE:" (explicit marker), else
# 2) the last prose line, if it ends with "?", with the line before it as context.
extract_asks() {
  json_str last_assistant_message \
  | awk '
      /^[[:space:]]*```/ { code = !code; next }          # skip code blocks
      code { next }
      { line = $0; gsub(/^[[:space:]>*_#-]+|[[:space:]*_]+$/, "", line) }
      line == "" { next }
      line ~ /^DECIDE:/ { sub(/^DECIDE:[*_ ]*/, "", line); if (n < 5 && length(line) < 600) marked[++n] = line; next }
      { prev = last; last = line }
      END {
        if (n > 0) { for (i = 1; i <= n; i++) print marked[i] }
        else if (last ~ /\?[^A-Za-z0-9.!]*$/ && length(last) < 400) {
          if (prev != "" && prev !~ /\?[^A-Za-z0-9.!]*$/) last = last " -- context: " substr(prev, 1, 300)
          print last
        }
      }'
}

case "$HOOK" in
  session-start)
    SRC="$(printf '%s' "$INPUT" | grep -oE '"source"[[:space:]]*:[[:space:]]*"[a-z]+"' | grep -oE '[a-z]+"$' | tr -d '"')"
    # New session / clear with questions never followed by a prompt -> the user forgot them.
    if [ "$SRC" = "startup" ] || [ "$SRC" = "clear" ]; then
      for _la in "$DIR/.last-ask" "$DIR"/.last-ask-*; do
        case "$_la" in
          *.tmp.*) continue ;;
          */.last-ask-*) [ -n "$(find "$_la" -maxdepth 0 -mmin -30 2>/dev/null)" ] && continue ;;
        esac
        [ -s "$_la" ] || continue
        mkdir -p "$DIR"
        [ -f "$DEC" ] || printf '# Decisions waiting on you\n' > "$DEC"
        TODAY="$(date +%Y-%m-%d)"
        while IFS= read -r q; do
          # exact-match dedupe on the question text (ignores the date prefix)
          [ -n "$q" ] && ! Q="$q" awk '{ sub(/^- [0-9-]+: /, "") } $0 == ENVIRON["Q"] { f = 1 } END { exit !f }' "$DEC" \
            && printf -- '- %s: %s\n' "$TODAY" "$q" >> "$DEC"
        done < "$_la"
        rm -f "$_la"
      done
    fi

    if [ -f "$PLAN" ]; then
      echo "[plan-keeper] Saved plan from $REL/PLAN.md. Resume from 'Now' unless the user asks for something else."
      print_plan
      N="$(wc -l < "$PLAN" | tr -d ' ')"
      [ "$N" -gt "$PLAN_LIMIT" ] && echo "[plan-keeper] PLAN.md is $N lines (limit $PLAN_LIMIT). Before other work, compact it in one edit per the plan-writing-rules skill: delete finished items, merge related ones, Log = last 5 lines, Notes = durable facts only."
      [ -f "$LEGACY_DIR/PLAN.md" ] && echo "[plan-keeper] Legacy .claude/PLAN.md also exists alongside $REL/PLAN.md — merge any unique items into $REL/PLAN.md and move .claude/PLAN.md to the Recycle Bin/trash."
    else
      for f in task_plan.md progress.md findings.md PLAN.md PROGRESS.md TODO.md TASKS.md HANDOFF.md .planning memory/PLAN.md "$WT"/docs/*[Pp]lan*.md; do
        f="${f#"$WT/"}"
        if [ -e "$WT/$f" ]; then
          echo "[plan-keeper] Found old plan/progress docs (e.g. $f) but no $REL/PLAN.md. Tell the user they can run /agent-workflow:import-old-plan-docs to convert them."
          break
        fi
      done
    fi

    # Rotate HISTORY.md (never loaded, but sessions append to it): keep the header and the newest lines.
    # Resolve symlinks first (so worktree links stay links and archives live in the main checkout),
    # lock beside the real file (stale after 60 s), and use a per-process temp file.
    if [ -f "$HIST" ]; then
      REAL_HIST="$(real_path "$HIST")"
      HIST_DIR="$(dirname "$REAL_HIST")"
      HIST_LOCK="$HIST_DIR/.history-rotate.lock"
      if [ -d "$HIST_LOCK" ] && [ -n "$(find "$HIST_LOCK" -maxdepth 0 -mmin +1 2>/dev/null)" ]; then
        rmdir "$HIST_LOCK" 2>/dev/null || true
      fi
      if mkdir "$HIST_LOCK" 2>/dev/null; then
        TOTAL_N="$(wc -l < "$REAL_HIST" | tr -d ' ')"
        if [ "${TOTAL_N:-0}" -gt "$HIST_MAX" ]; then
          FIRST_LINE="$(head -n 1 "$REAL_HIST")"
          HTMP="$REAL_HIST.tmp.$$"
          if [ "${FIRST_LINE#\# }" != "$FIRST_LINE" ]; then
            BODY_N="$((TOTAL_N - 1))"
            if [ "$BODY_N" -gt "$HIST_KEEP" ]; then
              tail -n +2 "$REAL_HIST" | head -n "$((BODY_N - HIST_KEEP))" >> "$HIST_DIR/.history-archive.md" \
                && { printf '%s\n' "$FIRST_LINE"; tail -n "$HIST_KEEP" "$REAL_HIST"; } > "$HTMP" \
                && mv -f "$HTMP" "$REAL_HIST"
            fi
          elif [ "$TOTAL_N" -gt "$HIST_KEEP" ]; then
            head -n "$((TOTAL_N - HIST_KEEP))" "$REAL_HIST" >> "$HIST_DIR/.history-archive.md" \
              && tail -n "$HIST_KEEP" "$REAL_HIST" > "$HTMP" \
              && mv -f "$HTMP" "$REAL_HIST"
          fi
          rm -f "$HTMP" 2>/dev/null || true
        fi
        rmdir "$HIST_LOCK" 2>/dev/null || true
      fi
    fi

    if [ -f "$DEC" ] && grep -q '^- ' "$DEC"; then
      echo "[plan-keeper] Decisions still waiting on the user ($DREL):"
      grep '^- ' "$DEC" | head -n 20
      echo "Mention these in one short line at the start of your first reply. When the user settles one, delete its line from $DREL."
    fi
    [ "$WT" != "$MAIN" ] && echo "[plan-keeper] Worktree: this checkout's plan is $REL/PLAN.md; DECISIONS.md and HISTORY.md are shared with $MAIN."
    # Per-session baselines and (on startup/clear, after copying) leftover ask files from old sessions.
    find "$DIR" -maxdepth 1 -name '.turn-start-*' -mtime +2 -exec rm -f {} + 2>/dev/null
    if [ "$SRC" = "startup" ] || [ "$SRC" = "clear" ]; then
      find "$DIR" -maxdepth 1 -name '.last-ask-*' ! -name '*.tmp.*' -mtime +2 -exec rm -f {} + 2>/dev/null
    fi
    echo "[plan-keeper] Put each question for the user on its own line starting 'DECIDE: '. Write it self-contained for a future session: name the feature/file, what prompted it, and the options."
    ;;

  prompt)
    echo "[plan-keeper] Multi-step? Update .agents/PLAN.md first."
    in_git && { mkdir -p "$DIR"; fingerprint > "$TSTATE"; }
    # Only when the previous reply asked something (~40 tokens, otherwise 0).
    _ask_src=""
    if [ -s "$LASTASK" ]; then _ask_src="$LASTASK"
    elif [ "$LASTASK" != "$LEGACY_LASTASK" ] && [ -s "$LEGACY_LASTASK" ]; then _ask_src="$LEGACY_LASTASK"; fi
    if [ -n "$_ask_src" ]; then
      echo "[plan-keeper] Your previous reply asked the user:"
      sed 's/^/- /' "$_ask_src"
      echo "Any this message leaves unsettled: append to $DREL as '- YYYY-MM-DD: q -- context: <feature/file it concerns, what prompted it, options>'. A future session sees only that line, so it must make sense on its own."
      rm -f "$_ask_src"
    fi
    # New turn: tells a still-running stop-llm that its result is stale.
    [ -n "${PLAN_KEEPER_OLLAMA_MODEL:-}" ] && [ -d "$DIR" ] && printf '%s-%s\n' "$(date +%s)" "$$" > "$TURN"
    ;;

  stop-llm)
    # Optional, runs as an async hook (never blocks the agent). Only when PLAN_KEEPER_OLLAMA_MODEL is set
    # and the reply has no DECIDE: lines: a local Ollama model replaces the regex guess in .last-ask.
    [ -n "${PLAN_KEEPER_OLLAMA_MODEL:-}" ] || exit 0
    json_true stop_hook_active && exit 0
    command -v curl >/dev/null 2>&1 || exit 0
    MSG="$(json_str last_assistant_message | awk '/^[[:space:]]*```/ { c = !c; next } !c')"
    [ -n "$MSG" ] || exit 0
    printf '%s\n' "$MSG" | grep -q '^[[:space:]>*_#-]*DECIDE:' && exit 0
    OURL="${PLAN_KEEPER_OLLAMA_URL:-http://localhost:11434}"
    # Share the model with other tools (e.g. lm-on): only use it if already loaded, unless PLAN_KEEPER_OLLAMA_LOAD=1.
    if [ "${PLAN_KEEPER_OLLAMA_LOAD:-0}" != 1 ]; then
      curl -s -m 2 "$OURL/api/ps" | grep -qF "\"name\":\"$PLAN_KEEPER_OLLAMA_MODEL\"" || exit 0
    fi
    T0="$(cat "$TURN" 2>/dev/null)"
    MSG="$(printf '%s' "$MSG" | tail -c 3000)"
    esc() { sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e 's/[[:cntrl:]]/ /g' | awk 'BEGIN { ORS = "" } NR > 1 { print "\\n" } { print }'; }
    use_systemone=0
    case "$PLAN_KEEPER_OLLAMA_MODEL" in nimble|nimble:*) use_systemone=1 ;; esac
    if [ "$use_systemone" = 0 ]; then
      PROMPT="Below is an AI coding assistant's reply to its user. List every question in it that asks the user to decide, choose, confirm or answer something before work can continue. Rhetorical questions and questions the assistant answers itself do not count. Output one question per line, at most 5, each understandable by someone who never saw the reply: name the feature or file it concerns and the options offered. If there are none, output exactly NONE. No other text.

REPLY:
$MSG"
      BODY="{\"model\":\"$(printf '%s' "$PLAN_KEEPER_OLLAMA_MODEL" | esc)\",\"prompt\":\"$(printf '%s' "$PROMPT" | esc)\",\"stream\":false,\"think\":false,\"keep_alive\":\"${LOCAL_MODEL_KEEP_ALIVE:-10m}\",\"options\":{\"temperature\":0,\"num_predict\":200}}"
      RESP="$(printf '%s' "$BODY" | curl -s -m "${PLAN_KEEPER_OLLAMA_TIMEOUT:-60}" -H 'Content-Type: application/json' \
        --data-binary @- "$OURL/api/generate" | tr -d '\n')"
      if printf '%s' "$RESP" | grep -q 'does not support generate'; then
        use_systemone=1
      else
        printf '%s' "$RESP" | grep -q '"response"' || exit 0          # Ollama down or error: keep regex result
        ASKS="$(json_str response "$RESP" | awk '
          /<think>/ { t = 1 } t { if (/<\/think>/) t = 0; next }
          { sub(/^[[:space:]]*([-*>]|[0-9]+[.)])?[[:space:]]*/, ""); sub(/[[:space:]]+$/, "") }
          $0 == "" || toupper($0) ~ /^NONE[.]?$/ { next }
          n < 5 && length($0) < 600 { print; n++ }')"
        [ "$(cat "$TURN" 2>/dev/null)" = "$T0" ] || exit 0           # user already replied: stale
        if [ -n "$ASKS" ]; then write_asks "$ASKS"; else rm -f "$LASTASK"; fi
        exit 0
      fi
    fi
    # Decision models (e.g. nimble:latest) only support /v1/systemone, not /api/generate.
    S_BODY="{\"model\":\"$(printf '%s' "$PLAN_KEEPER_OLLAMA_MODEL" | esc)\",\"keep_alive\":\"${LOCAL_MODEL_KEEP_ALIVE:-10m}\",\"state\":\"$(printf '%s' "$MSG" | esc)\",\"questions\":{\"a\":{\"type\":\"noul\",\"instructions\":\"Does this AI assistant reply ask the user to decide, choose, confirm, or answer a blocking question before work can continue? Rhetorical questions and self-answered questions do not count.\"}}}"
    S_RESP="$(printf '%s' "$S_BODY" | curl -s -m "${PLAN_KEEPER_OLLAMA_TIMEOUT:-30}" -H 'Content-Type: application/json' \
      --data-binary @- "$OURL/v1/systemone" | tr -d '\n')"
    NOUL="$(printf '%s' "$S_RESP" | sed -nE 's/.*"noul"[[:space:]]*:[[:space:]]*([0-9]+(\.[0-9]+)?).*/\1/p' | head -n 1)"
    [ -n "$NOUL" ] || exit 0
    [ "$(cat "$TURN" 2>/dev/null)" = "$T0" ] || exit 0               # user already replied: stale
    if awk -v p="$NOUL" 'BEGIN { exit !(p < 0.5) }'; then
      rm -f "$LASTASK"
    elif [ ! -s "$LASTASK" ]; then
      ASKS="$(printf '%s\n' "$MSG" | awk '
        { line = $0; gsub(/^[[:space:]>*_#-]+|[[:space:]*_]+$/, "", line) }
        line == "" { next }
        { last = line }
        line ~ /\?/ && length(line) < 400 && n < 5 { qs[++n] = line }
        END {
          if (n > 0) { for (i = 1; i <= n; i++) print qs[i] }
          else if (last != "" && length(last) < 400) print last
        }')"
      [ -n "$ASKS" ] && write_asks "$ASKS"
    fi
    ;;

  stop)
    ACTIVE=0; json_true stop_hook_active && ACTIVE=1

    # Record questions from this reply (skip the forced follow-up turn so they aren't overwritten).
    if [ "$ACTIVE" = 0 ]; then
      ASKS="$(extract_asks)"
      if [ -n "$ASKS" ]; then write_asks "$ASKS"; else rm -f "$LASTASK"; fi
    fi

    # Once per working turn, update the plan itself (one short follow-up edit).
    [ "$ACTIVE" = 1 ] && exit 0            # never block twice in a row
    [ -f "$PLAN" ] || exit 0
    work_done || exit 0
    plan_touched && exit 0
    PLAN_ESC="$(printf '%s' "$PLAN" | sed 's/\\/\\\\/g; s/"/\\"/g')"
    HIST_ESC="$(printf '%s' "$HIST" | sed 's/\\/\\\\/g; s/"/\\"/g')"
    printf '%s\n' '{"decision":"block","reason":"plan-keeper: files changed but '"$PLAN_ESC"' not updated. In ONE edit per plan-writing-rules: drop finished items (one-line Log summary, keep 5; shell-append each to '"$HIST_ESC"' unread), set Now/Next, merge duplicates. Then stop."}'
    ;;
esac
exit 0
