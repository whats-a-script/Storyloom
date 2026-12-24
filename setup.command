#!/bin/bash
# Set up Storyloom on a Mac.
#
# Easiest: open Terminal, type  bash  and a space, drag this file into the window, press Return.
# (Double-clicking works too, once macOS has been told to allow it. See the README.)
#
# This part makes sure Node.js is there. lib/setup-mac.js does the rest: it explains each step and
# asks before it changes or downloads anything. It's safe to run again.
main() {
  cd "$(dirname "$0")" || exit 1
  if [ ! -f server.js ] || [ ! -f lib/mac.sh ]; then
    echo "  setup.command isn't next to the rest of Storyloom's files. Unzip the whole Storyloom zip, then run setup.command from that folder."
    exit 1
  fi
  . lib/mac.sh
  printf '\033]0;Storyloom setup\007'
  echo
  echo "Storyloom setup for Mac"
  echo "This asks before it installs or downloads anything, and you can run it again any time."
  while ! find_node; do
    echo
    echo "  Storyloom needs Node.js 22 or newer, which isn't on this Mac yet."
    echo "  I can open the Node.js download page. Get the macOS Installer (.pkg) of the LTS version,"
    echo "  open it, and click through with the choices it suggests. Then come back to this window."
    read -r -p "  Open the download page? (Y/n) " a || exit 1
    case "$a" in [nN]*) echo "  Okay. Get Node.js from https://nodejs.org/en/download, then run setup again."; exit 1 ;; esac
    open "https://nodejs.org/en/download"
    read -r -p "  Press Return when Node.js is installed. " a || exit 1
  done
  node lib/setup-mac.js "$@"
  local code=$?
  # 10 means "start Storyloom now", in this same window.
  if [ "$code" -eq 10 ]; then exec /bin/bash start.command; fi
  exit "$code"
}
main "$@"
