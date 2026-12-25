#!/bin/bash
# Installs Storyloom __VERSION__ on this Mac, or updates the copy that's already here.
#
# Easiest: open Terminal, type  bash  and a space, drag this file into the window, press Return.
#
# Only Storyloom's program files are written. config.json, the vault folder (stories, worlds, saves)
# and anything else in the folder stay as they are. Program files that differ are copied to
# .storyloom-update-backup first.
#
# Optional: --to FOLDER   install there without asking
#           --no-start    don't run setup or start Storyloom afterwards
#
# Made by tools/build-mac-installer.sh. The program itself is packed below the last line of the script.
# Written for the bash version that comes with macOS (3.2), with only tools every Mac has.
NEW_VERSION="__VERSION__"
PAYLOAD_SHA="__SHA256__"

say() { echo "  $*"; }
stop() { echo; say "Nothing was changed: $*"; echo; exit 1; }

# A folder as people type it or drag it into Terminal: spaces around it, quotes, ~ and "\ " for a space.
clean_path() {
  local p="$1"
  p="${p#"${p%%[![:space:]]*}"}"
  while [ "${p% }" != "$p" ] && [ "${p%\\ }" = "$p" ]; do p="${p% }"; done
  case "$p" in
    \'*\') p="${p#?}"; p="${p%?}" ;;
    \"*\") p="${p#?}"; p="${p%?}" ;;
    *) p="$(printf '%s' "$p" | sed 's/\\\(.\)/\1/g')" ;;
  esac
  case "$p" in "~") p="$HOME" ;; "~/"*) p="$HOME/${p:2}" ;; esac
  [ -n "$p" ] || return 0
  case "$p" in /*) ;; *) p="$PWD/$p" ;; esac
  while [ "$p" != "/" ] && [ "${p%/}" != "$p" ]; do p="${p%/}"; done
  printf '%s' "$p"
}

version_of() { sed -n 's/^[[:space:]]*"version"[[:space:]]*:[[:space:]]*"\([0-9.]*\)".*/\1/p' "$1/package.json" 2>/dev/null | head -n 1; }
is_storyloom() { [ -f "$1/server.js" ] && grep -q '"name"[[:space:]]*:[[:space:]]*"storyloom' "$1/package.json" 2>/dev/null; }
is_empty() { [ -z "$(ls -A "$1" 2>/dev/null | grep -v '^\.DS_Store$')" ]; }

# Is version $1 newer than version $2?
newer() {
  local IFS=. i
  local a=($1) b=($2)
  for i in 0 1 2; do
    [ "${a[$i]:-0}" -gt "${b[$i]:-0}" ] && return 0
    [ "${a[$i]:-0}" -lt "${b[$i]:-0}" ] && return 1
  done
  return 1
}

