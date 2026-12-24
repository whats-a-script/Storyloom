#!/bin/bash
# Start Storyloom on a Mac: double-click this file. Keep the window open while you play.
main() {
  cd "$(dirname "$0")" || exit 1
  . lib/mac.sh
  printf '\033]0;Storyloom\007'
  if ! find_node; then
    echo "  Node.js 22 or newer isn't installed. Run setup.command in this folder first."
    pause_exit 1
  fi
  local port code
  port="$(storyloom_port)"
  if storyloom_up "$port"; then
    echo "  Storyloom is already running. Opening it in your browser."
    open "http://localhost:$port"
    exit 0
  fi
  wake_ollama
  # Open the browser once Storyloom answers.
  ( i=0; while [ $i -lt 60 ]; do if storyloom_up "$port"; then open "http://localhost:$port"; break; fi; sleep 1; i=$((i + 1)); done ) &
  # Update Storyloom stops the server with code 75 to start the new version.
  export STORYLOOM_LOOP=1
  while :; do
    node server.js
    code=$?
    [ "$code" -eq 75 ] || break
  done
  if [ "$code" -ne 0 ] && [ "$code" -ne 130 ]; then pause_exit "$code"; fi
  exit 0
}
main "$@"
