#!/bin/bash
# Tests the Mac installer on a throwaway Mac (GitHub Actions):  mac.sh dist/Storyloom-<version>-Mac.pkg
# It replaces ~/Storyloom, so it refuses to run anywhere else.
set -u   # no pipefail: "curl | grep -q" would fail when grep stops reading early
[ "${GITHUB_ACTIONS:-}" = true ] || { echo "Only for GitHub Actions: this replaces ~/Storyloom." >&2; exit 1; }
cd "$(dirname "$0")/../.."
pkg="$1"; S="$HOME/Storyloom"; app="$HOME/Applications/Storyloom.app"; fails=0
version="$(sed -n 's/^ *"version": *"\([0-9.]*\)".*/\1/p' package.json)"
check() { if eval "$2"; then echo "ok    $1"; else echo "FAIL  $1"; fails=$((fails + 1)); fi; }
put() { installer -pkg "$pkg" -target CurrentUserHomeDirectory; }
up() { local i; for i in $(seq 45); do curl -fs -m 2 "http://localhost:$1/" 2>/dev/null | grep -q Storyloom && return 0; sleep 1; done; return 1; }
quit_server() { pkill -f 'node server.js'; sleep 2; }
mine() { (cd "$S" && shasum -a 256 config.json vault/Storyloom/story.md notes.txt); }

echo "--- update an old Storyloom"
mkdir -p "$S" && git archive e4930b2 | tar -x -C "$S"
mkdir -p "$S/vault/Storyloom"; echo "my story" > "$S/vault/Storyloom/story.md"; echo mine > "$S/notes.txt"; echo "// my edit" >> "$S/server.js"
cat > "$S/config.json" <<JSON
{
  "vaultPath": "$S/vault",
  "port": 3977,
  "accessKey": "abc123",
  "ai": { "backend": "demo" }
}
JSON
before="$(mine)"
put; check "installs over v22" "[ $? -eq 0 ]"
check "settings and stories are unchanged" '[ "$before" = "$(mine)" ]'
check "program is $version" 'grep -q "\"version\": \"$version\"" "$S/package.json"'
check "the old program files are kept" 'grep -q "my edit" "$S"/.storyloom-update-backup/installer-*/server.js'
check "Node.js is there for this chip only" '[ "$(ls "$S/runtime/bin")" = node ] && [ ! -e "$S/runtime/node-x64" ] && [ ! -e "$S/runtime/node-arm64" ]'
check "the app has its icon" '[ -s "$app/Contents/Resources/Storyloom.icns" ]'
check "the app is signed on its own (ad hoc)" 'codesign --verify --strict "$app"'
check "files belong to you" '[ -z "$(find "$S" "$app" ! -user "$(id -un)" | head -1)" ]'
check "no installer build files are installed" '[ ! -e "$S/installer" ] && [ ! -e "$S/.github" ]'

echo "--- open the app"
open "$app"; check "opening the app starts Storyloom" 'up 3977'
check "it uses the installed Node.js" 'pgrep -fl "node server.js"; lsof -p "$(pgrep -f "node server.js" | head -1)" | grep -q "Storyloom/runtime/bin/node"'
put > /tmp/open.log 2>&1; check "won't install while Storyloom is open" "[ $? -ne 0 ]"
quit_server

echo "--- a newer copy"
sed -i '' 's/"version": "[0-9.]*"/"version": "999.0.0"/' "$S/package.json"
put > /tmp/newer.log 2>&1; check "won't replace a newer version" "[ $? -ne 0 ] && grep -q 999.0.0 '$S/package.json'"

echo "--- a new Mac"
mv "$S" "$HOME/old-storyloom"; rm -rf "$HOME/Applications/Storyloom.app"
put; check "installs on a new Mac" "[ $? -eq 0 ]"
node installer/test/stand-in-ollama.mjs & ollama=$!
sleep 1
(cd "$S" && env -i HOME="$HOME" USER="$USER" TMPDIR="$TMPDIR" PATH=/usr/bin:/bin:/usr/sbin:/sbin /bin/bash setup.command --no-start < /dev/null) | tee /tmp/setup.log
check "setup finishes" 'grep -q "All set" /tmp/setup.log'
check "setup picks Hermes 3" 'grep -q "\"model\": \"hermes3" "$S/config.json"'
check "setup needs no GitHub sign-in" 'grep -q "needs no sign-in" /tmp/setup.log'
open "$app"; check "Storyloom starts after setup" 'up 3000'
quit_server; kill $ollama

echo "--- what macOS says about a downloaded copy (for information)"
cp "$pkg" /tmp/q.pkg; xattr -w com.apple.quarantine "0083;00000000;Safari;" /tmp/q.pkg; spctl --assess --type install -vv /tmp/q.pkg
echo; [ "$fails" -eq 0 ] && echo "All checks passed." || echo "$fails checks failed."
exit "$fails"
