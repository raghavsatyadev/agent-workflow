#!/usr/bin/env bash
# Compile a resume .tex to a PDF beside it, keeping aux/log files out of the resume folder.
# Usage: bash build_resume.sh [path/to/resume.tex]
set -euo pipefail
# Default .tex: RESUME_TEX in ~/.agent-local/ats.env (private, outside this repo).
[ -f "$HOME/.agent-local/ats.env" ] && . "$HOME/.agent-local/ats.env"
TEX="${1:-${RESUME_TEX:-}}"
[ -n "$TEX" ] || { echo "Usage: build_resume.sh <resume.tex> (or set RESUME_TEX in ~/.agent-local/ats.env)" >&2; exit 2; }
if [ -n "${LOCALAPPDATA:-}" ] && [ -d "$LOCALAPPDATA/Programs/MiKTeX/miktex/bin/x64" ]; then
  PATH="$LOCALAPPDATA/Programs/MiKTeX/miktex/bin/x64:$PATH"
fi
for _tex in /Library/TeX/texbin "$HOME/Library/TinyTeX/bin/universal-darwin" "$HOME/.TinyTeX/bin/x86_64-linux" /opt/homebrew/bin /usr/local/bin; do
  [ -d "$_tex" ] && case ":$PATH:" in *":$_tex:"*) ;; *) PATH="$PATH:$_tex" ;; esac
done
export PATH
if ! command -v pdflatex >/dev/null 2>&1; then
  echo "pdflatex not found. Install TeX (macOS: brew install --cask basictex; Linux: apt/dnf install texlive-latex-base; Windows: winget install MiKTeX.MiKTeX --scope user)" >&2
  exit 1
fi
DIR=$(cd "$(dirname "$TEX")" && pwd); NAME=$(basename "$TEX" .tex)
BUILD=$(mktemp -d "${TMPDIR:-/tmp}/ats-resume.XXXXXX")
trap 'rm -rf "$BUILD"' EXIT
# MiKTeX/TeX Live on Windows are native programs: give them a C:/... path, not /tmp/...
BUILD_TEX="$BUILD"
command -v cygpath >/dev/null 2>&1 && BUILD_TEX="$(cygpath -m "$BUILD")"
cd "$DIR"
if ! pdflatex -interaction=nonstopmode -halt-on-error -output-directory="$BUILD_TEX" "$NAME.tex" > "$BUILD/build.log" 2>&1; then
  grep -E -A3 "^!" "$BUILD/build.log" >&2 || tail -20 "$BUILD/build.log" >&2
  exit 1
fi
cp "$BUILD/$NAME.pdf" "$DIR/$NAME.pdf"
echo "Built $DIR/$NAME.pdf"
