const crypto = require('crypto');
const { redis, isDev, send, wrap, body } = require('./_lib');

const RE = /^data:(image\/(?:jpeg|webp|png));base64,([A-Za-z0-9+/=]+)$/;

module.exports = wrap(async (req, res) => {
  if (req.method === 'GET') {
    const id = String((req.query && req.query.id) || '');
    if (!/^[a-f0-9]{16,32}$/.test(id)) return res.status(404).end('Not found');
    const v = await redis(['GET', 'img:' + id]);
    if (!v) return res.status(404).end('Not found');
    const i = v.indexOf('|');
    res.setHeader('Content-Type', v.slice(0, i));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.status(200).send(Buffer.from(v.slice(i + 1), 'base64'));
  }

  if (req.method === 'POST') {
    if (!isDev(req)) return send(res, 401, { ok: false, error: 'Akses developer diperlukan.' });
    const data = String(body(req).data || '');
    const m = data.length <= 950000 ? RE.exec(data) : null;
    if (!m) return send(res, 400, { ok: false, error: 'Format foto tidak valid atau terlalu besar.' });
    const id = crypto.randomBytes(12).toString('hex');
    await redis(['SET', 'img:' + id, m[1] + '|' + m[2]]);
    return send(res, 200, { ok: true, url: '/api/image?id=' + id });
  }

  send(res, 405, { ok: false, error: 'Method not allowed' });
});
