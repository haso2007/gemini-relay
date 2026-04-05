import { createGeminiSession, disconnect } from '../../skills/gemini-skill/src/index.js';

export async function startGeminiSession({ model = 'pro', mode = 'temp' } = {}) {
  const { ops } = await createGeminiSession();
  try {
    await ops.probe().catch(() => ({}));
    if (mode === 'temp' && typeof ops.clickTempChat === 'function') {
      await ops.clickTempChat().catch(() => ({ ok: false }));
    }
    if (model === 'pro') {
      if (typeof ops.switchToModel === 'function') {
        await ops.switchToModel('pro').catch(() => ({ ok: false }));
      }
      if (typeof ops.ensureModelPro === 'function') {
        await ops.ensureModelPro().catch(() => ({ ok: false }));
      }
    }
    return { ok: true, model, mode };
  } finally {
    disconnect();
  }
}

export async function sendToGemini(text) {
  const { ops, page } = await createGeminiSession();
  try {
    const before = await ops.getLatestTextResponse().catch(() => ({ ok: false, index: -1, text: '' }));

    const ready = await waitUntilIdle(ops, 180000, 800);
    if (!ready?.ok) {
      return { ok: false, error: 'not_ready_to_send', detail: ready };
    }

    const fill = await ops.fillPrompt(text).catch(e => ({ ok: false, error: String(e) }));
    if (!fill?.ok) {
      return { ok: false, error: 'fill_failed', detail: fill };
    }

    const submitReady = await waitUntilSubmitReady(ops, 10000, 300);
    if (!submitReady?.ok) {
      return { ok: false, error: 'submit_not_ready', detail: submitReady };
    }

    let trigger = await ops.click('sendBtn').catch(e => ({ ok: false, error: String(e) }));
    if (!trigger?.ok) {
      await page.keyboard.press('Enter').catch(() => null);
      trigger = { ok: true, method: 'enter_fallback' };
    }

    const result = await waitForReplyCompletion(ops, before, 180000, 800);
    if (!result?.ok) {
      return { ok: false, error: 'send_failed', detail: result };
    }

    if (result?.text) {
      return { ok: true, reply: result.text };
    }

    const reply = await ops.getLatestTextResponse().catch(() => ({ ok: false }));
    if (reply?.ok && reply?.text && isNewComparedToBefore(reply, before)) {
      return { ok: true, reply: reply.text };
    }

    return { ok: false, error: 'no_new_reply' };
  } catch (e) {
    return { ok: false, error: 'exception', detail: String(e) };
  } finally {
    disconnect();
  }
}

function isNewComparedToBefore(current, before) {
  if (!current?.ok) return false;
  const beforeIndex = typeof before?.index === 'number' ? before.index : -1;
  const beforeText = before?.text || '';
  if (typeof current.index === 'number' && current.index > beforeIndex) return true;
  if ((current.text || '').trim() && (current.text || '').trim() !== beforeText.trim()) return true;
  return false;
}

async function waitForReplyCompletion(ops, before, timeout = 180000, interval = 1000) {
  const start = Date.now();
  let lastStatus = null;
  let bestText = '';
  let bestIndex = null;
  let sawStop = false;

  while (Date.now() - start < timeout) {
    await new Promise(r => setTimeout(r, interval));
    const poll = await ops.pollStatus().catch(() => ({ status: 'unknown' }));
    lastStatus = poll;

    if (poll.status === 'stop') {
      sawStop = true;
    }

    const textResp = await ops.getLatestTextResponse().catch(() => ({ ok: false }));
    if (isNewComparedToBefore(textResp, before)) {
      const cleaned = cleanReplyText(textResp.text || '');
      if (cleaned) {
        bestText = cleaned;
        bestIndex = textResp.ok ? textResp.index : null;
      }
    }

    const finished = sawStop ? poll.status !== 'stop' : (poll.status === 'mic');
    if (finished && bestText) {
      return {
        ok: true,
        elapsed: Date.now() - start,
        finalStatus: poll,
        text: bestText,
        textIndex: bestIndex,
      };
    }
  }

  return {
    ok: false,
    error: 'timeout_waiting_reply_completion',
    finalStatus: lastStatus,
    partialText: bestText || null,
    partialIndex: bestIndex,
  };
}

async function waitUntilIdle(ops, timeout = 300000, interval = 800) {
  const start = Date.now();
  let lastStatus = null;
  while (Date.now() - start < timeout) {
    const poll = await ops.pollStatus().catch(() => ({ status: 'unknown' }));
    lastStatus = poll;
    if (poll.status === 'mic' || poll.status === 'submit') {
      return { ok: true, elapsed: Date.now() - start, finalStatus: poll };
    }
    await new Promise(r => setTimeout(r, interval));
  }
  return { ok: false, error: 'timeout_waiting_idle', finalStatus: lastStatus };
}

async function waitUntilSubmitReady(ops, timeout = 10000, interval = 300) {
  const start = Date.now();
  let lastStatus = null;
  while (Date.now() - start < timeout) {
    const poll = await ops.pollStatus().catch(() => ({ status: 'unknown' }));
    lastStatus = poll;
    if (poll.status === 'submit') {
      return { ok: true, elapsed: Date.now() - start, finalStatus: poll };
    }
    if (poll.status === 'stop') {
      await new Promise(r => setTimeout(r, interval));
      continue;
    }
    await new Promise(r => setTimeout(r, interval));
  }
  return { ok: false, error: 'timeout_waiting_submit_ready', finalStatus: lastStatus };
}

function cleanReplyText(text) {
  if (!text) return '';
  const lines = text.split(/\r?\n/);
  const filtered = [];
  for (const line of lines) {
    const s = line.trim();
    if (!s) {
      filtered.push(line);
      continue;
    }
    if (s === 'Show thinking' || s === 'Gemini said' || s === 'Answer now') continue;
    if (/thinking|analysis/i.test(s) && filtered.length === 0) continue;
    if (s === 'You stopped this response') continue;
    filtered.push(line);
  }
  return filtered.join('\n').trim();
}
