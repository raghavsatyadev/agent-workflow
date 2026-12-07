#!/usr/bin/env bash
# Helpers for install.sh: cross-platform symlinks, backups, settings merge, git excludes.
export MSYS=winsymlinks:nativestrict

is_win() { case "${OSTYPE:-}" in msys* | cygwin*) return 0 ;; *) return 1 ;; esac; }
winpath() { if is_win; then cygpath -w "$1"; else printf '%s' "$1"; fi; }
# Forward-slash absolute path (C:/Users/... on Windows): safe inside JSON and @imports.
fwdpath() { if is_win; then cygpath -m "$1"; else printf '%s' "$1"; fi; }

# Remove a symlink or Windows junction without touching what it points at.
unlink_entry() {
  if is_win; then
    if [ -d "$1" ]; then
      MSYS2_ARG_CONV_EXCL='*' cmd /c rmdir "$(winpath "$1")" >/dev/null 2>&1 || rm -f "$1"
    else
      rm -f "$1"
    fi
  else
    rm -f "$1"
  fi
}

# Move an existing real file/folder into $BACKUP (never deleted).
backup_entry() {
  local src="$1" label="${2:-misc}"
  local dest="$BACKUP/$label"
  mkdir -p "$dest"
  local to="$dest/$(basename "$src")"
  [ -e "$to" ] && to="$to.$(date +%H%M%S)"
  mv "$src" "$to" && MOVED=1
}

# link_dir <target> <link>: point <link> at <target>. Real folders are moved to $BACKUP.
# Uses native symlinks (Windows Developer Mode / POSIX); falls back to a Windows junction if needed.
link_dir() {
  local target="$1" link="$2"
  mkdir -p "$(dirname "$link")"
  if [ -L "$link" ]; then
    unlink_entry "$link"
  elif [ -e "$link" ]; then
    local parent_label
    parent_label="$(basename "$(dirname "$(dirname "$link")")")/$(basename "$(dirname "$link")")"
    backup_entry "$link" "$parent_label"
  fi
  if ln -s "$target" "$link" 2>/dev/null && [ -L "$link" ]; then
    return 0
  fi
  if is_win; then
    MSYS2_ARG_CONV_EXCL='*' cmd /c mklink /J "$(winpath "$link")" "$(winpath "$target")" >/dev/null
  else
    ln -s "$target" "$link"
  fi
}

# link_file <target> <link>: point <link> at <target> via a native symlink (zero copies).
# A differing real file is kept unless FORCE_CONFIG=1 (then backed up to $BACKUP).
# Falls back to copy_config with a warning only if Windows Developer Mode is off.
link_file() {
  local target="$1" link="$2"
  mkdir -p "$(dirname "$link")"
  if [ -L "$link" ] && [ "$(realpath "$link" 2>/dev/null || true)" = "$(realpath "$target" 2>/dev/null || true)" ]; then
    return 0
  fi
  if [ -L "$link" ]; then
    rm -f "$link"
  elif [ -e "$link" ]; then
    if ! cmp -s "$target" "$link" && [ "${FORCE_CONFIG:-0}" != 1 ]; then
      echo "  kept your $link (differs from repo; re-run with --config to replace with symlink)"
      return 0
    fi
    backup_entry "$link" "$(basename "$(dirname "$link")")"
  fi
  if ln -s "$target" "$link" 2>/dev/null && [ -L "$link" ]; then
    echo "  linked $link -> $(fwdpath "$target")"
    return 0
  fi
  echo "  WARN: file symlinks unavailable (enable Windows Developer Mode); falling back to copy for $link" >&2
  cp "$target" "$link" && echo "  copied $link"
}

# Drop links in a folder whose target is gone (for example a deleted or merged skill).
prune_dead_links() {
  local d
  [ -d "$1" ] || return 0
  for d in "$1"/*; do
    [ -L "$d" ] && [ ! -e "$d" ] && { unlink_entry "$d"; echo "  removed dead link $1/$(basename "$d")"; }
  done
  return 0
}

# import_md_list <dest> <src1> [src2 ...]: write one-line `@<src>` imports to <dest> (Claude Code).
# Preserves any extra non-@import lines already in <dest>; replaces differing real files on --config.
import_md_list() {
  local dest="$1"
  shift
  mkdir -p "$(dirname "$dest")"
  local desired="" s
  for s in "$@"; do
    desired="${desired}@${s}\n"
  done
  local want
  want="$(printf '%b' "$desired")"

  if [ -f "$dest" ] && [ ! -L "$dest" ]; then
    local cur
    cur="$(cat "$dest")"
    [ "$cur" = "$want" ] && return 0
    # If the file only contains @imports into this repo, update it cleanly in place.
    local non_repo
    non_repo="$(grep -vE "^@$(fwdpath "$REPO")/" "$dest" | grep -v '^[[:space:]]*$' || true)"
    if [ -n "$non_repo" ] && [ "${FORCE_CONFIG:-0}" != 1 ]; then
      echo "  kept your $dest (has custom lines; re-run with --config to replace, or add @$(fwdpath "$REPO")/config/global-rules.md)"
      return 0
    fi
    [ -n "$non_repo" ] && cp "$dest" "$dest.bak"
  elif [ -L "$dest" ]; then
    rm -f "$dest"
  fi
  printf '%s\n' "$want" >"$dest" && echo "  updated $dest imports"
}

# git_excludes <file>: point git's global core.excludesFile at <file> unless it points elsewhere.
git_excludes() {
  local f cur old="${XDG_CONFIG_HOME:-$HOME/.config}/git/ignore"
  f="$(fwdpath "$1")"
  cur="$(git config --global core.excludesFile || true)"
  if [ -n "$cur" ] && [ "$cur" != "$f" ]; then echo "  kept core.excludesFile=$cur"; return 0; fi
  git config --global core.excludesFile "$f"
  if [ -f "$old" ] && cmp -s "$1" "$old"; then backup_entry "$old" "git"; fi
  echo "  core.excludesFile=$f"
}

# merge_settings <base.json> <settings.json>: add missing keys from base, recursively. Values
# already in settings.json always win. {{HOME}} and {{REPO}} in base are filled in first.
merge_settings() {
  local base="$1" dest="$2"
  mkdir -p "$(dirname "$dest")"
  [ -f "$dest" ] && cp "$dest" "$dest.bak-agent-workflow"
  node - "$(fwdpath "$base")" "$(fwdpath "$dest")" "$(fwdpath "$HOME")" "$(fwdpath "$REPO")" <<'JS'
const fs = require("fs");
const [base, dest, home, repo] = process.argv.slice(2);
const b = JSON.parse(fs.readFileSync(base, "utf8").replace(/^\uFEFF/, "").replaceAll("{{HOME}}", home).replaceAll("{{REPO}}", repo));
const s = fs.existsSync(dest) ? JSON.parse(fs.readFileSync(dest, "utf8").replace(/^\uFEFF/, "")) : {};
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const merge = (t, src) => {
  for (const [k, v] of Object.entries(src)) {
    if (!(k in t)) t[k] = v;
    else if (isObj(t[k]) && isObj(v)) merge(t[k], v);
  }
  return t;
};
fs.writeFileSync(dest, JSON.stringify(merge(s, b), null, 2) + "\n");
JS
}
