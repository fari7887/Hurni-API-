'use strict';
// POST /api/agent/confirm — fire-and-forget confirmation outcome logging
// (Blueprint §5.2). The app executes the confirmed plan locally; this endpoint
// only verifies the token when it can and logs the outcome. It never blocks
// or repeats execution: a bad/expired/unverifiable token still returns 200
// with verified:false. Auth is the same x-api-key as every endpoint.
const { auth, send, body } = require('../../lib/engine');
const { confirmOutcome } = require('../../lib/agent');

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 200, { ok: true });
  if (!auth(req)) return send(res, 401, { ok: false, error: 'invalid api key' });
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'POST only' });
  let input = {};
  try {
    input = await body(req);
  } catch {
    // Never block on a malformed log call.
    return send(res, 200, { ok: true, logged: false, verified: false, reason: 'invalid_json' });
  }
  try {
    send(res, 200, confirmOutcome(input && typeof input === 'object' ? input : {}));
  } catch {
    send(res, 200, { ok: true, logged: false, verified: false, reason: 'log_failed' });
  }
};
