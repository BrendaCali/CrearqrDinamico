# QR dinámicos

App web (pensada para celular) para crear QR cuyo destino puedes cambiar las veces que quieras sin reimprimir.

- El QR lleva siempre `https://TU-DOMINIO/r/qr1` (dirección fija).
- Esa dirección consulta la base de datos y redirige (302, sin caché) al enlace que tengas guardado.
- Desde el panel (`/`) creas QR, cambias su enlace, ves los escaneos, bajas el PNG o imprimes hojas de tarjetas.

## Configuración en Vercel (una sola vez)

1. **Contraseña**: Project → Settings → Environment Variables → agrega `ADMIN_PASSWORD` con la contraseña que quieras.
2. **Base de datos**: Project → Storage → Create → **Upstash Redis** (plan gratis) → Connect Project.
   Vercel agrega solo las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN`.
3. Deployments → ⋯ → **Redeploy**.

## Estructura

- `index.html` — panel (login, lista, crear/editar, tarjetas para imprimir)
- `qrcode.js` — generador de QR (qrcode-generator, MIT)
- `api/login.js` — entrar con contraseña (token firmado, dura 30 días)
- `api/qrs.js` — listar / crear / editar / borrar (requiere sesión)
- `api/r.js` — la redirección pública `/r/<código>`
- `vercel.json` — reescribe `/r/:code` hacia `api/r.js`

## Notas

- Si borras un QR, las tarjetas impresas con él dejan de funcionar.
- No cambies el código de un QR después de imprimir (por eso el código no se puede editar).
