# Informe de pruebas · 15/12/2026

Entorno: Linux, Node 22.23, Chromium sin interfaz. Todo se ejecutó de verdad; lo que no se probó está al final.

## Web pública

| Prueba | Resultado |
|---|---|
| Instalación limpia desde el ZIP (`npm ci`) | Pasa |
| `npm run typecheck` | 0 errores |
| `npm test` | 33 de 33 |
| `npm run test:e2e` | 29 de 29 |
| `npm run build` | 132 páginas |
| Copia local abierta con `file://` | Navega, filtra y cambia de idioma sin errores |

Qué cubren las pruebas de navegador:

- 125 direcciones (25 rutas × 5 idiomas): código 200, idioma y dirección correctos, un solo título principal, canonical, `hreflang` recíproco, títulos y descripciones sin repetir.
- Todos los enlaces internos y archivos responden. El único dominio externo es pineyroautos.com.
- Sin desplazamiento lateral, texto cortado ni errores de consola en 12 páginas × 5 idiomas × 5 anchos (320, 390, 768, 1280 y 1440 px).
- Accesibilidad automática con axe (WCAG 2.2 A y AA) en 12 páginas × 5 idiomas: sin infracciones. Una revisión automática no detecta todas las barreras.
- Teclado, menú móvil, cambio de idioma con filtros, árabe de derecha a izquierda, movimiento reducido, control de animaciones y lectura sin JavaScript.
- Los clics durante la animación de cambio de página o de filtros no se pierden.
- 404 con código correcto y en el idioma de la ruta.
- Ningún código interno, dato de ingresos, ruta de API ni referencia al panel en lo publicado.

### Rendimiento (Lighthouse 13.8, móvil simulado, servidor local)

| Página | Rendimiento | Accesibilidad | Prácticas | SEO | LCP | CLS | Peso |
|---|---|---|---|---|---|---|---|
| Home en inglés | 98 | 100 | 100 | 100 | 0,8 s | 0 | 121 KB |
| Home en español | 99 | 100 | 100 | 100 | 0,8 s | 0 | 121 KB |
| Home en hindi | 99 | 100 | 100 | 100 | 0,8 s | 0,002 | 295 KB |
| Home en árabe | 96 | 100 | 100 | 100 | 0,8 s | 0,001 | 249 KB |
| Home en chino | 92 | 100 | 100 | 100 | 1,1 s | 0 | 260 KB |
| Catálogo en inglés | 100 | 100 | 100 | 100 | 0,8 s | 0 | 84 KB |
| Buen Norte en español | 99 | 100 | 100 | 100 | 0,8 s | 0 | 82 KB |
| PixelFit en inglés | 100 | 100 | 100 | 100 | 0,8 s | 0 | 81 KB |

Son mediciones de laboratorio y varían entre corridas (la Home se movió entre 90 y 99). Las de SEO corresponden a la compilación con dominio de ejemplo: sin dominio, el sitio se marca `noindex` a propósito. El INP no se midió porque requiere uso real.

La narrativa con scroll dibujó a 60 cuadros por segundo de mediana en este entorno, sin GPU; el 5 % más lento bajó a 30.

## Control Center (proyecto original, sin modificar)

| Comando | Resultado |
|---|---|
| `npm ci` | Pasa |
| `npm run typecheck` | Pasa |
| `npm run lint` | Pasa con 247 advertencias previas |
| `npm test` | 7 de 7 |
| `npm run build` | **Falla** |
| `npm run dev` | **Falla** |
| `npm run deploy:dry` | **Falla** |

Las tres fallas tienen una misma causa, ya presente en el paquete recibido: `@cloudflare/vite-plugin` 2.0.3 ignora `wrangler.jsonc`. En una copia aparte, con la versión 1.72.2 pasaron tipos, las 7 pruebas, la compilación y el dry-run; el panel arrancó y su API local respondió con sesión y productos. El arreglo está en `PENDIENTES.md`, sin aplicar.

Los 72 archivos del Control Center son idénticos byte a byte a los recibidos.

## No probado

- Safari, Firefox y teléfonos físicos.
- Lectores de pantalla reales.
- Alojamiento en Cloudflare: el servidor local imita sus reglas de 404 y cabeceras.
- Calidad lingüística por hablantes nativos.
