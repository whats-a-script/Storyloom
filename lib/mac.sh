# Shared by setup.command, start.command and update.command on a Mac. Written for the bash
# version that comes with macOS (3.2), with only tools every Mac has.

pause_exit() {
  echo
  read -r -p "  Press Return to close this. " _
  exit "${1:-1}"
}

node_ok() {
  [ -n "$1" ] && [ -x "$1" ] || return 1
  local v
  v="$("$1" -p 'process.versions.node.split(".")[0]' 2>/dev/null)" || return 1
  case "$v" in ''|*[!0-9]*) return 1 ;; esac
  [ "$v" -ge 22 ]
}

# Put a Node.js 22 or newer first on the PATH: the copy the Storyloom installer adds (the scripts run
# from the Storyloom folder), Node's own installer's, Homebrew's or nvm's.
find_node() {
  local n
  for n in "$PWD/runtime/bin/node" "$(command -v node 2>/dev/null)" /usr/local/bin/node /opt/homebrew/bin/node /opt/homebrew/opt/node@*/bin/node /usr/local/opt/node@*/bin/node "$HOME"/.nvm/versions/node/*/bin/node; do
    if node_ok "$n"; then
      PATH="$(dirname "$n"):$PATH"
      export PATH
      return 0
    fi
  done
  return 1
}

storyloom_port() {
  node -e 'let p=3000;try{p=+JSON.parse(require("fs").readFileSync(process.env.STORYLOOM_CONFIG||"config.json","utf8")).port||3000}catch{}console.log(p)'
}

# Is Storyloom (and not some other program) answering on this port?
storyloom_up() {
  curl -fs -m 2 "http://localhost:$1/" 2>/dev/null | grep -q "Storyloom"
}

# Open the Ollama app if it's installed but not running. Not needed with Claude as the storyteller.
wake_ollama() {
  grep -Eq '"backend"[[:space:]]*:[[:space:]]*"(claude|demo)"' "${STORYLOOM_CONFIG:-config.json}" 2>/dev/null && return 0
  curl -fs -m 2 http://127.0.0.1:11434/api/tags >/dev/null 2>&1 && return 0
  if [ -d /Applications/Ollama.app ] || [ -d "$HOME/Applications/Ollama.app" ]; then
    echo "  Opening Ollama, which runs the storyteller..."
    open -g -a Ollama 2>/dev/null
  fi
  return 0
}
