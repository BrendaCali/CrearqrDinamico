const { redis, pairsToObject, json, requireAuth, bodyOf, slug, cleanUrl } = require('./_lib');

// Datos: hash "qr" (código -> JSON {code,name,url,created,updated}) y hash "hits" (código -> escaneos).

module.exports = async (req, res) => {
  if (!requireAuth(req, res)) return;
  try {
    const b = bodyOf(req);

    /* ---- Listar ---- */
    if (req.method === 'GET') {
      const [qr, hits] = await Promise.all([redis(['HGETALL', 'qr']), redis(['HGETALL', 'hits'])]);
      const h = pairsToObject(hits);
      const list = Object.values(pairsToObject(qr)).map(v => {
        const o = JSON.parse(v);
        o.hits = Number(h[o.code] || 0);
        return o;
      }).sort((a, c) => a.created - c.created);
      return json(res, 200, { items: list });
    }

    /* ---- Crear ---- */
    if (req.method === 'POST') {
      const url = cleanUrl(b.url);
      if (!url) return json(res, 400, { error: 'El enlace no es válido. Ejemplo: https://linkedin.com/in/tu-perfil' });

      let code = slug(b.code);
      if (code) {
        if (await redis(['HEXISTS', 'qr', code])) return json(res, 409, { error: 'Ya existe un QR con ese código.' });
      } else {
        do { code = 'qr' + (await redis(['INCR', 'counter'])); } while (await redis(['HEXISTS', 'qr', code]));
      }
      const now = Date.now();
      const item = { code, name: String(b.name || '').trim().slice(0, 80) || code.toUpperCase(), url, created: now, updated: now };
      await redis(['HSET', 'qr', code, JSON.stringify(item)]);
      return json(res, 201, { item: { ...item, hits: 0 } });
    }

    /* ---- Editar ---- */
    if (req.method === 'PUT') {
      const code = slug(b.code);
      const cur = code && await redis(['HGET', 'qr', code]);
      if (!cur) return json(res, 404, { error: 'Ese QR no existe.' });
      const item = JSON.parse(cur);
      if (b.url !== undefined) {
        const url = cleanUrl(b.url);
        if (!url) return json(res, 400, { error: 'El enlace no es válido. Ejemplo: https://linkedin.com/in/tu-perfil' });
        item.url = url;
      }
      if (b.name !== undefined) item.name = String(b.name).trim().slice(0, 80) || item.code.toUpperCase();
      item.updated = Date.now();
      await redis(['HSET', 'qr', code, JSON.stringify(item)]);
      const hits = Number(await redis(['HGET', 'hits', code]) || 0);
      return json(res, 200, { item: { ...item, hits } });
    }

    /* ---- Borrar ---- */
    if (req.method === 'DELETE') {
      const code = slug((req.query && req.query.code) || b.code);
      if (!code) return json(res, 400, { error: 'Falta el código.' });
      await redis(['HDEL', 'qr', code]);
      await redis(['HDEL', 'hits', code]);
      return json(res, 200, { ok: true });
    }

    json(res, 405, { error: 'Método no permitido' });
  } catch (e) {
    if (e.code === 'NO_STORAGE') return json(res, 503, { error: e.message, code: 'NO_STORAGE' });
    console.error(e);
    json(res, 500, { error: 'Error del servidor' });
  }
};
