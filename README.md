# IRIS Control Center V1.1

**IRIS — Independent Product Company**  
**Good things for everyday life.**

Centro privado de inteligencia y operaciones para Open Patio, Buen Norte y Piñeyro Autos. Esta versión amplía V1.0 sin reemplazar su arquitectura, inventario ni códigos permanentes.

## Requisitos

- Node.js 22 o posterior.
- Una base Cloudflare D1 para el entorno que corresponda.
- Cloudflare Access configurado antes de cualquier despliegue privado.
- Credenciales OAuth de Google solamente si se habilitarán GA4 o AdSense.

## Instalación local

```bash
npm ci
copy .dev.vars.example .dev.vars
npm run cf:typegen
npm run db:setup
npm run dev
```

`DEV_AUTH_EMAIL` solo habilita la identidad de desarrollo en `localhost`, `127.0.0.1` o `::1`. No existe un bypass equivalente en producción.

## Comprobaciones

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run deploy:dry
```

Las pruebas se ejecutan localmente en el runtime de Cloudflare Workers con una base D1 aislada. No llaman a Google ni a infraestructura externa.

## Módulos V1.1

- Product Intelligence: ficha integral por producto, historial, disponibilidad, fuentes, finanzas y tiempo.
- Analytics Center: métricas diarias, países, comparaciones y mapeos GA4 verificables.
- Revenue Center: AdSense, atribución directa o separada, estados estimado/confirmado/cobrado.
- Time & Profitability: horas reales, costo imputado, beneficio por hora y clasificación.
- Automation Center: cron diario, ejecuciones, bloqueo idempotente y alertas.
- Infrastructure: inventario y comprobaciones HTTPS de solo lectura.

La operación segura, el alta del propietario y las variables externas están documentadas en [docs/OPERATIONS.md](docs/OPERATIONS.md). El detalle de entrega se encuentra en [docs/V1.1-IMPLEMENTATION.md](docs/V1.1-IMPLEMENTATION.md).

## Límites deliberados

- No se despliega automáticamente.
- AdMob está preparado como proveedor futuro, pero no implementado ni conectado.
- Una integración permanece `disconnected` hasta que sus credenciales funcionen y una consulta real finalice correctamente.
- USD y UYU no se combinan. Una conversión futura deberá referenciar una tasa y fecha explícitas.
- No se realizan cambios sobre repositorios, DNS ni servicios externos de Piñeyro Autos.

No se deben versionar ni exportar `node_modules`, `dist`, `.dev.vars`, `.env`, credenciales o secretos.
