const { verify, send, wrap, body } = require('./_lib');

const MAX_SIZE = 100 * 1024 * 1024; // 100 MB

module.exports = wrap(async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Method not allowed' });

  const { handleUpload } = await import('@vercel/blob/client');

  const json = await handleUpload({
    body: body(req),
    request: req,
    onBeforeGenerateToken: async (pathname, clientPayload) => {
      // Hanya developer yang boleh upload. Token developer dikirim lewat clientPayload.
      const p = verify(String(clientPayload || ''));
      if (!p || p.r !== 'dev') throw new Error('Akses developer diperlukan.');
      return {
        allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'],
        maximumSizeInBytes: MAX_SIZE,
        addRandomSuffix: true,
      };
    },
    onUploadCompleted: async () => {},
  });

  send(res, 200, json);
});
