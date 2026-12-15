# IRIS Public V2.0 — Especificación de diseño e implementación

## 1. Dirección creativa
Queremos una web memorable, con movimiento abundante pero controlado, que se sienta como una compañía internacional de productos digitales, no una plantilla de agencia, una página SaaS genérica o una réplica del dashboard. La estética original se mantiene: carbón verdoso #202820, oliva #78845F, salvia #C3CEA6, marfil #F5F1E6; Open Patio #EAE5D9, Buen Norte #173C32, Piñeyro Autos #0C2139. Usa la flor IRIS de referencia como motivo visual; reproduce su geometría con SVG cuando sea viable, sin sustituirla por una imagen de fondo del mockup. Tipografía editorial de titulares + sans legible, espacios generosos, jerarquía fuerte, superficies sofisticadas y contraste suficiente. Nada de glassmorphism indiscriminado, neones, exceso de tarjetas idénticas o efectos que sacrifiquen legibilidad.

## 2. Home: secuencia de experiencia
- Navegación global fija/ligera, logo, Home, Brands, Products, About, Contact, selector de idioma; menú móvil accesible. Indicador de página activa, no solo enlaces a anclas.
- Hero a pantalla amplia: eslogan, breve propuesta de valor, CTA Explore our world / Discover products. Flor central animada, pétalos que se despliegan, órbitas y tres marcas conectadas. Movimiento ambiental suave; puntero/parallax únicamente si el dispositivo lo admite. Texto y navegación utilizables desde el primer render; no intro obligatoria.
- Transición narrativa con scroll: del propósito de IRIS a las tres marcas; composición que cambia sin secuestrar el scroll. Microinteracciones que hagan visibles las relaciones, con alternativa estática.
- Ecosistema interactivo: tres tarjetas de marca con identidad propia, color y símbolo, interacción hover/focus/touch; explorar cada marca abre su página, no un callejón sin salida.
- Descubrimiento de productos: selección destacada y catálogo filtrable, búsqueda y estado real; tarjetas visualmente diferenciadas, CTA funcional hacia detalle. No mostrar una aplicación planificada como utilizable.
- Filosofía: herramientas simples, utilidad cotidiana, accesibilidad y confianza; Uruguay como origen, vocación global sin cifras inventadas.
- Cierre con CTA a catálogo y footer completo: navegación, marcas, idioma, contacto, privacidad, términos y accesibilidad. No redes, correos o domicilios inventados.

## 3. Páginas públicas (cada una debe existir realmente)
| Ruta base (anteponer /{locale}) | Contenido y comportamiento |
|---|---|
| / | Home narrativa y animada |
| /brands/ | Vista de ecosistema, comparación por propósito y acceso a 3 marcas |
| /brands/open-patio/ | Identidad Open Patio, herramientas/juegos, catálogo filtrado |
| /brands/buen-norte/ | Identidad Buen Norte, productividad/vida cotidiana, catálogo filtrado |
| /brands/pineyro-autos/ | Presentación de la marca automotriz, actividades y vínculo a dominio oficial si se verifica |
| /products/ | Catálogo con búsqueda, filtros por marca, tipo y disponibilidad; estado vacío y reset; filtros persistidos en URL si es viable |
| /products/{slug}/ | Una ficha para cada entrada pública aprobada: descripción, propósito, marca, disponibilidad, productos relacionados, CTA solo a URL real |
| /about/ | Historia y filosofía verificables de IRIS, las tres marcas, origen y valores; sin historia corporativa ficticia |
| /contact/ | Medio real aprobado por dueño; mientras no exista, estado explícito de contacto pendiente, no formulario que finja enviar |
| /privacy/ | Borrador ajustado a la operación real; identificar asuntos pendientes de revisión legal y responsable, no afirmar cumplimiento sin verificar |
| /terms/ | Borrador de condiciones de uso sujeto a revisión del titular; sin inventar identidad legal |
| /accessibility/ | Compromisos y mecanismos de contacto realmente disponibles, limitaciones conocidas |
| 404 | Página útil localizada con enlaces de recuperación, código HTTP correcto al desplegar |

Los tres últimos documentos son borradores internos para revisión antes del lanzamiento. No presentar políticas ficticias como definitivas. Opcional después de V2: /updates/ si hay novedades reales; no inventar noticias, equipo, prensa, testimonios, premios o carreras. No crear una sección de inversores ficticia. Usa un único sistema de contenido público versionado, independiente de D1. Todo vínculo externo debe ser autorizado/verificado; si no hay enlace disponible, no renderizar un botón engañoso.

