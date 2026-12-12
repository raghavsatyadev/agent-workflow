#!/usr/bin/env bash
# shim <bin dir> <file>...: put a one-line launcher for each repo file in <bin dir>, instead of a
# copy. The launcher runs the repo file, so a pull updates every tool at once and nothing drifts.
# Used by skills/global/*/install.sh. (File symlinks need admin or developer mode on Windows; shims don't.)
#   *.mjs  -> export * from "file:///.../x.mjs"   (runs it; re-exports for modules that import it)
#   *.sh   -> . "/.../x.sh"                        (sourced helpers)
#   others -> exec bash "/.../x" "$@"              (the script's dirname is the repo folder)
shim() {
  local bin="$1" f src name url
  shift
  mkdir -p "$bin"
  for f in "$@"; do
    src="$(cd "$(dirname "$f")" && pwd)/$(basename "$f")"
    command -v cygpath >/dev/null 2>&1 && src="$(cygpath -m "$src")"   # C:/... works in any Windows tool
    name="$(basename "$f")"
    rm -f "$bin/$name"
    case "$name" in
      *.mjs)
        case "$src" in /*) url="file://$src" ;; *) url="file:///$src" ;; esac
        printf '// Shim from agent-workflow install.sh; edit the repo file instead.\nexport * from "%s";\n' "$url" >"$bin/$name"
        ;;
      *.sh)
        printf '# Shim from agent-workflow install.sh; edit the repo file instead.\n. "%s"\n' "$src" >"$bin/$name"
        ;;
      *)
        printf '#!/usr/bin/env bash\n# Shim from agent-workflow install.sh; edit the repo file instead.\nexec bash "%s" "$@"\n' "$src" >"$bin/$name"
        chmod +x "$bin/$name"
        ;;
    esac
  done
}

# trash_path <path>...: remove files or folders without permanent deletion. A symlink or junction is
# unlinked (its target stays). On Windows the item goes to the Recycle Bin; elsewhere, or if that fails,
# it is moved to a new ~/.agent-workflow-backup/<timestamp>-XXXX/ folder. Missing paths are skipped.
trash_path() {
  local p w lt m bk
  for p in "$@"; do
    { [ -e "$p" ] || [ -L "$p" ]; } || continue
    if command -v cygpath >/dev/null 2>&1 && command -v powershell.exe >/dev/null 2>&1; then
      w="$(cygpath -w "$p")"
      lt="$(powershell.exe -NoProfile -Command "(Get-Item -LiteralPath '$w' -Force).LinkType" 2>/dev/null | tr -d '\r')" || lt=""
      if [ -L "$p" ] || [ -n "$lt" ]; then
        MSYS2_ARG_CONV_EXCL='*' cmd /c rmdir "$w" >/dev/null 2>&1 || unlink "$p" 2>/dev/null || true
        continue
      fi
      m=DeleteFile; [ -d "$p" ] && m=DeleteDirectory
      powershell.exe -NoProfile -Command "Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::$m('$w', 'OnlyErrorDialogs', 'SendToRecycleBin')" >/dev/null 2>&1 || true
      [ -e "$p" ] || continue
    elif [ -L "$p" ]; then
      unlink "$p"; continue
    fi
    mkdir -p "$HOME/.agent-workflow-backup"
    bk="$(mktemp -d "$HOME/.agent-workflow-backup/$(date +%Y%m%d-%H%M%S)-XXXX")"
    mv "$p" "$bk/" || echo "  kept (could not move): $p" >&2
  done
}
