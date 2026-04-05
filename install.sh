#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_ROOT="${1:-$HOME/.openclaw/workspace/gemini-relay}"
INSTALL_DEPS="${INSTALL_DEPS:-1}"
APT_GET="${APT_GET:-sudo apt-get}"

log() { printf '\n[gemini-relay] %s\n' "$*"; }
warn() { printf '\n[gemini-relay][warn] %s\n' "$*" >&2; }

install_system_deps() {
  if [[ "$INSTALL_DEPS" != "1" ]]; then
    warn "Skipping apt dependencies because INSTALL_DEPS=$INSTALL_DEPS"
    return
  fi
  if ! command -v apt-get >/dev/null 2>&1; then
    warn "apt-get not found; install Node.js, npm, python3 and Chrome manually"
    return
  fi
  log "Installing base packages"
  $APT_GET update
  $APT_GET install -y python3 python3-pip curl git rsync ca-certificates
}

ensure_node() {
  if command -v node >/dev/null 2>&1; then
    log "Node already present: $(node -v)"
    return
  fi
  warn "Node.js not found. Installing Node 22 via NodeSource."
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  $APT_GET install -y nodejs
}

copy_tree() {
  mkdir -p "$TARGET_ROOT"
  rsync -a --delete \
    --exclude '.git' \
    --exclude 'node_modules' \
    --exclude '.env' \
    --exclude 'logs' \
    --exclude 'state' \
    --exclude 'gemini-image' \
    "$REPO_DIR/" "$TARGET_ROOT/"
}

install_node_deps() {
  log "Installing gemini-skill npm dependencies"
  (cd "$TARGET_ROOT/skills/gemini-skill" && npm install)
  if [[ -f "$TARGET_ROOT/services/gemini-relayd/package.json" ]]; then
    log "Installing gemini-relayd npm dependencies (if any)"
    (cd "$TARGET_ROOT/services/gemini-relayd" && npm install || true)
  fi
}

prepare_env() {
  local env_file="$TARGET_ROOT/skills/gemini-skill/.env"
  if [[ ! -f "$env_file" ]]; then
    cp "$TARGET_ROOT/skills/gemini-skill/.env.example" "$env_file"
    warn "Created $env_file from .env.example — edit BROWSER_PATH / BROWSER_PROXY_SERVER before production use"
  else
    log "Keeping existing $env_file"
  fi
}

print_next_steps() {
  cat <<MSG

[gemini-relay] Install finished.

Next steps:
1. Edit:
   $TARGET_ROOT/skills/gemini-skill/.env
2. Ensure Chrome/Chromium is installed and BROWSER_PATH is correct.
3. Manually log in to https://gemini.google.com once in that browser profile.
4. Test browser daemon:
   cd $TARGET_ROOT/skills/gemini-skill && node src/daemon/server.js
5. Test relay daemon:
   bash $TARGET_ROOT/services/gemini-relayd/control.sh start
   python3 $TARGET_ROOT/skills/chat-with-gemini/scripts/relay_client.py health
6. Test a chat round:
   python3 $TARGET_ROOT/skills/chat-with-gemini/scripts/relay_client.py start test-session
   python3 $TARGET_ROOT/skills/chat-with-gemini/scripts/relay_client.py send test-session '请只回复两个字：收到'

MSG
}

install_system_deps
ensure_node
copy_tree
install_node_deps
prepare_env
print_next_steps