## 4. Inventario que se debe conservar
Open Patio: OP-001 PixelFit, OP-002 TimeLedger, OP-003 DocPilot, OP-004 CalcAtlas, OP-005 Cargo Rush, OP-006 Industrial Empire. Buen Norte: BN-001 Monetra, BN-002 ShiftFlow, BN-003 MotorLog, BN-004 IntervalX. Todos estos están planificados. Piñeyro Autos: PA-001 Marketplace, PA-002 Financiación, PA-003 Noticias, PA-004 Servicios; existentes en inventario, integración operativa por verificar. Dominio conocido pineyroautos.com, no modificar. Si se usan descripciones de V1.0, tratar como propuestas de producto y no como funciones verificadas. Crear fichas informativas sin publicar detalles internos; los códigos son IDs estables, no es necesario mostrarlos al visitante. No desarrollar apps ni simularlas en esta fase.

## 5. Internacionalización obligatoria
Ranking por hablantes totales (nativos + segunda lengua), Ethnologue 2026: inglés ~1493 M, mandarín ~1183 M, hindi ~611 M, español ~561 M, árabe estándar moderno ~335 M. Referencia secundaria: https://informopedia.com/guides/what-are-the-most-spoken-languages-in-the-world/ ; fuente del ranking: https://www.ethnologue.com/insights/ethnologue200/ . No confundir con ranking solo nativo; el quinto puede variar por año/criterio.
- Locales: en (English), zh-Hans (简体中文, mandarín escrito simplificado), hi (हिन्दी), es (Español, neutral con origen rioplatense si corresponde), ar (العربية, árabe estándar moderno). Los nombres de marca no se traducen; eslogan canónico EN preservado y versiones naturales en cada locale.
- Selector globo accesible con nombres autóctonos (sin banderas nacionales), en desktop y móvil. Cambio de idioma conserva ruta equivalente, producto y filtros cuando aplique. Preferencia manual prevalece, persiste en almacenamiento local; para ruta explícita, respetar el locale del enlace. En `/` neutral ofrecer/detectar idioma compatible por navegador y usar inglés si no coincide. No redirigir a crawlers ni provocar bucles. Define una estrategia de entrada estática con links visibles a los 5 locales.
- Rutas indexables /en/, /zh-hans/, /hi/, /es/, /ar/ y equivalentes; etiquetas html lang correctas (`zh-Hans`) y dir=rtl para árabe, CSS logical properties, espejado de navegación/íconos direccionales cuando corresponda. No espejar logos. Números, fechas y plurales con Intl. Fuente local o sistema que cubra escrituras latinas, devanagari, china y árabe; verificar glifos, saltos, altura y espaciado.
- Diccionarios separados y tipados, sin texto UI hardcodeado en componentes. Traducir páginas, catálogo y estados, filtros, CTA, menú, errores, alt, aria, títulos y meta descriptions, contenido legal en borrador. No usar widget externo de traducción ni enviar datos a servicios de traducción. Revisar calidad humana antes de publicar; registrar traducciones no verificadas. Test de paridad de claves y detección de strings faltantes. Fallback EN controlado, no ocultar errores de cobertura.
- SEO: páginas pre-renderizadas por locale, `hreflang` recíproco incluyendo x-default, canonical autorreferente por locale, sitemap con alternates, robots.txt, Open Graph localizado, favicon y structured data Organization solo con hechos verificados. Configurar URL base mediante variable/documentación; si no hay dominio confirmado, no inventarlo ni indexar staging. Verificar Google Search Console después del despliegue autorizado; no prometer ranking.

## 6. Sistema de movimiento y experiencia
Motion tokens: microinteracciones ~150–250 ms; transiciones 300–600 ms; animación ambiente más lenta. Entrada hero escalonada, SVG animado, partículas discretas, scroll reveal con IntersectionObserver, transiciones entre vistas, hover de cards con profundidad sutil, botones responsivos y menú móvil animado. Usa transform/opacity y pausa loops fuera de viewport/pestaña oculta. Prefiere CSS/Web Animations y SVG; librería solo si aporta valor medible. No scroll hijacking, flashes rápidos, audio automático, pantallas de carga artificiales, bloqueo del teclado, cursores custom obligatorios ni animaciones infinitas que distraigan de leer. Respeta `prefers-reduced-motion` (sin parallax, loops decorativos ni desplazamientos grandes); control opcional para reducir movimiento. Interacciones también funcionan con teclado y toque. Contenido crítico no depende de JS ni de esperar animaciones.

