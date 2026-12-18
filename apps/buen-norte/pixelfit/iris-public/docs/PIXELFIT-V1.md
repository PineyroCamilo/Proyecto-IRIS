# PixelFit V1.0

Primera herramienta funcional de Open Patio. Código de inventario: **OP-001**. Estado: **en prueba, sin lanzar**.

Para usarla: `npm install`, `npm run dev` y abrir `http://localhost:4321/es/apps/pixelfit/`, o entrar desde Productos → PixelFit → «Abrir PixelFit».

## Qué hace

- Abre imágenes con selector, arrastre (en toda la página) y pegado.
- Recorta a mano, con teclado o con proporción libre, 1:1, 3:4, 4:3, 16:9 y 9:16.
- Cambia el tamaño por porcentaje o píxeles, con proporción bloqueada o no; 13 medidas para redes.
- Convierte a JPEG, PNG y WebP; controla calidad, peso máximo en KB y color de fondo si se pierde la transparencia.
- Compara antes y después sobre el archivo real, con medidas y pesos reales.
- Edita hasta 50 imágenes juntas; descarga individual o ZIP.
- Los ajustes valen para todo el lote; el recorte se puede corregir imagen por imagen.

## Cambios

- Módulo nuevo en `src/apps/pixelfit/`: `core/` (cálculo, sin interfaz), `ui/`, `i18n/` (5 idiomas), `events.ts`, `PixelFit.astro`, `pixelfit.css`. Sin dependencias nuevas.
- Ruta `/{idioma}/apps/pixelfit/` en los 5 idiomas. Catálogo, inicio y ficha muestran «En prueba»; la ficha abre la herramienta en el mismo idioma. Solo cambiaron los textos de PixelFit.
- `src/apps/registry.ts`: interruptor `launched`. Con `false`, una compilación con `PUBLIC_SITE_URL` **no contiene** la herramienta ni la menciona, y PixelFit sigue como «Planificado».
- `scripts/postbuild.mjs`: permite imágenes y el proceso local de codificación (`blob:`), agrega `connect-src 'none'` en `/apps/*` y borra archivos que ninguna página usa.

## Privacidad

Todo ocurre en el navegador. Nada se guarda ni se envía, y la política `connect-src 'none'` hace que el propio navegador bloquee las conexiones que intente abrir el código de la página. Depende de que el alojamiento aplique `_headers` (Cloudflare Pages lo hace; `npm run dev` no). Los archivos descargados salen sin ubicación GPS ni datos de cámara.

## Pruebas

| Comando | Resultado |
|---|---|
| `npm run typecheck` | 0 errores |
| `npm test` | 60 aprobadas, 1 omitida a propósito (comparar el inglés consigo mismo) |
| `npm run test:pixelfit` | 18 de 18 |
| `npm run test:e2e` (sitio completo, modo producción) | 29 de 29 |
| `npm run build` y `npm run build:local` | Correctos |

Las pruebas de PixelFit descargan los archivos y miden su tamaño, formato, peso y color. Incluyen orientación de cámara, archivos dañados o falsos, ZIP, teclado, táctil, 6 tamaños de pantalla, 5 idiomas y accesibilidad automática.

## Limitaciones

- Solo se probó en Chromium. **Falta probar en Safari (iPhone y Mac) y Firefox reales.**
- Safari no crea WebP: la opción se desactiva y se explica.
- HEIC solo abre donde el navegador lo admite. De las animadas se usa el primer cuadro.
- Máximos: 80 MB y 120 MP por archivo; resultado de 16.384 px por lado y 64 MP (16,7 MP en iPhone).
- El resultado se guarda en color sRGB de 8 bits. La comparación no tiene zoom 1:1.
- No guarda sesiones: recargar o cambiar de idioma borra el trabajo (avisa antes).
- Las medidas de redes se verificaron en diciembre de 2026 con guías de terceros y pueden cambiar. Están en `config.ts`.
- Chino, hindi y árabe necesitan revisión de una persona nativa.

## Publicidad futura

`src/components/AdSlot.astro` reserva un único lugar, en la información bajo la puerta de entrada. Hoy no muestra ni carga nada. Reglas: nunca dentro del editor, nunca junto a la descarga, con espacio reservado para que nada se mueva y rotulado como publicidad. Activarla exige consentimiento donde corresponda, ajustar la CSP de `/apps/*` y actualizar la página de privacidad. Con esa CSP abierta, la garantía de «ninguna conexión» deja de ser técnica: conviene mostrar anuncios solo en páginas sin editor.

## Medición futura para el Control Center

Hoy `events.ts` solo emite avisos dentro de la página; nadie los escucha. El identificador público es `pixelfit`; el Control Center lo asocia a **OP-001**.

| Métrica | Fuente |
|---|---|
| Visitas y sesiones | Analítica de páginas vistas de `/{idioma}/apps/pixelfit/` |
| Ediciones comenzadas | `edit_start` (cantidad) |
| Ediciones completadas | `edit_complete` (cantidad, formato) |
| Descargas | `download` (individual o ZIP, cantidad) |
| Ingresos por publicidad | Informe del proveedor, filtrado por la ruta |

Una edición se considera completada cuando se genera su descarga. Nunca se registran nombres, imágenes, medidas ni texto. Conectar un proveedor requiere los mismos pasos de consentimiento, CSP y privacidad.

## Para lanzarla (requiere autorización del propietario)

1. Probar en iPhone, Mac y Firefox reales, y revisar los idiomas.
2. Cambiar `launched` a `true` en `src/apps/registry.ts`: entran la ruta, el sitemap y el estado «Disponible».
3. Actualizar en los 5 idiomas los textos que dicen que todo Open Patio está planificado: `brands` → `today` y `listTitle`, y el párrafo de Nosotros sobre los diez primeros productos.
4. Adaptar la prueba «a tool that isn’t launched…» de `static.spec.ts`.
5. Actualizar OP-001 en el Control Center.
