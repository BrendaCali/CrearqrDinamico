const { json, bodyOf, makeToken, safeEqual } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'Método no permitido' });
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return json(res, 503, { error: 'Falta configurar ADMIN_PASSWORD en Vercel.', code: 'NO_PASSWORD' });

  const { password } = bodyOf(req);
  if (!password || !safeEqual(password, expected)) {
    await new Promise(r => setTimeout(r, 700)); // frena adivinar contraseñas
    return json(res, 401, { error: 'Contraseña incorrecta' });
  }
  json(res, 200, { token: makeToken() });
};
