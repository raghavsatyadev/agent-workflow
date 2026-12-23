#!/usr/bin/env bash
# Optional helper: ask a "System One" decision model one small question about some text.
#
# Sourced by the agent hooks (gradle-agent.sh, route-prompt.sh, check-done.sh) and by lm-ask.
# Every backend is OPTIONAL: when none is set up, reachable or sure, every function here fails
# quietly and the caller does nothing. Nothing here prints except answers.
#
# Backends, all on the same /v1/systemone API:
#   local  Nimble or Tev1 on Ollama (default Nimble) or Laya: free, on this PC.
#   jev    TypeSafe's hosted Jev: paid per input token, 32K-token state. Used ONLY when the caller
#          allows it (LOCAL_MODEL_ALLOW_JEV=1; the hooks never do) and a key exists. Main backend
#          jev (lm_backend): Jev first, the local model when Jev fails. Main backend local: Jev
#          only when the text is too long for the local model or no local model answers.
#
#   LM_BACKEND               main backend, local | jev; else the word in ~/.local-model/backend
#                       (lm-backend writes it), else local. LOCAL_MODEL_LOCAL=0 also means jev.
#   LOCAL_MODEL_HOOKS=0      turn every backend off
#   LOCAL_MODEL_URL          local backend, default http://127.0.0.1:11434 (Laya: http://127.0.0.1:8000)
#   LOCAL_MODEL_NAME        default nimble (tev1:4b, tev1:0.8b; Laya: laya)
#   LOCAL_MODEL_MAX_BYTES    local input budget, default 16000 (Tev1: 3600, Laya: 1800). Nimble refuses
#                       more than 8194 tokens and dense Gradle logs run ~2.4 bytes a token.
#   LOCAL_MODEL_KEEP_ALIVE   how long Ollama keeps the model loaded after a call, default 10m
#   LOCAL_MODEL_LOCAL=0      skip the local backend (Jev only)
#   JEV_API_KEY         TypeSafe API key (set but empty = none); else ~/.config/typesafe/api_key.
#   JEV_URL / JEV_MODEL default https://api.typesafe.ai / jev-latest
#   JEV_MAX_BYTES       Jev input budget, default 100000 (~28K tokens, under the 32K state limit)
#   LOCAL_MODEL_ALLOW_JEV    1 lets this call use Jev (lm-ask sets it); default 0
#   LOCAL_MODEL_ALLOW_CLOUD  1 lets this call use Gemini Decisions (lm-ask sets it; ALLOW_JEV=1 also
#                       does); default 0, so hooks never send text to the cloud
#
#   lm_ask <max_seconds> <questions_json>  < state_text
#       Prints the response JSON on one line and sets LM_USED (local|jev; only seen when
#       not called inside $(...), e.g. `lm_ask ... >file`). Returns 1
#       on any failure. The state is made ASCII-safe, JSON-escaped and cut to its TAIL (the end of
#       a log is where the failure is).
#   lm_get <response_json> <question_key> <field>
#       field = choice | confidence | noul | p   (p = probability of the chosen label)
#   lm_ge <number> <threshold>   true when number >= threshold
#
# Bash + curl + sed + awk + tr only (no jq, no python). CRLF-safe.

