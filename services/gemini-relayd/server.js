import http from 'node:http';
import { SessionManager } from './session-manager.js';
import { startGeminiSession, sendToGemini } from './gemini-adapter.js';

const HOST = '127.0.0.1';
const PORT = 40321;
const sm = new SessionManager();

function json(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function collectBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error('body_too_large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url.startsWith('/health')) {
      return json(res, 200, { ok: true, service: 'gemini-relayd' });
    }

    if (req.method === 'GET' && req.url.startsWith('/status')) {
      const url = new URL(req.url, `http://${HOST}:${PORT}`);
      const sessionKey = url.searchParams.get('sessionKey');
      if (!sessionKey) {
        return json(res, 200, { ok: true, sessions: sm.list() });
      }
      return json(res, 200, { ok: true, session: sm.get(sessionKey) });
    }

    if (req.method === 'POST' && req.url === '/start') {
      const body = await collectBody(req);
      const { sessionKey, model = 'pro', mode = 'temp' } = body;
      if (!sessionKey) return json(res, 400, { ok: false, error: 'sessionKey_required' });
      const started = await startGeminiSession({ model, mode });
      if (!started.ok) return json(res, 500, started);
      const session = sm.upsert(sessionKey, { active: true, model, mode });
      return json(res, 200, { ok: true, active: true, session });
    }

    if (req.method === 'POST' && req.url === '/send') {
      const body = await collectBody(req);
      const { sessionKey, text } = body;
      if (!sessionKey) return json(res, 400, { ok: false, error: 'sessionKey_required' });
      if (!text) return json(res, 400, { ok: false, error: 'text_required' });
      const session = sm.get(sessionKey);
      if (!session?.active) return json(res, 409, { ok: false, error: 'session_not_active' });
      const reply = await sendToGemini(text);
      if (!reply.ok) return json(res, 500, reply);
      sm.incrementMessageCount(sessionKey);
      return json(res, 200, { ok: true, sessionKey, reply: reply.reply });
    }

    if (req.method === 'POST' && req.url === '/stop') {
      const body = await collectBody(req);
      const { sessionKey } = body;
      if (!sessionKey) return json(res, 400, { ok: false, error: 'sessionKey_required' });
      const session = sm.stop(sessionKey);
      return json(res, 200, { ok: true, stopped: true, session });
    }

    if (req.method === 'POST' && req.url === '/reset') {
      const body = await collectBody(req);
      const { sessionKey } = body;
      if (!sessionKey) return json(res, 400, { ok: false, error: 'sessionKey_required' });
      const session = sm.reset(sessionKey);
      return json(res, 200, { ok: true, reset: true, session });
    }

    return json(res, 404, { ok: false, error: 'not_found' });
  } catch (e) {
    return json(res, 500, { ok: false, error: 'server_error', detail: String(e) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`gemini-relayd listening on http://${HOST}:${PORT}`);
});
