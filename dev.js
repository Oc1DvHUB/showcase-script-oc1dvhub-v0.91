const crypto = require('crypto');
const { sign, send, wrap, limit, body } = require('./_lib');
const { DEV_PASSWORD } = require('./_config');

const sha = (t) => crypto.createHash('sha256').update(String(t)).digest();

module.exports = wrap(async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Method not allowed' });
  // Pembatas percobaan memakai database; kalau database belum terhubung, login developer tetap jalan.
  try {
    if (!(await limit(req, 'dev', 10, 600))) return send(res, 429, { ok: false, error: 'Terlalu banyak percobaan.' });
  } catch (e) { /* abaikan */ }
  if (!DEV_PASSWORD || !crypto.timingSafeEqual(sha(body(req).password || ''), sha(DEV_PASSWORD))) {
    return send(res, 401, { ok: false, error: 'Password salah.' });
  }
  send(res, 200, { ok: true, token: sign({ r: 'dev' }, 6 * 3600e3) });
});
