#!/bin/bash
# Makes the Windows installer, dist/Storyloom-<version>-Windows.exe, from a commit of the main branch:
#   bash installer/windows/build.sh [COMMIT]      (default: origin/main)
# Runs in Git Bash on Windows with Inno Setup 6. It isn't signed, so Windows asks for "Run anyway" once.
set -euo pipefail
cd "$(dirname "$0")/../.."
commit="${1:-origin/main}"
version="$(git show "$commit:package.json" | sed -n 's/^ *"version": *"\([0-9.]*\)".*/\1/p')"
git show "$commit:package.json" | grep '"name": *"storyloom-local"' > /dev/null || { echo "$commit is not the PC version." >&2; exit 1; }
tmp="$(mktemp -d)"; trap 'rm -rf "${tmp:?}"' EXIT
mkdir -p "$tmp/program" "$tmp/runtime" dist

git archive "$commit" | tar -x -C "$tmp/program"
rm -rf "$tmp/program/.github" "$tmp/program/installer"
# Never ship anyone's settings or stories.
for f in config.json vault voice node_modules .storyloom-version.json .storyloom-files.json; do
  if [ -e "$tmp/program/$f" ]; then echo "$f is in the commit and must not be installed." >&2; exit 1; fi
done

zip="$(bash installer/fetch-node.sh win-x64.zip "$tmp")"; dir="$(basename "$zip" .zip)"
# Windows' own tar reads zip files; Git Bash has no unzip.
"$(cygpath -u "$SYSTEMROOT")/System32/tar.exe" -xf "$(cygpath -w "$zip")" -C "$(cygpath -w "$tmp")" "$dir/node.exe" "$dir/LICENSE"
mv "$tmp/$dir/node.exe" "$tmp/runtime/node.exe"; mv "$tmp/$dir/LICENSE" "$tmp/runtime/NODE-LICENSE.txt"

args=("-DVersion=$version" "-DProgram=$(cygpath -w "$tmp/program")" "-DRuntime=$(cygpath -w "$tmp/runtime")" "-DOut=$(cygpath -w "$PWD/dist")")
cp installer/icon/Storyloom.ico "$tmp/runtime/storyloom.ico"; args+=("-DIcon=$(cygpath -w "$tmp/runtime/storyloom.ico")")
iscc="$(command -v iscc || true)"
[ -n "$iscc" ] || iscc="$(cygpath -u "${ProgramFiles:-C:\\Program Files}") (x86)/Inno Setup 6/ISCC.exe"
MSYS2_ARG_CONV_EXCL='*' "$iscc" -Qp "${args[@]}" "$(cygpath -w installer/windows/storyloom.iss)"
echo "dist/Storyloom-$version-Windows.exe"