## 7. Calidad técnica y despliegue
- Diseño responsive desde 320 px, probar 375/390, 768, 1280 y 1440; sin overflow lateral ni texto cortado en los cinco idiomas. Contraste WCAG AA como objetivo, focus visible, skip link, semántica, targets táctiles adecuados, diálogo con escape/restauración de foco si se usa, navegación funcional sin hover.
- Objetivos de rendimiento, no afirmaciones sin medición: LCP <=2.5 s, INP <=200 ms, CLS <=0.1 en condiciones representativas; Lighthouse móvil >=90 donde sea viable. Medir y reportar entorno. Lazy load no crítico, assets optimizados, evitar JS y fuentes enormes, sin dependencias remotas innecesarias.
- Web pública se despliega separadamente en Cloudflare Pages o estáticos equivalentes. Nunca publicar raíz del ZIP/control center, secretos, seeds o referencias privadas. No copiar `/api/*` al frontend público. No usar endpoints D1 como catálogo; futura publicación desde panel mediante exportación explícita allowlist y aprobación, fuera del alcance inicial. Analytics solo tras configuración real, revisión de privacidad y consentimiento cuando corresponda; no inventar GA4/AdSense ni agregar rastreadores por defecto.
- Conserva los scripts privados y `.dev.vars.example`. Para instalación privada `npm ci`, copiar ejemplo a `.dev.vars` local (solo variables propias), `npm run cf:typegen`, `npm run db:setup`, `npm run dev`. Revisar README y entorno antes de ejecutar. No usar credenciales reales en pruebas. D1/Access remotos pendientes de configurar. No autorizar deploy ni editar DNS automáticamente.

## 8. Plan de ejecución y aceptación
1. Auditar las dos apps y las referencias; documentar decisiones y seleccionar arquitectura pública mínima. Crear sistema visual compartido y navegación real.
2. Implementar Home V2, componentes de movimiento, páginas de marca, catálogo y fichas; about, contacto, páginas legales en borrador y 404. Entregar todas, no solo la Home. Mantener identidad y contenido verificado.
3. Completar 5 locales, RTL, selector persistente, rutas y SEO. Validar contenido y traducciones; reportar pendientes humanos. No añadir idiomas extra en V2 sin aprobación; arquitectura extensible.
4. Ejecutar build y pruebas en instalación limpia; test de enlaces, rutas y paridad de traducciones; smoke test de selector, filtros, menú, teclado, reduced motion, viewport y RTL (Playwright si disponible). Verificar que no salen datos privados en artefacto público. Si puedes, capturas reales Home desktop/móvil y árabe; no sustituir pruebas por mockups.
5. Ejecutar checks privados si entorno/dependencias lo permiten: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run deploy:dry` (solo dry-run sin publicar; si requiere autenticación no forzarla). No alterar la app privada por problemas de herramientas sin documentar. Entregar informe exacto de lo que pasó/falló/no se ejecutó.

## 9. Backlog privado, separado de la web
Revisar en fase posterior: sync que solo selecciona connected tras marcar error, reintentos con backoff e idempotencia, evitar solapamiento de ámbitos GA4/AdSense, alertas deduplicadas, permisos por marca, metas/presupuestos y conversión monetaria explícita. Estos son candidatos de auditoría, no declarar solucionados. No modificar auth ni métricas para dar apariencia de funcionamiento. Conservar módulos y rutas actuales: Inicio, Marcas, Productos y ficha, Analítica, Revenue, Tiempo, Finanzas, Roadmap, Automatización, Infraestructura, Integraciones, Configuración. Priorizar seguridad y estabilidad antes de despliegue privado. La tarea central de este handoff es la experiencia pública internacional; no añadir Liberty Center al sitio público.

## 10. Entregable final para el propietario
ZIP limpio, archivos fuente y lockfile, documentación de ejecución/despliegue separado, lista de rutas y traducciones, pruebas y capturas si se hicieron, pendientes (dominio, contacto, logotipo oficial, revisión legal/lingüística, producción), registro de decisiones. Debe poder abrir el proyecto y navegar, no recibir exclusivamente un informe. No incluir node_modules, .git, dist, .wrangler, .env, .dev.vars ni datos locales.
