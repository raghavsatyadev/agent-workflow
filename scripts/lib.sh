#!/usr/bin/env bash
# Helpers for install.sh: cross-platform symlinks, backups, settings merge, git excludes.
export MSYS=winsymlinks:nativestrict

is_win() { case "${OSTYPE:-}" in msys* | cygwin*) return 0 ;; *) return 1 ;; esac; }
winpath() { if is_win; then cygpath -w "$1"; else printf '%s' "$1"; fi; }
# Forward-slash absolute path (C:/Users/... on Windows): safe inside JSON and @imports.
fwdpath() { if is_win; then cygpath -m "$1"; else printf '%s' "$1"; fi; }

# Portable canonical path resolver (replaces GNU realpath; works on stock macOS <13, BSD, Linux, MSYS).
# Resolves symlinks on existing ancestor directories even when the leaf path does not exist yet.
canon_path() {
  [ -n "${1:-}" ] || return 1
  local p
  p="$(fwdpath "$1")"
  if command -v node >/dev/null 2>&1; then
    node -e '
const fs = require("fs"), path = require("path");
function canon(x) {
  x = path.resolve(x);
  try { return fs.realpathSync(x); } catch {}
  const d = path.dirname(x);
  return d === x ? x : path.join(canon(d), path.basename(x));
}
let out = canon(process.argv[1]).replace(/\\/g, "/");
out = out.replace(/^([a-z]):/, (_, d) => d.toUpperCase() + ":");
process.stdout.write(out);
' "$p" 2>/dev/null && return 0
  fi
  if command -v python3 >/dev/null 2>&1; then
    python3 -c 'import os,sys; p=os.path.realpath(sys.argv[1]).replace("\\","/"); print(p[:1].upper()+p[1:] if len(p)>1 and p[1]==":" else p, end="")' "$p" 2>/dev/null && return 0
  fi
  if [ -d "$1" ]; then
    (cd -P "$1" 2>/dev/null && pwd) | sed 's/\\/\//g'
  elif [ -e "$(dirname "$1")" ]; then
    printf '%s/%s' "$(cd -P "$(dirname "$1")" 2>/dev/null && pwd | sed 's/\\/\//g')" "$(basename "$1")"
  else
    printf '%s' "$p"
  fi
}

# Portable relative path from directory <$1> to target <$2> (replaces GNU realpath --relative-to).
rel_path() {
  local from to
  from="$(canon_path "$1")"
  to="$(canon_path "$2")"
  if command -v node >/dev/null 2>&1; then
    node -e '
const path = require("path");
const r = path.relative(process.argv[1], process.argv[2]).replace(/\\/g, "/");
process.stdout.write(r || ".");
' "$from" "$to" && return 0
  fi
  if command -v python3 >/dev/null 2>&1; then
    python3 -c 'import os,sys; print(os.path.relpath(sys.argv[2], sys.argv[1]).replace("\\","/"), end="")' "$from" "$to" && return 0
  fi
  realpath --relative-to="$1" "$2"
}

# Enumerate T3 Code userdata bases across Windows, macOS, and Linux.
t3_userdata_bases() {
  local base
  for base in \
    "$HOME/.t3/userdata" \
    "$HOME/.t3" \
    "$HOME/Library/Application Support/T3 Code/userdata" \
    "$HOME/Library/Application Support/T3 Code" \
    "$HOME/Library/Application Support/t3-code/userdata" \
    "$HOME/Library/Application Support/t3-code" \
    "${XDG_CONFIG_HOME:-$HOME/.config}/T3 Code/userdata" \
    "${XDG_CONFIG_HOME:-$HOME/.config}/T3 Code" \
    "${XDG_CONFIG_HOME:-$HOME/.config}/t3-code/userdata" \
    "${XDG_CONFIG_HOME:-$HOME/.config}/t3-code" \
    "${XDG_DATA_HOME:-$HOME/.local/share}/T3 Code/userdata" \
    "${XDG_DATA_HOME:-$HOME/.local/share}/T3 Code" \
    "${XDG_DATA_HOME:-$HOME/.local/share}/t3-code/userdata" \
    "${XDG_DATA_HOME:-$HOME/.local/share}/t3-code" \
    "${APPDATA:-}/T3 Code/userdata" \
    "${LOCALAPPDATA:-}/T3 Code/userdata"; do
    [ -n "$base" ] && [ -d "$base/providers" ] && printf '%s\n' "$base"
  done
}

