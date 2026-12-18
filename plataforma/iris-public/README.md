# IRIS Public V2.0

Sitio corporativo público de IRIS: 25 páginas en cinco idiomas (inglés, chino simplificado, hindi, español y árabe), estático y sin dependencias en el navegador. No comparte código, datos ni despliegue con el Control Center privado.

## Ejecutarlo

Requiere Node.js 22.12 o posterior. Los comandos son iguales en Windows (PowerShell) y macOS (Terminal), dentro de la carpeta `iris-public`:

```
npm ci
npm run build
npm run serve
```

Abrí http://localhost:4321/. Para editar con recarga automática usá `npm run dev`.

Para verlo sin servidor: `npm run build:local` crea `dist-local/`; abrí `dist-local/index.html` con doble clic. Esa copia es solo para revisar, no para publicar.

| Comando | Qué hace |
|---|---|
| `npm run typecheck` | Tipos de TypeScript y Astro. Falla si a un idioma le falta un texto. |
| `npm test` | Paridad de traducciones, plurales, catálogo y filtros. |
| `npm run test:e2e` | Pruebas en navegador. La primera vez: `npx playwright install chromium`. Deja en `dist/` una compilación de prueba: volvé a correr `npm run build` antes de publicar. |
| `npm run test:pixelfit` | Pruebas en navegador de PixelFit (`docs/PIXELFIT-V1.md`). También recompila `dist/`. |
| `npm run test:abaco` | Pruebas en navegador de Ábaco (`docs/ABACO-V1.md` y `docs/ABACO-ROADMAP.md`). También recompila `dist/`. |
| `npm run assets` | Regenera íconos e imágenes para redes (con `npm run serve` activo). |

## Dónde se cambia cada cosa

| Quiero cambiar… | Archivo |
|---|---|
| Textos de un idioma | `src/i18n/en.ts`, `zh-hans.ts`, `hi.ts`, `es.ts`, `ar.ts` |
| Productos, estados y enlaces | `src/content/catalog.ts` |
| Correo de contacto y estado de los textos legales | `src/content/site.ts` |
| Colores y tipografías | `src/styles/tokens.css` |
| Animación de semillas de la Home | `src/scripts/shapes.ts` (figuras), `seeds.ts` (dibujo), `story.ts` (scroll) |

**Publicar un producto:** en `catalog.ts`, pasá `status` a `'online'` y poné su `url` real. El botón aparece solo en los cinco idiomas. Revisá también los textos que hoy dicen “planificado” en los diccionarios.

**Activar el contacto:** poné la dirección aprobada en `contactEmail`. La página deja de decir que el canal está pendiente. Actualizá además los textos legales que mencionan que no hay canal.

**Cambiar un título en chino:** el tipo de letra de títulos contiene solo los caracteres usados. Si la prueba `chinese titles` falla, regeneralo con `scripts/fonts/build-subsets.py`.

## Publicar (solo con tu autorización)

Sin dominio configurado, el sitio se compila como borrador: `noindex`, `robots.txt` cerrado, sin sitemap ni canonical. Para producción:

1. Confirmá el dominio.
2. En Cloudflare Pages: carpeta raíz `iris-public`, comando `npm run build`, salida `dist`, variable `PUBLIC_SITE_URL=https://tu-dominio` **solo en producción** (no en vistas previas).
3. Verificá `/sitemap.xml`, `/robots.txt` y una página inexistente (tiene que responder 404).
4. Registrá el dominio en Google Search Console y enviá el sitemap.

Nunca publiques la raíz del ZIP ni `iris-control-center`. Solo `iris-public/dist`.

## Documentación

- `docs/DECISIONS.md`: decisiones de diseño y técnica.
- `docs/TEST-REPORT.md`: qué se probó, con qué resultado y qué no se probó.
- `docs/PENDIENTES.md`: lo que depende de vos antes de lanzar.
- `docs/screenshots/`: capturas reales del sitio.
- `archive/v1.0/`: la Home anterior, sin cambios.