LOCAL_MODEL_URL="${LOCAL_MODEL_URL:-http://127.0.0.1:11434}"
# The console (cross-delegate) writes the decision model to ~/.local-model/model; use it unless the env var is set.
LOCAL_MODEL_NAME="${LOCAL_MODEL_NAME:-$(tr -d ' \r\n' 2>/dev/null <"${HOME}/.local-model/model")}"
LOCAL_MODEL_NAME="${LOCAL_MODEL_NAME:-nimble}"
# Local budget in bytes: Nimble's context (8194 tokens) binds first, ~4 bytes/token for Gradle
# logs, ~2.5 for path-heavy text. _lm_post retries smaller when the server says too many tokens.
LOCAL_MODEL_MAX_BYTES="${LOCAL_MODEL_MAX_BYTES:-16000}"
LOCAL_MODEL_KEEP_ALIVE="${LOCAL_MODEL_KEEP_ALIVE:-10m}"
JEV_URL="${JEV_URL:-https://api.typesafe.ai}"
JEV_MODEL="${JEV_MODEL:-jev-latest}"
JEV_MAX_BYTES="${JEV_MAX_BYTES:-100000}"
GEMINI_DECISIONS_URL="${GEMINI_DECISIONS_URL:-https://generativelanguage.googleapis.com/v1beta/decisions}"
GEMINI_DECISIONS_MODEL="${GEMINI_DECISIONS_MODEL:-gemini-decision-2}"
GEMINI_DECISIONS_MAX_BYTES="${GEMINI_DECISIONS_MAX_BYTES:-800000}"
GEMINI_OVERFLOW_BYTES="${GEMINI_OVERFLOW_BYTES:-$LOCAL_MODEL_MAX_BYTES}"
LM_USED=""

lm_enabled() {
  [ "${LOCAL_MODEL_HOOKS:-}" != "0" ] &&
    { [ "${LOCAL_MODEL_HOOKS:-}" = "1" ] || [ ! -f "${HOME}/.local-model/disabled" ]; } &&
    command -v curl >/dev/null 2>&1
}

# Main backend: local | jev.
lm_backend() {
  local b="${LM_BACKEND:-}"
  [ -n "$b" ] || b=$(tr -d ' \r\n' 2>/dev/null <"${HOME}/.local-model/backend")
  [ -n "$b" ] || { [ "${LOCAL_MODEL_LOCAL:-1}" = "0" ] && b=jev; }
  [ "$b" = "jev" ] && echo jev || echo local
}

_jev_key() {
  if [ -n "${JEV_API_KEY+x}" ]; then printf '%s' "$JEV_API_KEY" | tr -d ' \r\n'; return 0; fi
  local f="${HOME}/.config/typesafe/api_key"
  [ -s "$f" ] && tr -d ' \r\n' <"$f"
}

_gemini_key() {
  [ "${GEMINI_DECISIONS:-1}" = "0" ] && return 0
  if [ -n "${GEMINI_API_KEY+x}" ]; then printf '%s' "$GEMINI_API_KEY" | tr -d ' \r\n'; return 0; fi
  local f="${HOME}/.config/google/gemini_api_key"
  [ -s "$f" ] && tr -d ' \r\n' <"$f"
}

# stdin -> JSON string body (no surrounding quotes). CR is dropped, tabs become spaces, every
# other control byte and every non-ASCII byte becomes '?', then \ and " are escaped and lines
# are joined with \n.
_lm_escape() {
  LC_ALL=C tr -d '\r' | LC_ALL=C tr '\11' ' ' | LC_ALL=C tr -c '\12\40-\176' '?' \
    | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' \
    | awk 'NR > 1 { printf "%s", "\\" "n" } { printf "%s", $0 }'
}

