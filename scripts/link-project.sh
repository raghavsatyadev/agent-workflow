#!/usr/bin/env bash
# Link agent-workflow's Android project kit (skills/android, rules/android) into an Android/CMP project
# for both Claude Code and Gemini / Antigravity.
#
#   bash scripts/link-project.sh <project-dir> [--replace] [--check] [--init-entry]
#
# For every shared skill/rule it makes a RELATIVE symlink in <project>/.agents/{skills,rules}/,
# links each .agents/skills/<name> into .claude/skills/ (Claude Code reads that folder; Antigravity
# reads .agents/ natively), prunes dead/obsolete links from prior kit versions, and maintains a
# managed block in <project>/.gitignore ignoring the private agent files (/AGENTS.md, /CLAUDE.md,
# /GEMINI.md, /.agents/, /.claude/, /.gemini/) and /tmp/. Never commit them; they are private rules.
#
# Options:
#   --replace     untrack (git rm --cached) and move existing real copies (and retired kit files)
#                 to <project>/tmp/agents-replaced/ before creating symlinks.
#   --check       report missing/stale links or copies without changing anything.
#   --init-entry  if AGENTS.md exists, create missing CLAUDE.md / GEMINI.md pointer files.
#
# Windows: enable Developer Mode so relative file & dir symlinks work with zero copies.
set -euo pipefail
export MSYS=winsymlinks:nativestrict

AW="$(cd "$(dirname "$0")/.." && pwd)"
SKILLS="$AW/skills/android" RULES="$AW/rules/android"
P="" REPLACE=0 CHECK=0 INIT_ENTRY=0
for a in "$@"; do
  case "$a" in
    --replace) REPLACE=1 ;;
    --check) CHECK=1 ;;
    --init-entry) INIT_ENTRY=1 ;;
    -h | --help) sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) P="$a" ;;
  esac
done
[ -n "$P" ] && [ -d "$P" ] || { echo "usage: link-project.sh <project-dir> [--replace] [--check] [--init-entry]" >&2; exit 2; }
P="$(cd "$P" && pwd)"
[ "$P" = "$AW" ] && { echo "refusing to link agent-workflow into itself" >&2; exit 2; }

is_windows() { case "$(uname -s)" in MINGW* | MSYS* | CYGWIN*) return 0 ;; esac; return 1; }
rel() { realpath --relative-to="$1" "$2"; }
unlink_entry() {
  if is_windows && [ -d "$1" ]; then
    MSYS_NO_PATHCONV=1 cmd /c rmdir "$(cygpath -w "$1")" >/dev/null 2>&1 || rm -f "$1"
  else
    rm -f "$1"
  fi
}

made=0 kept=0 missing=0 fallback=0 pruned=0

