# gemini-relay

A portable Gemini relay bundle for Ubuntu/Linux environments with a local browser.

This repository packages the working pieces needed to run a **Gemini transparent relay** similar to the one validated in OpenClaw:
- `chat-with-gemini` skill entry
- `gemini-relayd` local HTTP relay daemon
- `gemini-skill` browser automation core
- one-command installer

## What this gives you

With this bundle you can build a flow like:
1. Start a Gemini chat session
2. Forward user messages into Gemini
3. Relay Gemini replies back to your own app / bot / workflow
4. Reuse the same Gemini conversation for multi-turn chat

It can also be used for Gemini image generation because the bundled `gemini-skill` supports image generation workflows.

## Repository layout

```text
.
├── install.sh
├── README.md
├── docs/
│   └── gemini-relay-migration-guide.md
├── skills/
│   ├── chat-with-gemini/
│   │   ├── SKILL.md
│   │   └── scripts/relay_client.py
│   └── gemini-skill/
│       ├── .env.example
│       ├── package.json
│       ├── SKILL.md
│       └── src/
└── services/
    └── gemini-relayd/
        ├── control.sh
        ├── gemini-adapter.js
        ├── package.json
        ├── server.js
        └── session-manager.js
```

## Requirements

Recommended target system:
- Ubuntu / Debian / compatible Linux
- Node.js 20+
- Python 3
- Google Chrome / Chromium
- A browser profile that can log in to `https://gemini.google.com`
- Network access to Gemini

If your environment needs a proxy, configure it in `skills/gemini-skill/.env`.

## Quick install

```bash
git clone https://github.com/haso2007/gemini-relay.git
cd gemini-relay
bash install.sh
```

By default it installs into:

```bash
$HOME/.openclaw/workspace/gemini-relay
```

Custom target directory:

```bash
bash install.sh /opt/gemini-relay
```

Skip apt package installation:

```bash
INSTALL_DEPS=0 bash install.sh
```

## Important configuration

After installation, edit:

```bash
<target>/skills/gemini-skill/.env
```

Example:

```env
BROWSER_PATH=/usr/bin/google-chrome
BROWSER_DEBUG_PORT=40821
BROWSER_PROXY_SERVER=http://127.0.0.1:5890
BROWSER_HEADLESS=false
OUTPUT_DIR=./gemini-image
DAEMON_PORT=40225
DAEMON_TTL_MS=1800000
```

### Fields you must verify

- `BROWSER_PATH`: actual browser path on your machine
- `BROWSER_PROXY_SERVER`: set if Gemini requires a proxy
- `BROWSER_HEADLESS`: `false` for visual debugging, `true` for unattended use
- `DAEMON_PORT`: internal browser daemon port

## First-time login requirement

This project automates the Gemini website.
The browser used by this project must already be logged into Google/Gemini.

Do this once manually:
1. Open Chrome / Chromium
2. Visit `https://gemini.google.com`
3. Sign in
4. Confirm Gemini chat works normally

## Testing

### 1. Test the browser daemon

```bash
cd <target>/skills/gemini-skill
node src/daemon/server.js
```

### 2. Start relay daemon

```bash
bash <target>/services/gemini-relayd/control.sh start
bash <target>/services/gemini-relayd/control.sh status
```

### 3. Health check

```bash
python3 <target>/skills/chat-with-gemini/scripts/relay_client.py health
```

### 4. Start a test session

```bash
python3 <target>/skills/chat-with-gemini/scripts/relay_client.py start test-session
```

### 5. Send a test message

```bash
python3 <target>/skills/chat-with-gemini/scripts/relay_client.py send test-session '请只回复两个字：收到'
```

## Default ports

- `40225` → gemini-skill browser daemon
- `40321` → gemini-relayd local relay service
- `40821` → browser debug port

If there is a conflict, update:
- `skills/gemini-skill/.env`
- `skills/chat-with-gemini/scripts/relay_client.py`
- `services/gemini-relayd/control.sh`
- `services/gemini-relayd/server.js`

## Backup guidance

Most important directories:

```bash
skills/chat-with-gemini/
services/gemini-relayd/
skills/gemini-skill/
```

Detailed migration notes are in:

```bash
docs/gemini-relay-migration-guide.md
```

## Practical caveats

1. Browser path differences
2. No Gemini login session
3. Proxy mismatch
4. Port conflicts
5. Copying runtime junk like PID files or logs

## Suggested next improvements

- env-driven relay port instead of fixed constants
- cleaner session persistence semantics
- standalone CLI wrapper
- Dockerfile / docker-compose
- CI sanity checks
