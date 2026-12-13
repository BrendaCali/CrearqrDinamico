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

    // tel: y mailto: no siempre se abren con una redirección 302; se usa una página que los lanza.
    if (/^(tel|mailto):/i.test(url)) {
      const e = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const isTel = /^tel:/i.test(url);
      const shown = e(url.replace(/^(tel|mailto):/i, ''));
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.end('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<meta http-equiv="refresh" content="0;url=' + e(url) + '"><title>' + (isTel ? 'Llamar' : 'Escribir') + '</title>' +
        '<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center;color:#333}' +
        'a{display:inline-block;margin-top:14px;background:#1f6f5c;color:#fff;text-decoration:none;font-weight:700;font-size:20px;padding:16px 28px;border-radius:14px}</style></head>' +
        '<body><div><p>' + (isTel ? 'Llamando a' : 'Escribiendo a') + '</p><h2>' + shown + '</h2><a href="' + e(url) + '">' + (isTel ? '📞 Llamar' : '✉️ Escribir') + '</a></div>' +
        '<script>location.href=' + JSON.stringify(url).replace(/</g, '\\u003c') + '</script></body></html>');
    }

    res.statusCode = 302;
    res.setHeader('Location', url);
    res.setHeader('Cache-Control', 'no-store');
    res.end();
  } catch (e) {
    console.error(e);
    page(res, 503, 'Ahora mismo no disponible', 'Intenta de nuevo en unos segundos.');
  }
};
