const { redis, slug } = require('./_lib');

function page(res, status, title, msg) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + title + '</title><style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center;color:#333}</style></head>' +
    '<body><div><h2>' + title + '</h2><p>' + msg + '</p></div></body></html>');
}

// /r/<código>  ->  redirige al enlace guardado. Usa 302 y no-store para que un cambio de destino se vea al instante.
module.exports = async (req, res) => {
  const code = slug(req.query && req.query.code);
  if (!code) return page(res, 404, 'QR no encontrado', 'Este código no existe.');
  try {
    const cur = await redis(['HGET', 'qr', code]);
    if (!cur) return page(res, 404, 'QR no encontrado', 'Este código no existe o fue eliminado.');
    const { url } = JSON.parse(cur);
    await redis(['HINCRBY', 'hits', code, 1]);
    res.statusCode = 302;
    res.setHeader('Location', url);
    res.setHeader('Cache-Control', 'no-store');
    res.end();
  } catch (e) {
    console.error(e);
    page(res, 503, 'Ahora mismo no disponible', 'Intenta de nuevo en unos segundos.');
  }
};