# link <target-abs> <link-path-relative-to-P>
link() {
  local target="$1" l="$2" abs="$P/$2"
  # Keep only a correct RELATIVE symlink; junctions, absolute links, and copies are redone.
  if [ -L "$abs" ] && [ "$(realpath "$abs" 2>/dev/null || true)" = "$(realpath "$target")" ] \
    && case "$(readlink "$abs")" in /* | [A-Za-z]:*) false ;; *) true ;; esac; then
    kept=$((kept + 1)); return
  fi
  if [ "$CHECK" = 1 ]; then echo "  needs link: $l"; missing=$((missing + 1)); return; fi
  if [ -L "$abs" ]; then
    unlink_entry "$abs"
  elif [ -e "$abs" ]; then
    if [ "$REPLACE" = 0 ]; then echo "  skip (real copy, use --replace): $l"; missing=$((missing + 1)); return; fi
    git -C "$P" rm -r -q --cached --ignore-unmatch -- "$l" >/dev/null 2>&1 || true
    mkdir -p "$P/tmp/agents-replaced/$(dirname "$l")"
    rm -rf "$P/tmp/agents-replaced/$l"
    mv "$abs" "$P/tmp/agents-replaced/$l"
  fi
  mkdir -p "$(dirname "$abs")"
  if ln -s "$(rel "$(dirname "$abs")" "$target")" "$abs" 2>/dev/null && [ -L "$abs" ]; then
    made=$((made + 1)); return
  fi
  rm -rf "$abs"; fallback=$((fallback + 1))
  if [ -d "$target" ] && is_windows; then
    MSYS_NO_PATHCONV=1 cmd /c mklink /J "$(cygpath -w "$abs")" "$(cygpath -w "$target")" >/dev/null
    echo "  WARN junction (enable Developer Mode for relative links): $l"
  else
    cp -r "$target" "$abs"
    echo "  WARN COPY (symlinks unavailable; enable Developer Mode): $l"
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

# Retire obsolete shared rules/skills removed or merged in agent-workflow (e.g. android-build.md -> build-and-format.md).
retire_old() {
  local l="$1" abs="$P/$1"
  [ -L "$abs" ] || [ -e "$abs" ] || return 0
  if [ "$CHECK" = 1 ]; then
    echo "  obsolete kit entry: $l"
    missing=$((missing + 1))
    return
  fi
  if [ -L "$abs" ]; then
    unlink_entry "$abs"
    pruned=$((pruned + 1))
  elif [ "$REPLACE" = 1 ]; then
    git -C "$P" rm -r -q --cached --ignore-unmatch -- "$l" >/dev/null 2>&1 || true
    mkdir -p "$P/tmp/agents-replaced/$(dirname "$l")"
    rm -rf "$P/tmp/agents-replaced/$l"
    mv "$abs" "$P/tmp/agents-replaced/$l"
    pruned=$((pruned + 1))
  fi
}

echo "Linking $SKILLS, $RULES -> $P"
for old in \
  .agents/rules/android-build.md \
  .agents/rules/format.md \
  .agents/rules/compose-previews.md \
  .agents/skills/artemis-key-rotation \
  .claude/skills/artemis-key-rotation; do
  retire_old "$old"
done

for d in "$SKILLS"/*/; do
  n="$(basename "$d")"; link "$SKILLS/$n" ".agents/skills/$n"
done
for f in "$RULES"/*.md; do
  n="$(basename "$f")"; link "$f" ".agents/rules/$n"
done
# Optional per-project official Android CLI skills declared via ANDROID_SKILLS="skill1 skill2" in agent-kit.env.
ONDEMAND_DIR="$HOME/.android-skills-ondemand"
if [ -f "$P/agent-kit.env" ]; then
  proj_skills="$(sed -n 's/^\xef\xbb\xbf//; s/^[[:space:]]*ANDROID_SKILLS=//p' "$P/agent-kit.env" | tail -1 | tr -d "\"'\r")"
  for s in $proj_skills; do
    if [ -d "$ONDEMAND_DIR/$s" ]; then
      link "$ONDEMAND_DIR/$s" ".agents/skills/$s"
    else
      echo "  note: ANDROID_SKILLS '$s' not found in $ONDEMAND_DIR (run: android skills add $s)"
    fi
  done
fi
# Claude Code reads .claude/skills/ only: link every skill there, shared or project-only.
for d in "$P"/.agents/skills/*/; do
  [ -e "$d" ] || continue
  n="$(basename "$d")"; link "$P/.agents/skills/$n" ".claude/skills/$n"
done

prune_dir "$P/.agents/skills"
prune_dir "$P/.agents/rules"
prune_dir "$P/.claude/skills"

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
  if [ ! -f "$gi" ] || ! grep -qE '^/\.agents/\r?$' "$gi" || ! grep -qE '^/\.claude/\r?$' "$gi" || ! grep -qE '^/\.gemini/\r?$' "$gi" || ! grep -qE '^/?tmp/\r?$' "$gi" || ! grep -qE '^/AGENTS\.md\r?$' "$gi" || ! grep -qE '^/CLAUDE\.md\r?$' "$gi" || ! grep -qE '^/GEMINI\.md\r?$' "$gi"; then
    echo "  needs .gitignore block (/AGENTS.md, /CLAUDE.md, /GEMINI.md, /.agents/, /.claude/, /.gemini/, /tmp/)"
    missing=$((missing + 1))
  fi
else
  touch "$gi"
  tmp="$(mktemp)"
  awk -v b="$begin" -v e="$end" '{s=$0; sub(/\r$/,"",s)} s==b{skip=1;next} s==e{skip=0;next} !skip' "$gi" > "$tmp"
  [ -s "$tmp" ] && [ -n "$(tail -c1 "$tmp")" ] && echo >> "$tmp"
  printf '%s\n' "$begin" "/AGENTS.md" "/CLAUDE.md" "/GEMINI.md" "/.agents/" "/.claude/" "/.gemini/" "/tmp/" "$end" >> "$tmp"
  mv "$tmp" "$gi"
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

echo "done: $made linked, $kept already linked, $pruned pruned, $missing not linked, $fallback fallback(s)"
[ "$CHECK" = 1 ] && [ "$missing" -gt 0 ] && exit 1
exit 0
