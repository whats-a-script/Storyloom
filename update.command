#!/bin/bash
# Update Storyloom on a Mac: double-click this file. Settings, worlds and saves stay as they are.
main() {
  cd "$(dirname "$0")" || exit 1
  . lib/mac.sh
  printf '\033]0;Update Storyloom\007'
  if ! find_node; then
    echo "  Node.js 22 or newer isn't installed. Run setup.command in this folder first."
    pause_exit 1
  fi
  node update.js
  pause_exit $?
}
main "$@"
