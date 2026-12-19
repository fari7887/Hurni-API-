'use strict';
// POST /api/agent — Aiko brain (Blueprint §5 / §5.2).
// Auth: x-api-key header (or Authorization: Bearer) when CHARACTER_API_KEY is set.
const { auth, send, body } = require('../lib/engine');
const { agent } = require('../lib/agent');

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 200, { ok: true });
  if (!auth(req)) return send(res, 401, { ok: false, error: 'invalid api key' });
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'POST only' });
  let input;
  try {
    input = await body(req);
  } catch {
    return send(res, 400, { ok: false, error: 'invalid JSON body' });
  }
  try {
    send(res, 200, await agent(input));
  } catch (e) {
    send(res, e.status || 500, { ok: false, error: e.message });
  }
};
