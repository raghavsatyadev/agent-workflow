#!/usr/bin/env bash
# Link agent-workflow's per-project kit into a project for Claude Code and Gemini / Antigravity.
#
#   bash scripts/link-project.sh <project-dir> [--profile auto|android|non-android]
#                                [--replace] [--check] [--init-entry]
#
# Profiles (flag > PROJECT_PROFILE=android|non-android in <project>/agent-kit.env > auto):
#   android      links skills/android/* (incl. material3-expressive-android), rules/android/*, and
#                ANDROID_SKILLS from agent-kit.env into .agents/{skills,rules}/.
#   non-android  links only the shared rules (branch-pr-policy, parallel-agents) and retires every
#                Android skill/rule link (android-device-test, android-visual-qa, cmp-best-practices, hotswan, ...).
#   auto         android if agent-kit.env sets APP_MODULE, APPLICATION_ID or ANDROID_SKILLS, or a
#                tracked Gradle file applies com.android.application / .library /
#                .kotlin.multiplatform.library; otherwise non-android.
# Both profiles: link each .agents/skills/<name> into .claude/skills/ (Claude Code reads that
# folder; Antigravity reads .agents/ natively), retire the old per-project material3-expressive
# (now global via install.sh), prune dead links, keep a managed <project>/.gitignore block for the
# private agent files (/AGENTS.md, /CLAUDE.md, /GEMINI.md, /.agents/, /.claude/, /.gemini/, /tmp/),
# and install the worktree post-checkout hook.
#
# Options:
#   --replace     untrack (git rm --cached) and move existing real copies (and retired kit files)
#                 to <project>/tmp/agents-replaced/ before creating symlinks.
#   --check       report missing/stale/stray links or copies without changing anything.
#   --init-entry  if AGENTS.md exists, create missing CLAUDE.md / GEMINI.md pointer files.
#
# Windows: enable Developer Mode so relative file & dir symlinks work with zero copies.
# ANDROID_SKILLS links (targets in ~/.android-skills-ondemand) are absolute on purpose (MSYS).
set -euo pipefail
export MSYS=winsymlinks:nativestrict

AW="$(cd "$(dirname "$0")/.." && pwd -P)"
. "$AW/scripts/lib.sh"
SKILLS="$AW/skills/android" RULES="$AW/rules/android"
# Rules in rules/android that are not Android-specific (linked in every profile).
SHARED_RULES="branch-pr-policy.md parallel-agents.md"
ANDROID_RULES="android-cli-skills.md android-ui-automation.md artemis-mobile-testing.md build-and-format.md"
ONDEMAND_DIR="$HOME/.android-skills-ondemand"
usage() { awk 'NR>1 && /^#/ {sub(/^# ?/, ""); print; next} NR>1 {exit}' "$0"; }

P="" PROFILE="" REPLACE=0 CHECK=0 INIT_ENTRY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --replace) REPLACE=1 ;;
    --check) CHECK=1 ;;
    --init-entry) INIT_ENTRY=1 ;;
    --profile) [ $# -ge 2 ] || { echo "--profile needs a value" >&2; exit 2; }; PROFILE="$2"; shift ;;
    --profile=*) PROFILE="${1#--profile=}" ;;
    -h | --help) usage; exit 0 ;;
    -*) echo "unknown option: $1" >&2; usage >&2; exit 2 ;;
    *) P="$1" ;;
  esac
  shift
done
[ -n "$P" ] && [ -d "$P" ] || { echo "usage: link-project.sh <project-dir> [--profile auto|android|non-android] [--replace] [--check] [--init-entry]" >&2; exit 2; }
P="$(cd "$P" && pwd -P)"
[ "$P" = "$AW" ] && { echo "refusing to link agent-workflow into itself" >&2; exit 2; }

# Refuse write modes from a linked worktree of agent-workflow (links would target a disposable checkout).
if [ "$CHECK" = 0 ]; then aw_worktree_guard "$AW" || exit 1; fi

is_windows() { case "$(uname -s)" in MINGW* | MSYS* | CYGWIN*) return 0 ;; esac; return 1; }
AW_CANON="$(canon_path "$AW")"
P_CANON="$(canon_path "$P")"
rel() { rel_path "$1" "$2"; }
# env_get KEY: last non-comment value of KEY in agent-kit.env (UTF-8 BOM, quotes and CR stripped).
env_get() {
  [ -f "$P/agent-kit.env" ] || return 0
  local bom
  bom="$(printf '\357\273\277')"
  LC_ALL=C sed -n "1s/^$bom//; s/^[[:space:]]*$1=//p" "$P/agent-kit.env" | tail -n 1 | sed 's/[[:space:]]*#.*$//' | tr -d "\"'\r" || true
}
# Does a tracked (or, outside git, shallow) Gradle file apply an Android plugin?
has_android_gradle() {
  local re='com\.android\.(application|library|kotlin\.multiplatform\.library)' files
  if ! files="$(git -C "$P" ls-files -- '*.gradle' '*.gradle.kts' '*.toml' 2>/dev/null)" || [ -z "$files" ]; then
    files="$(cd "$P" && find . -maxdepth 3 \( -name .git -o -name .claude -o -name build -o -name node_modules \) -prune \
      -o \( -name '*.gradle' -o -name '*.gradle.kts' -o -name '*.toml' \) -type f -print 2>/dev/null || true)"
  fi
  [ -n "$files" ] || return 1
  [ -n "$(cd "$P" && printf '%s\n' "$files" | tr '\n' '\0' | xargs -0 grep -lsE "$re" 2>/dev/null | head -n 1 || true)" ]
}

