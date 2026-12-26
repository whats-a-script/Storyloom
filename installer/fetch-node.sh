#!/bin/bash
# Downloads Node.js from nodejs.org and checks it against the published checksum:
#   fetch-node.sh <file name> <folder>
set -euo pipefail
version="$(cat "$(dirname "$0")/node-version")"
base="https://nodejs.org/dist/v$version"; file="node-v$version-$1"
curl -fsSL --retry 3 -o "$2/$file" "$base/$file"
curl -fsSL --retry 3 -o "$2/SHASUMS256.txt" "$base/SHASUMS256.txt"
want="$(awk -v f="$file" '$2 == f { print $1 }' "$2/SHASUMS256.txt")"
sum="shasum -a 256"; command -v shasum > /dev/null || sum=sha256sum   # Git Bash on Windows has only sha256sum
have="$($sum < "$2/$file" | cut -d ' ' -f 1)"
[ -n "$want" ] && [ "$want" = "$have" ] || { echo "$file doesn't match its checksum." >&2; exit 1; }
echo "$2/$file"