main() {
  local to="" start=1 a
  while [ $# -gt 0 ]; do
    case "$1" in
      --to) [ -n "$2" ] || stop "--to needs a folder."; to="$2"; shift ;;
      --no-start) start=0 ;;
      *) stop "I don't know the option $1." ;;
    esac
    shift
  done
  if [ -z "$STORYLOOM_TEST_INSTALL" ]; then
    [ "$(uname -s)" = "Darwin" ] || stop "this installer is for a Mac. On Windows, use setup.bat from the PC version."
    [ "$(id -u)" -ne 0 ] || stop "run this without sudo, so the files belong to you."
  fi

  printf '\033]0;Install Storyloom\007'
  echo
  echo "Storyloom $NEW_VERSION for Mac"

  # Unpack first, so a damaged download stops here.
  TMP="$(mktemp -d "${TMPDIR:-/tmp}/storyloom-install.XXXXXX")" || stop "I couldn't make a temporary folder."
  trap 'rm -rf "${TMP:?}"' EXIT
  sed '1,/^__STORYLOOM_FILES__$/d' "$SELF" | base64 --decode > "$TMP/files.tgz" 2>/dev/null
  [ "$(shasum -a 256 "$TMP/files.tgz" | cut -d ' ' -f 1)" = "$PAYLOAD_SHA" ] || stop "this installer is damaged or incomplete. Download it again."
  mkdir "$TMP/new" && tar -xzf "$TMP/files.tgz" -C "$TMP/new" || stop "I couldn't unpack the files."
  is_storyloom "$TMP/new" || stop "this installer is incomplete. Download it again."

  if [ -z "$to" ]; then
    is_storyloom "$HOME/Storyloom" && say "Storyloom $(version_of "$HOME/Storyloom") is already in $HOME/Storyloom."
    say "Press Return to use the folder shown, or drag another folder into this window and press Return."
    printf '  Where should Storyloom go? [%s]: ' "$HOME/Storyloom"
    read -r to || stop "no folder was chosen."
  fi
  to="$(clean_path "$to")"
  [ -n "$to" ] || to="$HOME/Storyloom"

  local old="" had=0
  if [ -d "$to" ] && ! is_storyloom "$to" && ! is_empty "$to"; then
    # A folder with other things in it, such as Documents: Storyloom gets its own folder inside.
    to="${to%/}/Storyloom"
  fi
  if is_storyloom "$to"; then had=1; old="$(version_of "$to")"
  elif [ -e "$to" ] && [ ! -d "$to" ]; then stop "$to is a file, not a folder."
  elif [ -d "$to" ] && ! is_empty "$to"; then stop "$to already has something else in it. Run this again and choose another folder."; fi
  [ "$had" -eq 1 ] && newer "$old" "$NEW_VERSION" && stop "$to already has a newer version ($old)."

  # Storyloom has to be closed while its files change.
  . "$TMP/new/lib/mac.sh"
  local port
  if [ "$had" -eq 1 ] && find_node; then
    port="$(cd "$to" && storyloom_port)"
    while storyloom_up "$port"; do
      echo
      say "Storyloom is running. Close its window first. Your finished turns are already saved."
      read -r -p "  Press Return when it's closed. " a || stop "Storyloom is still running."
    done
  fi

  echo
  mkdir -p "$to" 2>/dev/null && [ -w "$to" ] || stop "I can't write in $to. Run this again and choose another folder."
  local backup f saved=0
  backup="$to/.storyloom-update-backup/installer-$(date +%Y-%m-%dT%H-%M-%S)"
  (cd "$TMP/new" && find . -type f | sed 's|^\./||') > "$TMP/list"
  # Copy every file that will change out of the way before replacing the first one.
  while IFS= read -r f; do
    if [ -f "$to/$f" ] && ! cmp -s "$to/$f" "$TMP/new/$f"; then
      mkdir -p "$(dirname "$backup/$f")" && cp -p "$to/$f" "$backup/$f" || stop "I couldn't back up $f."
      saved=1
    fi
  done < "$TMP/list"
  while IFS= read -r f; do
    if ! { mkdir -p "$(dirname "$to/$f")" && cp -p "$TMP/new/$f" "$to/$f.updating" && mv -f "$to/$f.updating" "$to/$f"; }; then
      rm -f "${to:?}/${f:?}.updating"
      echo; say "I couldn't write $to/$f, so the install didn't finish. Your settings and stories weren't touched."
      say "Check that the disk has space, then run this installer again."; echo
      exit 1
    fi
  done < "$TMP/list"
  # The list from an earlier Update Storyloom describes the old files.
  rm -f "${to:?}/.storyloom-files.json"

  if [ "$had" -eq 0 ]; then say "OK  Storyloom $NEW_VERSION is installed in $to"
  elif [ "$old" = "$NEW_VERSION" ]; then say "OK  Storyloom $NEW_VERSION is reinstalled in $to"
  else say "OK  Storyloom is updated from $old to $NEW_VERSION in $to"; fi
  [ "$had" -eq 1 ] && say "Your settings, worlds and saves were not touched."
  [ "$saved" -eq 1 ] && say "The old program files are in $backup"

  rm -rf "${TMP:?}"; trap - EXIT
  [ "$start" -eq 1 ] || exit 0
  cd "$to" || exit 1
  if [ ! -f config.json ]; then exec /bin/bash setup.command; fi
  echo
  read -r -p "  Start Storyloom now? (Y/n) " a || exit 0
  case "$a" in [nN]*) say "Okay. To play, double-click Storyloom on your desktop. If it isn't there, run setup.command."; exit 0 ;; esac
  exec /bin/bash start.command
}
SELF="$0"
main "$@"
exit
__STORYLOOM_FILES__