# _lm_post <url> <model> <key or ""> <budget_bytes> <max_seconds> <questions> <raw_text>
_lm_post() {
  local url="$1" model="$2" key="$3" budget="$4" max_time="$5" questions="$6" raw="$7"
  local esc keep resp try n m ka=""
  budget=$((budget - ${#questions}))
  [ "$budget" -gt 1000 ] || return 1
  [ -z "$key" ] && ka=",\"keep_alive\":\"$LOCAL_MODEL_KEEP_ALIVE\""
  keep=$budget
  for try in 1 2 3; do
    # Keep the tail; shrink until the escaped text fits (escaping can only grow it).
    while :; do
      esc=$(printf '%s' "$raw" | tail -c "$keep" | _lm_escape)
      [ "${#esc}" -le "$budget" ] && break
      keep=$((keep * 3 / 4))
      [ "$keep" -gt 500 ] || return 1
    done
    resp=$(printf '{"model":"%s"%s,"state":"%s","questions":%s}' "$model" "$ka" "$esc" "$questions" \
      | curl -s --connect-timeout "${LOCAL_MODEL_CONNECT_TIMEOUT:-0.5}" -m "$max_time" \
          -H 'Content-Type: application/json' ${key:+-H "Authorization: Bearer $key"} \
          --data-binary @- "${url%/}/v1/systemone" 2>/dev/null) || return 1
    resp=$(printf '%s' "$resp" | tr -d '\r\n')
    case "$resp" in *'"answers"'*) printf '%s\n' "$resp"; return 0 ;; esac
    # Non-System-One Ollama chat model (e.g. qwen4): delegate to lm-client.mjs /api/chat JSON fallback.
    if [ -z "$key" ] && command -v node >/dev/null 2>&1; then
      case "$resp" in *'404'* | *'does not support'* | *'not found'*)
        local _dir; _dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
        command -v cygpath >/dev/null 2>&1 && _dir="$(cygpath -m "$_dir")"
        resp=$(printf '%s' "$raw" | tail -c "$keep" | LOCAL_MODEL_DIR="$_dir" LM_FB_URL="$url" LM_FB_MODEL="$model" LM_FB_BUDGET="$budget" LM_FB_MS="$((max_time * 1000))" LM_FB_Q="$questions" node --input-type=module -e '
          import fs from "node:fs"; import { pathToFileURL } from "node:url";
          const { post } = await import(pathToFileURL(process.env.LOCAL_MODEL_DIR + "/lm-client.mjs").href);
          const state = fs.readFileSync(0, "utf8");
          const out = await post({ name: "local", url: process.env.LM_FB_URL, model: process.env.LM_FB_MODEL, budget: Number(process.env.LM_FB_BUDGET) }, { state, questions: JSON.parse(process.env.LM_FB_Q) }, Number(process.env.LM_FB_MS));
          if (out && out.includes("\"answers\"")) process.stdout.write(out); else process.exit(1);
        ' 2>/dev/null) && [ -n "$resp" ] && { printf '%s\n' "$resp"; return 0; }
        return 1 ;;
      esac
    fi
    # Over the context: "prompt 0 has N tokens; expected 1-M tokens". Dense text (paths,
    # stack traces) can pass the byte budget; cut to ~85% of M/N and retry.
    n=$(printf '%s' "$resp" | sed -n 's/.* has \([0-9][0-9]*\) tokens.*/\1/p')
    m=$(printf '%s' "$resp" | sed -n 's/.*expected [0-9]*[^0-9]*\([0-9][0-9]*\).*/\1/p')
    [ -n "$n" ] && [ -n "$m" ] && [ "$n" -gt 0 ] || return 1
    keep=$((keep * m * 85 / (n * 100)))
    [ "$keep" -gt 500 ] || return 1
    budget=$keep
  done
  return 1
}

# _gemini_post <key> <budget_bytes> <max_seconds> <questions> <raw_text>
_gemini_post() {
  local key="$1" budget="$2" max_time="$3" questions="$4" raw="$5"
  local esc keep resp
  budget=$((budget - ${#questions}))
  [ "$budget" -gt 1000 ] || return 1
  keep=$budget
  while :; do
    esc=$(printf '%s' "$raw" | tail -c "$keep" | _lm_escape)
    [ "${#esc}" -le "$budget" ] && break
    keep=$((keep * 3 / 4))
    [ "$keep" -gt 500 ] || return 1
  done
  resp=$(printf '{"model":"%s","input":"%s","questions":%s}' "$GEMINI_DECISIONS_MODEL" "$esc" "$questions" \
    | curl -s --connect-timeout 2 -m "$max_time" \
        -H 'Content-Type: application/json' -H "x-goog-api-key: $key" \
        --data-binary @- "$GEMINI_DECISIONS_URL" 2>/dev/null) || return 1
  resp=$(printf '%s' "$resp" | tr -d '\r\n' | sed 's/"top_option"[[:space:]]*:/"choice":/g')
  case "$resp" in *'"answers"'*) printf '%s\n' "$resp"; return 0 ;; esac
  return 1
}

_gemini_log() {
  local t
  t=$(printf '%s' "$1" | sed -n 's/.*"total_input_tokens"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p')
  [ -z "$t" ] && t=$(printf '%s' "$1" | sed -n 's/.*"inputTokenCount"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p')
  mkdir -p "${HOME}/.config/google" 2>/dev/null \
    && printf '%s\t%s\t%s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "${t:-?}" "${LOCAL_MODEL_CALLER:-hook}" \
      >>"${HOME}/.config/google/decisions-usage.log" 2>/dev/null
  return 0
}

# Appends one line per Jev call to ~/.config/typesafe/usage.log (time, input tokens), so the
# spend is visible. Never fails the call.
_jev_log() {
  local t
  t=$(printf '%s' "$1" | sed -n 's/.*"input_tokens":\([0-9][0-9]*\).*/\1/p')
  mkdir -p "${HOME}/.config/typesafe" 2>/dev/null \
    && printf '%s\t%s\t%s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "${t:-?}" "${LOCAL_MODEL_CALLER:-hook}" \
      >>"${HOME}/.config/typesafe/usage.log" 2>/dev/null
  return 0
}

# A short hook timeout aborts the request, and Ollama then stops loading the model, so after an
# unload (lm-off, keep_alive expiry) every hook would time out again. Load it in the
# background instead, so the next call is warm. Ollama only; returns at once.
_lm_warm() {
  case "$LOCAL_MODEL_URL" in *:11434*) ;; *) return 0 ;; esac
  # One tiny question on /v1/systemone (as lm_ask); decision models refuse /api/generate.
  ( curl -s -m 120 "${LOCAL_MODEL_URL%/}/v1/systemone" \
      -d "{\"model\":\"$LOCAL_MODEL_NAME\",\"keep_alive\":\"$LOCAL_MODEL_KEEP_ALIVE\",\"state\":\"ok\",\"questions\":{\"a\":{\"type\":\"noul\",\"instructions\":\"Is this text empty?\"}}}" >/dev/null 2>&1 & ) \
    >/dev/null 2>&1
  return 0
}

lm_ask() {
  lm_enabled || return 1
  local max_time="$1" questions="$2" raw size key="" gkey="" resp jt
  LM_USED=""
  # NUL bytes cannot live in a shell variable; drop them. 1 MB is far past any budget.
  raw=$(tail -c 1000000 | tr -d '\000')
  size=${#raw}
  [ "${LOCAL_MODEL_ALLOW_JEV:-0}" = "1" ] && key=$(_jev_key)
  if [ "${LOCAL_MODEL_ALLOW_CLOUD:-0}" = "1" ] || [ "${LOCAL_MODEL_ALLOW_JEV:-0}" = "1" ]; then gkey=$(_gemini_key); fi
  jt=$((max_time > 20 ? max_time : 20))
  # Main backend jev: Jev first; the local model when Jev fails (bad key, quota, offline).
  if [ -n "$key" ] && [ "$(lm_backend)" = "jev" ]; then
    if resp=$(_lm_post "$JEV_URL" "$JEV_MODEL" "$key" "$JEV_MAX_BYTES" "$jt" "$questions" "$raw"); then
      _jev_log "$resp"; LM_USED=jev; printf '%s\n' "$resp"; return 0
    fi
    [ "${LOCAL_MODEL_LOCAL:-1}" != "0" ] || return 1
    resp=$(_lm_post "$LOCAL_MODEL_URL" "$LOCAL_MODEL_NAME" "" "$LOCAL_MODEL_MAX_BYTES" "$max_time" "$questions" "$raw") || return 1
    LM_USED=local; printf '%s\n' "$resp"; return 0
  fi
  # Large input (> GEMINI_OVERFLOW_BYTES): route to Google Gemini Decisions (262K context) when key exists.
  if [ "$size" -gt "$GEMINI_OVERFLOW_BYTES" ] && [ -n "$gkey" ]; then
    if resp=$(_gemini_post "$gkey" "$GEMINI_DECISIONS_MAX_BYTES" "$jt" "$questions" "$raw"); then
      _gemini_log "$resp"; LM_USED=gemini; printf '%s\n' "$resp"; return 0
    fi
  fi
  # Short enough for the local model (or no cloud overflow key): local first.
  if [ "$size" -le "$LOCAL_MODEL_MAX_BYTES" ] || { [ -z "$key" ] && [ -z "$gkey" ]; }; then
    if [ "${LOCAL_MODEL_LOCAL:-1}" != "0" ] && resp=$(_lm_post "$LOCAL_MODEL_URL" "$LOCAL_MODEL_NAME" "" "$LOCAL_MODEL_MAX_BYTES" "$max_time" "$questions" "$raw"); then
      LM_USED=local; printf '%s\n' "$resp"; return 0
    fi
    _lm_warm
    if [ -n "$gkey" ] && resp=$(_gemini_post "$gkey" "$GEMINI_DECISIONS_MAX_BYTES" "$jt" "$questions" "$raw"); then
      _gemini_log "$resp"; LM_USED=gemini; printf '%s\n' "$resp"; return 0
    fi
    [ -n "$key" ] || return 1
  fi
  # Too long for the local model (or no local answer), and the caller allows Jev.
  if [ -n "$key" ] && resp=$(_lm_post "$JEV_URL" "$JEV_MODEL" "$key" "$JEV_MAX_BYTES" "$jt" "$questions" "$raw"); then
    _jev_log "$resp"
    LM_USED=jev; printf '%s\n' "$resp"; return 0
  fi
  # Cloud failed (bad key, quota, offline): the local model on the tail beats nothing.
  [ "$size" -gt "$LOCAL_MODEL_MAX_BYTES" ] && [ "${LOCAL_MODEL_LOCAL:-1}" != "0" ] || return 1
  resp=$(_lm_post "$LOCAL_MODEL_URL" "$LOCAL_MODEL_NAME" "" "$LOCAL_MODEL_MAX_BYTES" "$max_time" "$questions" "$raw") || return 1
  LM_USED=local; printf '%s\n' "$resp"
}

lm_get() {
  local out
  out=$(printf '%s' "$1" | awk -v key="$2" -v field="$3" '
    {
      s = $0
      a = index(s, "\"answers\""); if (!a) exit 1
      s = substr(s, a)
      k = index(s, "\"" key "\":{"); if (!k) exit 1
      s = substr(s, k + length(key) + 3)
      if (field == "choice" || field == "p") {
        if (!match(s, /"choice":"[^"]*"/)) exit 1
        c = substr(s, RSTART + 10, RLENGTH - 11)
        if (field == "choice") { print c; exit 0 }
        idx = index(s, "\"" c "\":"); if (!idx) exit 1
        rest = substr(s, idx + length(c) + 3)
        if (!match(rest, /^[0-9.eE+-]+/)) exit 1
        print substr(rest, 1, RLENGTH); exit 0
      }
      idx = index(s, "\"" field "\":"); if (!idx) exit 1
      rest = substr(s, idx + length(field) + 3)
      if (!match(rest, /^[0-9.eE+-]+/)) exit 1
      print substr(rest, 1, RLENGTH)
    }') || return 1
  [ -n "$out" ] || return 1
  printf '%s\n' "$out"
}

lm_ge() {
  awk -v a="$1" -v b="$2" 'BEGIN { exit !(a + 0 >= b + 0) }'
}

# Portable millisecond epoch (falls back to second*1000 on macOS/BSD date where %N prints literal N).
lm_now_ms() {
  local t
  t=$(date +%s%3N 2>/dev/null || true)
  case "$t" in '' | *[!0-9]*) printf '%s000\n' "$(date +%s)" ;; *) printf '%s\n' "$t" ;; esac
}

# Portable ISO-8601 timestamp with timezone colon (replaces GNU date -Iseconds on older macOS/BSD).
lm_iso_now() {
  local z
  z=$(date +%z)
  case "$z" in
    [+-][0-9][0-9][0-9][0-9]) printf '%s%s:%s\n' "$(date '+%Y-%m-%dT%H:%M:%S')" "${z%??}" "${z#???}" ;;
    *) date -u '+%Y-%m-%dT%H:%M:%SZ' ;;
  esac
}