# Resolve the profile: --profile flag > PROJECT_PROFILE in agent-kit.env > auto-detection.
REASON="--profile flag"
if [ -z "$PROFILE" ] || [ "$PROFILE" = auto ]; then
  PROFILE="$(env_get PROJECT_PROFILE)" REASON="agent-kit.env PROJECT_PROFILE"
fi
if [ -z "$PROFILE" ] || [ "$PROFILE" = auto ]; then
  PROFILE=non-android REASON="auto: no Android markers"
  for k in APP_MODULE APPLICATION_ID ANDROID_SKILLS; do
    if [ -n "$(env_get "$k" | tr -d '[:space:]')" ]; then PROFILE=android REASON="auto: agent-kit.env $k"; break; fi
  done
  if [ "$PROFILE" = non-android ] && has_android_gradle; then PROFILE=android REASON="auto: Gradle Android plugin"; fi
fi
case "$PROFILE" in android | non-android) ;; *) echo "invalid profile '$PROFILE' (auto|android|non-android)" >&2; exit 2 ;; esac

made=0 kept=0 missing=0 fallback=0 pruned=0

# link <target-abs> <link-path-relative-to-P>
link() {
  local target="$1" l="$2" abs="$P/$2" dest local_target=0 target_c abs_c
  target_c="$(canon_path "$target")"
  # Machine-local targets outside agent-workflow (e.g. $ONDEMAND_DIR under $HOME) get an
  # ABSOLUTE link: a relative path climbing past the drive root breaks under MSYS.
  case "$target_c/" in "$AW_CANON"/* | "$P_CANON"/*) ;; *) local_target=1 ;; esac
  # Keep a correct symlink (relative for agent-workflow targets); junctions and copies are redone.
  if [ -L "$abs" ]; then
    abs_c="$(canon_path "$abs" 2>/dev/null || true)"
    if [ -n "$abs_c" ] && [ "$abs_c" = "$target_c" ] \
      && { [ "$local_target" = 1 ] || case "$(readlink "$abs" 2>/dev/null || true)" in /* | [A-Za-z]:*) false ;; *) true ;; esac; }; then
      kept=$((kept + 1)); return
    fi
  fi
  if [ "$CHECK" = 1 ]; then echo "  needs link: $l"; missing=$((missing + 1)); return; fi
  if [ -L "$abs" ]; then
    unlink_entry "$abs"
  elif [ -e "$abs" ]; then
    if [ "$REPLACE" = 0 ]; then echo "  skip (real copy, use --replace): $l"; missing=$((missing + 1)); return; fi
    git -C "$P" rm -r -q --cached --ignore-unmatch -- "$l" >/dev/null 2>&1 || true
    mkdir -p "$P/tmp/agents-replaced/$(dirname "$l")"
    # Keep the previous backup under a dated name instead of deleting it.
    [ -e "$P/tmp/agents-replaced/$l" ] && mv "$P/tmp/agents-replaced/$l" "$P/tmp/agents-replaced/$l.prev-$(date +%Y%m%d-%H%M%S)"
    mv "$abs" "$P/tmp/agents-replaced/$l"
  fi
  mkdir -p "$(dirname "$abs")"
  if [ "$local_target" = 1 ]; then dest="$target_c"; else dest="$(rel "$(dirname "$abs")" "$target")"; fi
  if ln -s "$dest" "$abs" 2>/dev/null && [ -L "$abs" ]; then
    made=$((made + 1)); return
  fi
  if [ -L "$abs" ]; then unlink_entry "$abs"; fi
  fallback=$((fallback + 1))
  if [ -d "$target" ] && is_windows; then
    MSYS_NO_PATHCONV=1 cmd /c mklink /J "$(cygpath -w "$abs")" "$(cygpath -w "$target")" >/dev/null
    echo "  WARN junction (enable Developer Mode for relative links): $l"
  elif is_windows; then
    cp -r "$target" "$abs"
    echo "  WARN COPY (symlinks unavailable; enable Developer Mode): $l"
  else
    cp -r "$target" "$abs"
    echo "  WARN COPY (symlinks unavailable): $l"
  fi
}

# Remove dead symlinks/junctions inside a project folder.
prune_dir() {
  local d="$1" e
  [ -d "$d" ] || return 0
  for e in "$d"/*; do
    [ -L "$e" ] && [ ! -e "$e" ] || continue
    if [ "$CHECK" = 1 ]; then
      echo "  dead link: ${e#"$P/"}"
      missing=$((missing + 1))
    else
      unlink_entry "$e"
      pruned=$((pruned + 1))
    fi
  done
}

# retire_old <path-relative-to-P> [label]: remove a kit entry that no longer belongs in this project
# (merged/renamed kit files, or Android entries in a non-android repo). Real copies need --replace.
retire_old() {
  local l="$1" label="${2:-obsolete kit entry}" abs="$P/$1"
  [ -L "$abs" ] || [ -e "$abs" ] || return 0
  if [ "$CHECK" = 1 ]; then
    echo "  $label: $l"
    missing=$((missing + 1))
    return
  fi
  if [ -L "$abs" ]; then
    unlink_entry "$abs"
    pruned=$((pruned + 1))
  elif [ "$REPLACE" = 1 ]; then
    git -C "$P" rm -r -q --cached --ignore-unmatch -- "$l" >/dev/null 2>&1 || true
    mkdir -p "$P/tmp/agents-replaced/$(dirname "$l")"
    # Keep the previous backup under a dated name instead of deleting it.
    [ -e "$P/tmp/agents-replaced/$l" ] && mv "$P/tmp/agents-replaced/$l" "$P/tmp/agents-replaced/$l.prev-$(date +%Y%m%d-%H%M%S)"
    mv "$abs" "$P/tmp/agents-replaced/$l"
    pruned=$((pruned + 1))
  else
    echo "  skip (real copy, use --replace to retire): $l"
    missing=$((missing + 1))
  fi
}

echo "Linking agent-workflow kit -> $P"
echo "  profile: $PROFILE ($REASON)"

# Kit entries removed, merged, or moved to the global install in every profile.
for old in \
  .agents/rules/android-build.md \
  .agents/rules/format.md \
  .agents/rules/compose-previews.md \
  .agents/skills/artemis-key-rotation \
  .claude/skills/artemis-key-rotation \
  .agents/skills/material3-expressive \
  .claude/skills/material3-expressive; do
  retire_old "$old"
done

if [ "$PROFILE" = android ]; then
  for d in "$SKILLS"/*/; do
    n="$(basename "$d")"; link "$SKILLS/$n" ".agents/skills/$n"
  done
  for f in "$RULES"/*.md; do
    n="$(basename "$f")"; link "$f" ".agents/rules/$n"
  done
  # Optional per-project official Android CLI skills declared via ANDROID_SKILLS="skill1 skill2" in agent-kit.env.
  for s in $(env_get ANDROID_SKILLS); do
    if [ -d "$ONDEMAND_DIR/$s" ]; then
      link "$ONDEMAND_DIR/$s" ".agents/skills/$s"
    else
      echo "  note: ANDROID_SKILLS '$s' not found in $ONDEMAND_DIR (run: android skills add $s)"
    fi
  done
else
  # Non-android: no Android skills or rules. Retire kit links left from an earlier android run.
  for d in "$SKILLS"/*/; do
    n="$(basename "$d")"
    retire_old ".agents/skills/$n" "stray Android skill"
    retire_old ".claude/skills/$n" "stray Android skill"
  done
  for n in $ANDROID_RULES; do retire_old ".agents/rules/$n" "stray Android rule"; done
  # Official Android CLI skills (linked from $ONDEMAND_DIR) are Android-only too.
  od="$(canon_path "$ONDEMAND_DIR" 2>/dev/null || echo "$ONDEMAND_DIR")"
  for e in "$P"/.agents/skills/*; do
    [ -L "$e" ] || continue
    case "$(canon_path "$e" 2>/dev/null || readlink "$e" 2>/dev/null || true)" in
      "$od"/*)
        n="$(basename "$e")"
        retire_old ".agents/skills/$n" "stray Android skill"
        retire_old ".claude/skills/$n" "stray Android skill"
        ;;
    esac
  done
  for n in $SHARED_RULES; do
    [ -f "$RULES/$n" ] && link "$RULES/$n" ".agents/rules/$n"
  done
fi

# Claude Code reads .claude/skills/ only: link every remaining skill there, shared or project-only.
for d in "$P"/.agents/skills/*/; do
  [ -e "$d" ] || continue
  n="$(basename "$d")"
  if [ "$PROFILE" = non-android ]; then # --check leaves strays in place; don't mirror them
    [ -d "$SKILLS/$n" ] && continue
    case "$(canon_path "$d" 2>/dev/null || true)" in "$od"/*) continue ;; esac
  fi
  link "$P/.agents/skills/$n" ".claude/skills/$n"
done

prune_dir "$P/.agents/skills"
prune_dir "$P/.agents/rules"
prune_dir "$P/.claude/skills"

# material3-expressive is global now (install.sh); the Android skill pairs with it.
for g in "$HOME/.agents/skills" "$HOME/.claude/skills"; do
  if [ ! -e "$g/material3-expressive/SKILL.md" ]; then
    echo "  note: global material3-expressive missing in $g (run: bash $AW/install.sh --no-tools)"
  fi
done

# Check / create CLAUDE.md and GEMINI.md pointers when AGENTS.md exists.
if [ -f "$P/AGENTS.md" ]; then
  for entry in CLAUDE.md GEMINI.md; do
    if [ ! -e "$P/$entry" ]; then
      if [ "$INIT_ENTRY" = 1 ] && [ "$CHECK" = 0 ]; then
        cat >"$P/$entry" <<'EOF'
# AGENT INSTRUCTIONS

Read [AGENTS.md](AGENTS.md). It indexes every rule in `.agents/rules/`, points to the skills in
`.agents/skills/`, and lists the build and local-CI commands.
EOF
        echo "  created $entry -> AGENTS.md"
      else
        echo "  note: missing $entry pointer to AGENTS.md (use --init-entry to create)"
      fi
    fi
  done
fi

# Managed .gitignore block: ignore the private agent files and folders + /tmp/.
gi="$P/.gitignore" begin="# >>> agent-workflow project kit (scripts/link-project.sh) >>>"
end="# <<< agent-workflow project kit <<<"
if [ "$CHECK" = 1 ]; then
  if [ ! -f "$gi" ] || ! awk '{sub(/\r$/,"")} $0=="/.agents/"{a=1} $0=="/.claude/"{c=1} $0=="/.gemini/"{g=1} ($0=="/tmp/"||$0=="tmp/"){t=1} $0=="/AGENTS.md"{ag=1} $0=="/CLAUDE.md"{cl=1} $0=="/GEMINI.md"{ge=1} END{exit !(a&&c&&g&&t&&ag&&cl&&ge)}' "$gi"; then
    echo "  needs .gitignore block (/AGENTS.md, /CLAUDE.md, /GEMINI.md, /.agents/, /.claude/, /.gemini/, /tmp/)"
    missing=$((missing + 1))
  fi
else
  touch "$gi"
  # Refuse to rewrite if the managed block's begin marker exists without a later end marker.
  if ! awk -v b="$begin" -v e="$end" '{s=$0; sub(/\r$/,"",s)} s==b{inb=1;next} s==e && inb{inb=0;next} END{exit inb?1:0}' "$gi"; then
    echo "  error: $gi has '$begin' without a closing '$end'; fix it and re-run" >&2
    exit 1
  fi
  tmp="$(mktemp "${TMPDIR:-/tmp}/aw-gitignore.XXXXXX")"
  awk -v b="$begin" -v e="$end" '{s=$0; sub(/\r$/,"",s)} s==b{skip=1;next} s==e{skip=0;next} !skip{print s}' "$gi" > "$tmp"
  [ -s "$tmp" ] && [ -n "$(tail -c 1 "$tmp")" ] && echo >> "$tmp"
  printf '%s\n' "$begin" "/AGENTS.md" "/CLAUDE.md" "/GEMINI.md" "/.agents/" "/.claude/" "/.gemini/" "/tmp/" "$end" >> "$tmp"
  # Ignore CRLF vs LF (autocrlf checkouts) so an up-to-date block leaves the file untouched.
  if tr -d '\r' < "$gi" | cmp -s "$tmp" -; then
    rm -f "$tmp"
  else
    cat "$tmp" > "$gi"
    rm -f "$tmp"
  fi
fi

# New worktrees get the private agent files as links to this checkout (post-checkout hook).
if [ "$CHECK" = 1 ]; then
  hd="$(cd "$P" && git rev-parse --git-path hooks 2>/dev/null || true)"
  case "$hd" in /* | ?:*) ;; *) hd="$P/$hd" ;; esac
  if ! grep -qs agentkit.linkHook "$hd/post-checkout"; then
    echo "  needs worktree hook (bash $AW/scripts/install-worktree-hook.sh $P)"
    missing=$((missing + 1))
  fi
elif [ -d "$P/.git" ] || [ -f "$P/.git" ]; then
  bash "$AW/scripts/install-worktree-hook.sh" "$P" | sed 's/^/  /'
fi

echo "done ($PROFILE): $made linked, $kept already linked, $pruned pruned, $missing not linked, $fallback fallback(s)"
[ "$CHECK" = 1 ] && [ "$missing" -gt 0 ] && exit 1
exit 0
