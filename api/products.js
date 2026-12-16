const crypto = require('crypto');
const { redis, isDev, send, wrap, body } = require('./_lib');

const CHUNK = 400000;           // ukuran tiap bagian data produk (aman untuk batas Upstash)
const MAX_PRODUCTS = 5000;
const MAX_JSON = 4000000;
const IMG_RE = /^data:(image\/(?:jpeg|webp|png));base64,([A-Za-z0-9+/=]+)$/;
const IMG_URL = /\/api\/image\?id=([a-f0-9]{16,32})/;

function split(str) {
  const out = [];
  let i = 0;
  while (i < str.length) {
    let end = Math.min(i + CHUNK, str.length);
    const c = str.charCodeAt(end - 1);
    if (end < str.length && c >= 0xd800 && c <= 0xdbff) end--; // jangan potong emoji
    out.push(str.slice(i, end));
    i = end;
  }
  return out;
}

async function readList() {
  const n = parseInt(await redis(['GET', 'products:n']), 10);
  if (!n) { // format lama (satu key)
    const old = await redis(['GET', 'products']);
    return old ? JSON.parse(old) : [];
  }
  const parts = await Promise.all(Array.from({ length: n }, (_, i) => redis(['GET', 'products:' + i])));
  return JSON.parse(parts.join('') || '[]');
}

async function writeList(json) {
  const prevN = parseInt(await redis(['GET', 'products:n']), 10) || 0;
  const parts = split(json);
  for (let i = 0; i < parts.length; i++) await redis(['SET', 'products:' + i, parts[i]]);
  await redis(['SET', 'products:n', String(parts.length)]);
  const stale = [];
  for (let i = parts.length; i < prevN; i++) stale.push('products:' + i);
  if (stale.length) await redis(['DEL', ...stale]);
  await redis(['DEL', 'products']);
}

const imgIds = (list) => new Set(list.map((p) => (IMG_URL.exec(p.img || '') || [])[1]).filter(Boolean));

module.exports = wrap(async (req, res) => {
  if (req.method === 'GET') {
    const list = await readList();
    // Link RAW produk PAID hanya terlihat oleh developer.
    const out = isDev(req) ? list : list.map((p) => ({ ...p, raw: p.lic === 'PAID' ? '' : p.raw }));
    return send(res, 200, { ok: true, products: out });
  }

  if (req.method === 'PUT') {
    if (!isDev(req)) return send(res, 401, { ok: false, error: 'Akses developer diperlukan.' });
    const list = body(req).products;
    if (!Array.isArray(list) || list.length > MAX_PRODUCTS || list.some((p) => !p || typeof p !== 'object' || !p.id || !p.name)) {
      return send(res, 400, { ok: false, error: 'Data produk tidak valid.' });
    }

    // Foto lama yang masih berupa data base64 dipindah ke penyimpanan foto terpisah.
    let dropped = 0;
    for (const p of list) {
      if (typeof p.img === 'string' && p.img.startsWith('data:image/')) {
        const m = p.img.length <= 950000 ? IMG_RE.exec(p.img) : null;
        if (m) {
          const id = crypto.randomBytes(12).toString('hex');
          await redis(['SET', 'img:' + id, m[1] + '|' + m[2]]);
          p.img = '/api/image?id=' + id;
        } else { p.img = ''; dropped++; }
      }
    }

    const json = JSON.stringify(list);
    if (json.length > MAX_JSON) return send(res, 413, { ok: false, error: 'Data produk terlalu besar.' });

    let before = [];
    try { before = await readList(); } catch (e) {}
    await writeList(json);

    // Hapus foto yang sudah tidak dipakai produk mana pun.
    try {
      const keep = imgIds(list);
      const gone = [...imgIds(before)].filter((id) => !keep.has(id)).map((id) => 'img:' + id);
      if (gone.length) await redis(['DEL', ...gone]);
    } catch (e) {}

    return send(res, 200, { ok: true, count: list.length, dropped, products: list });
  }

  send(res, 405, { ok: false, error: 'Method not allowed' });
});
