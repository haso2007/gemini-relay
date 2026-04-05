#!/usr/bin/env python3
import json
import subprocess
import sys
import time
import urllib.request
import urllib.parse

from pathlib import Path

BASE = 'http://127.0.0.1:40321'
SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent.parent.parent
CONTROL = str(REPO_ROOT / 'services' / 'gemini-relayd' / 'control.sh')
CONTROL_SHELL = '/bin/bash'


def post(path, payload):
    req = urllib.request.Request(
        BASE + path,
        data=json.dumps(payload).encode('utf-8'),
        headers={'Content-Type': 'application/json'},
    )
    with urllib.request.urlopen(req, timeout=300) as resp:
        return json.loads(resp.read().decode('utf-8'))


def get(path, params=None):
    url = BASE + path
    if params:
        url += '?' + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=30) as resp:
        return json.loads(resp.read().decode('utf-8'))


def daemon_healthy() -> bool:
    try:
        payload = get('/health')
        return bool(payload.get('ok'))
    except Exception:
        return False


def ensure_daemon_running() -> None:
    if daemon_healthy():
        return
    subprocess.run([CONTROL_SHELL, CONTROL, 'start'], check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(20):
        if daemon_healthy():
            return
        time.sleep(0.3)
    raise RuntimeError('gemini-relayd_unavailable')


def clean_reply(text: str) -> str:
    if not text:
        return text
    lines = text.splitlines()
    filtered = []
    for line in lines:
        s = line.strip()
        if s in ('Show thinking', 'Gemini said'):
            continue
        filtered.append(line)
    out = '\n'.join(filtered).strip()
    return out


def main():
    if len(sys.argv) < 2:
        print('usage: relay_client.py <start|send|stop|reset|status|health> ...', file=sys.stderr)
        sys.exit(2)

    cmd = sys.argv[1]

    if cmd == 'health':
        ensure_daemon_running()
        print(json.dumps(get('/health'), ensure_ascii=False))
        return

    if cmd == 'status':
        ensure_daemon_running()
        session_key = sys.argv[2] if len(sys.argv) > 2 else None
        payload = get('/status', {'sessionKey': session_key} if session_key else None)
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return

    if cmd in ('start', 'stop', 'reset'):
        ensure_daemon_running()
        if len(sys.argv) < 3:
            print(f'{cmd} requires sessionKey', file=sys.stderr)
            sys.exit(2)
        session_key = sys.argv[2]
        path = f'/{cmd}'
        payload = {'sessionKey': session_key}
        if cmd == 'start':
            payload.update({'model': 'pro', 'mode': 'temp'})
        print(json.dumps(post(path, payload), ensure_ascii=False, indent=2))
        return

    if cmd == 'send':
        ensure_daemon_running()
        if len(sys.argv) < 4:
            print('send requires sessionKey and text', file=sys.stderr)
            sys.exit(2)
        session_key = sys.argv[2]
        text = ' '.join(sys.argv[3:])
        result = post('/send', {'sessionKey': session_key, 'text': text})
        if result.get('ok') and 'reply' in result:
            print(clean_reply(result['reply']))
            return
        print(json.dumps(result, ensure_ascii=False, indent=2), file=sys.stderr)
        sys.exit(1)

    print(f'unknown command: {cmd}', file=sys.stderr)
    sys.exit(2)


if __name__ == '__main__':
    main()
