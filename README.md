# Oc1DvHUB — Vercel + Backend Online

Website showcase produk tanpa login member. Semua orang bisa langsung membuka website. Backend hanya dipakai untuk data produk dan akses Developer.

## Isi folder

- `index.html` — seluruh antarmuka website.
- `api/_config.js` — **tempat mengganti password Developer Access** (`DEV_PASSWORD`). Edit langsung di file ini, tidak perlu env Vercel.
- `api/dev.js` — login Developer Access.
- `api/products.js` — ambil dan simpan data produk (dipecah per bagian, jumlah produk praktis tanpa batas, hingga ribuan).
- `api/image.js` — simpan dan tampilkan foto produk (tiap foto disimpan terpisah).
- `api/_lib.js` — fungsi bersama (database Upstash Redis, token developer, pembatas percobaan).
- `vercel.json`, `package.json`, `.env.example` — konfigurasi deploy.

## Deploy

1. Upload seluruh isi folder ini ke repository GitHub (`index.html`, `api/`, `package.json`, `vercel.json` harus langsung di root repo).
2. Di Vercel: **Add New → Project**, import repository, lalu **Deploy**.
3. Buka **Storage / Marketplace**, buat **Upstash Redis**, hubungkan ke project.
4. Buka **Settings → Environment Variables**, pastikan ada:
   - `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN` (atau `KV_REST_API_URL` dan `KV_REST_API_TOKEN`), terisi otomatis dari langkah 3.
   - `SESSION_SECRET` (opsional) — string acak panjang untuk menandatangani token developer.
5. **Redeploy** dari tab Deployments.

## Catatan

- Login member, buat akun, dan endpoint `/api/login`, `/api/register`, `/api/me` sudah dihapus.
- Foto profil sekarang tersimpan di browser masing-masing pengunjung (tidak lagi di server).
- Link RAW produk PAID hanya terlihat oleh developer. Produk FREE terlihat oleh semua pengunjung.
- Data akun lama (`user:*`) masih ada di Upstash. Boleh dihapus manual lewat Data Browser kalau tidak diperlukan.
- Batas data produk sekitar 900 KB, jadi pakai link gambar, bukan upload langsung.

- Password developer ada di `api/_config.js`. Pakai repository GitHub **Private** supaya password tidak terlihat orang lain.

- Foto produk bisa di-upload (maks 100 MB per file, otomatis dikecilkan ke maks 1600 px supaya ringan) atau ditempel sebagai link.
- Jumlah fitur per produk tidak dibatasi.
