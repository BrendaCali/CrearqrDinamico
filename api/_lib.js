// Utilidades compartidas por las funciones de /api (el guion bajo evita que Vercel lo exponga como ruta).
const crypto = require('crypto');

/* ---------- Almacenamiento: Upstash Redis por REST (sin dependencias) ---------- */
function storageConfig() {
  return {
    url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
  };
}

async function redis(cmd) {
  const { url, token } = storageConfig();
  if (!url || !token) { const e = new Error('Falta conectar la base de datos'); e.code = 'NO_STORAGE'; throw e; }
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

function pairsToObject(flat) {
  const o = {};
  for (let i = 0; i + 1 < (flat || []).length; i += 2) o[flat[i]] = flat[i + 1];
  return o;
}

/* ---------- Sesión: token firmado con HMAC ---------- */
function secret() { return process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || ''; }
function sign(payload) { return crypto.createHmac('sha256', secret()).update(payload).digest('base64url'); }

function makeToken() {
  const p = String(Date.now() + 30 * 24 * 3600 * 1000); // vence en 30 días
  return p + '.' + sign(p);
}
function verifyToken(t) {
  if (!secret() || !t) return false;
  const [p, s] = String(t).split('.');
  if (!p || !s) return false;
  const a = Buffer.from(s), b = Buffer.from(sign(p));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  return Number(p) > Date.now();
}
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/* ---------- Respuestas ---------- */
function json(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

function requireAuth(req, res) {
  const h = (req.headers && req.headers.authorization) || '';
  if (!verifyToken(h.replace(/^Bearer\s+/i, ''))) { json(res, 401, { error: 'Sesión vencida. Entra de nuevo.' }); return false; }
  return true;
}

function bodyOf(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  return b && typeof b === 'object' ? b : {};
}

/* ---------- Validaciones ---------- */
function slug(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

// Devuelve el enlace limpio o null si no es válido.
function cleanUrl(u) {
  u = String(u || '').trim();
  if (!u || u.length > 2000) return null;
  if (/^tel:/i.test(u)) return /^tel:\+?[0-9]{6,15}$/i.test(u) ? u : null;
  if (/^mailto:/i.test(u)) return /^mailto:[^\s<>"']+$/i.test(u) ? u : null;
  if (!/^[a-z][a-z0-9+.\-]*:\/\//i.test(u)) u = 'https://' + u;
  try {
    const x = new URL(u);
    if (!/^https?:$/.test(x.protocol)) return null;
    if (!x.hostname.includes('.') && x.hostname !== 'localhost') return null;
    return x.href;
  } catch (e) { return null; }
}

module.exports = { redis, pairsToObject, makeToken, verifyToken, safeEqual, json, requireAuth, bodyOf, slug, cleanUrl, storageConfig };
