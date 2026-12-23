#!/usr/bin/env bash
# shim <bin dir> <file>...: put a one-line launcher for each repo file in <bin dir>, instead of a
# copy. The launcher runs the repo file, so a pull updates every tool at once and nothing drifts.
# Used by skills/global/*/install.sh. (File symlinks need admin or developer mode on Windows; shims don't.)
#   *.mjs  -> export * from "file:///.../x.mjs"   (runs it; re-exports for modules that import it)
#   *.sh   -> . "/.../x.sh"                        (sourced helpers)
#   others -> exec bash "/.../x" "$@"              (the script's dirname is the repo folder)
shim() {
  local bin="$1" f src name url tmp
  shift
  mkdir -p "$bin"
  for f in "$@"; do
    src="$(cd "$(dirname "$f")" && pwd)/$(basename "$f")"
    command -v cygpath >/dev/null 2>&1 && src="$(cygpath -m "$src")"   # C:/... works in any Windows tool
    name="$(basename "$f")"
    tmp="$bin/$name.tmp.$$"
    case "$name" in
      *.mjs)
        url="$(printf '%s' "$src" | sed 's/%/%25/g; s/ /%20/g; s/#/%23/g; s/?/%3F/g')"
        case "$url" in /*) url="file://$url" ;; *) url="file:///$url" ;; esac
        printf '// Shim from agent-workflow install.sh; edit the repo file instead.\nexport * from "%s";\n' "$url" >"$tmp"
        ;;
      *.sh)
        printf '# Shim from agent-workflow install.sh; edit the repo file instead.\n. "%s"\n' "$src" >"$tmp"
        ;;
      *)
        printf '#!/usr/bin/env bash\n# Shim from agent-workflow install.sh; edit the repo file instead.\nexec bash "%s" "$@"\n' "$src" >"$tmp"
        chmod +x "$tmp"
        ;;
    esac
    mv -f "$tmp" "$bin/$name"
  done
}

# trash_path <path>...: remove files or folders without permanent deletion. A symlink or junction is
# unlinked (its target stays). On Windows the item goes to the Recycle Bin; elsewhere, or if that fails,
# it is moved to a new ~/.agent-workflow-backup/<timestamp>-XXXXXX/ folder. Missing paths are skipped.
trash_path() {
  local p clean w w_ps lt m bk
  for p in "$@"; do
    clean="${p%/}"
    [ -n "$clean" ] || continue
    { [ -e "$clean" ] || [ -L "$clean" ]; } || continue
    if command -v cygpath >/dev/null 2>&1 && command -v powershell.exe >/dev/null 2>&1; then
      w="$(cygpath -w "$clean")"
      w_ps="${w//\'/\'\'}"   # PowerShell single-quoted literal: ' -> ''
      lt="$(powershell.exe -NoProfile -Command "(Get-Item -LiteralPath '$w_ps' -Force).LinkType" 2>/dev/null | tr -d '\r')" || lt=""
      if [ -L "$clean" ] || [ -n "$lt" ]; then
        MSYS2_ARG_CONV_EXCL='*' cmd /c rmdir "$w" >/dev/null 2>&1 || rm -f "$clean" 2>/dev/null || true
        continue
      fi
      m=DeleteFile; [ -d "$clean" ] && m=DeleteDirectory
      powershell.exe -NoProfile -Command "Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::$m('$w_ps', 'OnlyErrorDialogs', 'SendToRecycleBin')" >/dev/null 2>&1 || true
      [ -e "$clean" ] || continue
    elif [ -L "$clean" ]; then
      rm -f "$clean"; continue
    fi
    mkdir -p "$HOME/.agent-workflow-backup"
    bk="$(mktemp -d "$HOME/.agent-workflow-backup/$(date +%Y%m%d-%H%M%S)-XXXXXX")"
    mv "$clean" "$bk/" || echo "  kept (could not move): $clean" >&2
  done
}