# Discover T3 Code Antigravity provider instance homes (each contains config/, antigravity-cli/, GEMINI.md).
t3_antigravity_homes() {
  local base inst
  while IFS= read -r base; do
    [ -d "$base/providers/antigravity" ] || continue
    for inst in "$base"/providers/antigravity/*; do
      [ -d "$inst" ] && printf '%s\n' "$inst"
    done
  done <<EOF
$(t3_userdata_bases)
EOF
}

# Discover T3 Code Antigravity provider config dirs across Windows, macOS, and Linux.
t3_antigravity_configs() {
  local inst
  while IFS= read -r inst; do
    [ -d "$inst/config" ] && printf '%s\n' "$inst/config"
  done <<EOF
$(t3_antigravity_homes)
EOF
}

# Discover isolated T3 Code Claude provider homes if present (by default T3 Claude shares ~/.claude).
t3_claude_homes() {
  local base dir inst
  while IFS= read -r base; do
    for dir in "$base"/providers/claude "$base"/providers/claudeAgent; do
      [ -d "$dir" ] || continue
      for inst in "$dir"/*; do
        [ -d "$inst" ] || continue
        if [ -d "$inst/.claude" ]; then printf '%s\n' "$inst/.claude"
        elif [ -d "$inst/skills" ] || [ -f "$inst/settings.json" ]; then printf '%s\n' "$inst"
        fi
      done
    done
  done <<EOF
$(t3_userdata_bases)
EOF
}

# aw_worktree_guard <repo>: refuse to write global links from a linked git worktree of agent-workflow
# (they would point every harness at a disposable checkout). Override with AW_ALLOW_WORKTREE=1.
aw_worktree_guard() {
  local repo="$1" main_wt
  [ "${AW_ALLOW_WORKTREE:-0}" = 1 ] && return 0
  main_wt="$(git -C "$repo" worktree list --porcelain 2>/dev/null | sed -n '1s/^worktree //p')"
  if [ -n "$main_wt" ] && [ "$(canon_path "$main_wt")" != "$(canon_path "$repo")" ]; then
    echo "refusing to write global links from a linked worktree ($repo)." >&2
    echo "Run from the main checkout instead: $main_wt (or set AW_ALLOW_WORKTREE=1)." >&2
    return 1
  fi
  return 0
}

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
  if [ -L "$link" ] && [ "$(canon_path "$link" 2>/dev/null || true)" = "$(canon_path "$target" 2>/dev/null || true)" ]; then
    return 0
  fi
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
  local target="$1" link="$2" cl ct
  mkdir -p "$(dirname "$link")"
  ct="$(canon_path "$target" 2>/dev/null || true)"
  if [ -L "$link" ]; then
    cl="$(canon_path "$link" 2>/dev/null || true)"
    if [ -n "$cl" ] && [ "$cl" = "$ct" ]; then
      return 0
    fi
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
  if is_win; then
    echo "  WARN: file symlinks unavailable (enable Windows Developer Mode); falling back to copy for $link" >&2
  else
    echo "  WARN: file symlinks unavailable; falling back to copy for $link" >&2
  fi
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
# If <dest> only holds @imports into this repo (and blank lines) it is rewritten in place; if it has any
# other lines it is kept unless FORCE_CONFIG=1 (then a .bak copy is saved before rewriting).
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
    non_repo="$(awk -v p="@$(fwdpath "$REPO")/" '{sub(/\r$/, "")} index($0, p) != 1 && $0 !~ /^[[:space:]]*$/' "$dest" || true)"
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
  node - "$(fwdpath "$base")" "$(fwdpath "$dest")" "$(fwdpath "$HOME")" "$(fwdpath "$REPO")" <<'JS'
const fs = require("fs");
const [base, dest, home, repo] = process.argv.slice(2);
const sub = (txt) => txt.split("{{HOME}}").join(home).split("{{REPO}}").join(repo);
const b = JSON.parse(sub(fs.readFileSync(base, "utf8").replace(/^\uFEFF/, "")));
const existed = fs.existsSync(dest);
const raw = existed ? fs.readFileSync(dest, "utf8") : "";
const s = existed ? JSON.parse(raw.replace(/^\uFEFF/, "")) : {};
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const merge = (t, src) => {
  for (const [k, v] of Object.entries(src)) {
    if (!(k in t)) t[k] = v;
    else if (isObj(t[k]) && isObj(v)) merge(t[k], v);
  }
  return t;
};
const merged = merge(s, b);
// Keep marketplace directory pointed at this machine's clone if a synced path does not exist here.
const mpSrc = merged.extraKnownMarketplaces?.["agent-workflow"]?.source;
if (mpSrc?.source === "directory" && typeof mpSrc.path === "string" && !fs.existsSync(mpSrc.path)) {
  mpSrc.path = `${repo}/plugins/agent-workflow`;
}
// On macOS/Linux, rewrite any synced Windows PowerShell quota-statusline command to the bash equivalent.
if (process.platform !== "win32" && typeof merged.statusLine?.command === "string") {
  if (/quota-statusline\.ps1/i.test(merged.statusLine.command)) {
    merged.statusLine.command = `bash "${repo}/plugins/agent-workflow/scripts/quota-statusline.sh"`;
  } else if (/^\s*powershell(\.exe)?\b/i.test(merged.statusLine.command)) {
    delete merged.statusLine;
  }
}
const next = JSON.stringify(merged, null, 2) + "\n";
if (existed && raw.replace(/\r\n/g, "\n") === next) process.exit(0);
if (existed) fs.copyFileSync(dest, dest + ".bak-agent-workflow");
const real = existed ? fs.realpathSync(dest) : dest;
const tmp = `${real}.tmp.${process.pid}`;
fs.writeFileSync(tmp, next);
fs.renameSync(tmp, real);
JS
}
