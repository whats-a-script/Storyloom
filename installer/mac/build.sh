#!/bin/bash
# Makes the Mac installer, dist/Storyloom-<version>-Mac.pkg, from a commit of the mac branch:
#   bash installer/mac/build.sh [COMMIT]
# Runs on a Mac with Apple's command line tools. It isn't signed with an Apple developer account, so
# macOS asks for "Open Anyway" once. To sign it later, set SIGN_INSTALLER to a "Developer ID Installer"
# certificate name and SIGN_APP to a "Developer ID Application" one, then notarize the result.
set -euo pipefail
cd "$(dirname "$0")/../.."
commit="${1:-HEAD}"; src=installer/mac
version="$(git show "$commit:package.json" | sed -n 's/^ *"version": *"\([0-9.]*\)".*/\1/p')"
git show "$commit:package.json" | grep '"name": *"storyloom-mac"' > /dev/null || { echo "$commit is not the Mac version." >&2; exit 1; }
tmp="$(mktemp -d)"; trap 'rm -rf "${tmp:?}"' EXIT
root="$tmp/root"; prog="$root/Storyloom"; app="$root/Applications/Storyloom.app/Contents"
mkdir -p "$prog/runtime" "$app/MacOS" "$app/Resources" "$tmp/scripts" "$tmp/resources" dist

git archive "$commit" | tar -x -C "$prog"
# Never ship anyone's settings or stories.
for f in config.json vault node_modules .storyloom-version.json .storyloom-files.json; do
  if [ -e "$prog/$f" ]; then echo "$f is in the commit and must not be installed." >&2; exit 1; fi
done

for chip in arm64 x64; do
  tgz="$(bash installer/fetch-node.sh "darwin-$chip.tar.gz" "$tmp")"
  dir="$(basename "$tgz" .tar.gz)"
  tar -xzf "$tgz" -C "$tmp" "$dir/bin/node" "$dir/LICENSE"
  mv "$tmp/$dir/bin/node" "$prog/runtime/node-$chip"
  mv "$tmp/$dir/LICENSE" "$prog/runtime/NODE-LICENSE.txt"
done

sed "s/__VERSION__/$version/g" "$src/app/Info.plist" > "$app/Info.plist"
install -m 755 "$src/app/Storyloom" "$app/MacOS/Storyloom"
if [ -f installer/icon/storyloom.png ]; then
  set="$tmp/Storyloom.iconset"; mkdir "$set"
  for s in 16 32 128 256 512; do
    sips -z $s $s installer/icon/storyloom.png --out "$set/icon_${s}x${s}.png" > /dev/null
    sips -z $((s * 2)) $((s * 2)) installer/icon/storyloom.png --out "$set/icon_${s}x${s}@2x.png" > /dev/null
  done
  iconutil -c icns "$set" -o "$app/Resources/Storyloom.icns"
fi
codesign --force ${SIGN_APP:+--options runtime --timestamp} --sign "${SIGN_APP:--}" "$root/Applications/Storyloom.app"

for f in preinstall postinstall; do sed "s/__VERSION__/$version/g" "$src/scripts/$f" > "$tmp/scripts/$f"; chmod 755 "$tmp/scripts/$f"; done
for f in welcome conclusion; do sed "s/__VERSION__/$version/g" "$src/resources/$f.html" > "$tmp/resources/$f.html"; done
sed "s/__VERSION__/$version/g" "$src/distribution.xml" > "$tmp/distribution.xml"

# Without this, macOS could "update" a Storyloom.app it finds somewhere else instead.
pkgbuild --analyze --root "$root" "$tmp/components.plist" > /dev/null
plutil -replace 0.BundleIsRelocatable -bool NO "$tmp/components.plist"
pkgbuild --root "$root" --component-plist "$tmp/components.plist" --scripts "$tmp/scripts" \
  --identifier app.storyloom.pkg --version "$version" --install-location / "$tmp/Storyloom-component.pkg"
out="dist/Storyloom-$version-Mac.pkg"
productbuild --distribution "$tmp/distribution.xml" --resources "$tmp/resources" --package-path "$tmp" \
  ${SIGN_INSTALLER:+--sign "$SIGN_INSTALLER"} "$out"
echo "$out"
