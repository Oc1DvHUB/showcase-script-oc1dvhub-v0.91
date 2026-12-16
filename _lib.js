const crypto = require('crypto');

const DB_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const DB_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

async function redis(cmd) {
  if (!DB_URL || !DB_TOKEN) throw new Error('Database belum dikonfigurasi (cek env UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN).');
  const r = await fetch(DB_URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + DB_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (j.error) throw new Error('Database error: ' + j.error);
  return j.result;
}

const { DEV_PASSWORD } = require('./_config');
// Kunci penanda token: pakai SESSION_SECRET kalau ada, kalau tidak turunan dari password developer.
const secret = () => process.env.SESSION_SECRET || crypto.createHash('sha256').update('oc1dv|' + DEV_PASSWORD).digest('hex');

function sign(payload, ttlMs) {
  const s = secret();
  if (s.length < 16) throw new Error('SESSION_SECRET belum diset (minimal 16 karakter).');
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlMs })).toString('base64url');
  const sig = crypto.createHmac('sha256', s).update(body).digest('base64url');
  return body + '.' + sig;
}

function verify(token) {
  try {
    const [body, sig] = String(token || '').split('.');
    const s = secret();
    if (!body || !sig || s.length < 16) return null;
    const expect = crypto.createHmac('sha256', s).update(body).digest('base64url');
    const a = Buffer.from(sig), b = Buffer.from(expect);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.exp > Date.now() ? p : null;
  } catch { return null; }
}

const isDev = (req) => {
  const p = verify(req.headers['x-dev-token']);
  return !!(p && p.r === 'dev');
};

function send(res, code, obj) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(code).json(obj);
}

const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) { console.error(e); send(res, 500, { ok: false, error: e.message || 'Server error' }); }
};

// batasi percobaan per IP: true = masih boleh
async function limit(req, name, max, windowSec) {
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const key = `rl:${name}:${ip}`;
  const n = await redis(['INCR', key]);
  if (n === 1) await redis(['EXPIRE', key, windowSec]);
  return n <= max;
}

const body = (req) => (req.body && typeof req.body === 'object' ? req.body : {});

module.exports = { redis, sign, verify, isDev, send, wrap, limit, body };
