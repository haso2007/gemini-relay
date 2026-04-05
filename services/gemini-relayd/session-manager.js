import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const STATE_FILE = resolve(process.cwd(), 'state', 'sessions.json');

function loadState() {
  if (!existsSync(STATE_FILE)) return { sessions: {} };
  try {
    const raw = readFileSync(STATE_FILE, 'utf8');
    return JSON.parse(raw || '{"sessions":{}}');
  } catch {
    return { sessions: {} };
  }
}

function saveState(state) {
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

export class SessionManager {
  constructor() {
    this.state = loadState();
    if (!this.state.sessions) this.state.sessions = {};
  }

  get(sessionKey) {
    return this.state.sessions[sessionKey] || null;
  }

  list() {
    return this.state.sessions;
  }

  upsert(sessionKey, patch = {}) {
    const now = Date.now();
    const prev = this.get(sessionKey) || {
      sessionKey,
      active: false,
      model: 'pro',
      createdAt: now,
      lastActiveAt: now,
      messageCount: 0,
      transport: 'gemini-skill',
      mode: 'temp'
    };
    const next = {
      ...prev,
      ...patch,
      sessionKey,
      lastActiveAt: now,
    };
    this.state.sessions[sessionKey] = next;
    saveState(this.state);
    return next;
  }

  incrementMessageCount(sessionKey) {
    const s = this.get(sessionKey);
    if (!s) return null;
    return this.upsert(sessionKey, { messageCount: (s.messageCount || 0) + 1 });
  }

  stop(sessionKey) {
    const s = this.get(sessionKey);
    if (!s) return null;
    return this.upsert(sessionKey, { active: false });
  }

  reset(sessionKey) {
    const s = this.get(sessionKey) || { sessionKey, createdAt: Date.now() };
    const next = {
      sessionKey,
      active: false,
      model: 'pro',
      createdAt: s.createdAt || Date.now(),
      lastActiveAt: Date.now(),
      messageCount: 0,
      transport: 'gemini-skill',
      mode: 'temp'
    };
    this.state.sessions[sessionKey] = next;
    saveState(this.state);
    return next;
  }
}
