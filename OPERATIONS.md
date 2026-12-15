# Operación segura

## Entornos y autenticación

En desarrollo, `APP_ENV=development` permite `DEV_AUTH_EMAIL` únicamente desde hosts locales. En cualquier otro host la autenticación local falla de forma cerrada.

En producción, configura Cloudflare Access y estas variables no secretas:

- `APP_ENV=production`
- `CF_ACCESS_TEAM_DOMAIN=<equipo>.cloudflareaccess.com`
- `CF_ACCESS_AUD=<audience tag de la aplicación Access>`

IRIS valida el JWT de Access, busca el correo en `users` y aplica el rol persistido. `owner` y `admin` pueden escribir; `collaborator` y `viewer` son de solo lectura. Las escrituras provenientes de otro origen son rechazadas.

## Creación del propietario inicial

No hay un propietario predeterminado en producción. Después de crear D1 y antes de abrir Access, sustituye los valores de ejemplo y ejecuta una sola vez:

```bash
npx wrangler d1 execute iris-control-center --remote --command "INSERT INTO users (id,email,display_name,role,active) VALUES ('REEMPLAZAR_UUID','propietario@dominio.com','Propietario IRIS','owner',1);"
```

Usa un UUID generado localmente, una dirección controlada por la empresa y una cuenta protegida con MFA. No copies la identidad local `owner@iris.local`. Para rotar al propietario: crea primero el nuevo usuario, verifica su acceso, y luego desactiva el anterior con `active=0`. Conserva los eventos de auditoría.

## Migraciones

Vista previa local:

```bash
npm run db:migrate
```

Producción, solo con autorización explícita y respaldo verificado:

```bash
npx wrangler d1 migrations apply iris-control-center --remote
```

Las migraciones `0001`–`0003` son acumulativas. V1.1 añade columnas compatibles y tablas nuevas; no elimina datos de V1.0.

## Google Analytics y AdSense

Configura los secretos de servidor únicamente en el entorno autorizado:

```bash
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put GOOGLE_REFRESH_TOKEN
```

El consentimiento OAuth debe incluir acceso de lectura a GA4 y `adsense.readonly`. Desde la interfaz:

1. Asocia el código del producto a `properties/<id>` y, si corresponde, a un flujo.
2. En AdSense, usa `accounts/<id>` y un filtro verificable para atribución directa.
3. Si no existe filtro confiable, selecciona “sin atribuir”.
4. Ejecuta una sincronización manual.
5. Considera la integración conectada solamente si IRIS registra una ejecución correcta y marca el ámbito como verificado.

Los tokens no se guardan en D1 ni se imprimen en logs. AdMob permanece desconectado.

## Automatización

El Cron Trigger `15 6 * * *` se interpreta en UTC. Cada ciclo:

- sincroniza integraciones ya conectadas;
- comprueba URLs de infraestructura registradas;
- detecta fuentes desactualizadas;
- detecta aumentos de gastos superiores al umbral implementado.

Los bloqueos expiran a los diez minutos. Las métricas se insertan con claves únicas y `upsert`, por lo que repetir el mismo rango actualiza el registro canónico en lugar de duplicarlo.

## Respuesta a incidentes

- Error OAuth: revoca o rota el refresh token y mantén el proveedor desconectado hasta una consulta correcta.
- Producto caído: confirma manualmente la URL y el estado externo antes de modificar infraestructura.
- Datos atrasados: revisa `sync_runs`, credenciales y ámbitos. No rellenes vacíos con cero.
- Gasto anómalo: valida los movimientos originales y resuelve la alerta dejando la auditoría intacta.

## Exportaciones

Antes de compartir una copia verifica que no incluya:

- `node_modules/`, `dist/`, `.wrangler/` o `.cloudflare/`;
- `.dev.vars`, `.env*`, tokens, claves o credenciales;
- volcados D1 con usuarios o información operativa privada.
