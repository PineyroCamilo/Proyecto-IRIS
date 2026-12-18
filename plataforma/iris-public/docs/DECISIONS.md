# Decisiones · IRIS Public

## Revisión integral (17/12/2026)

**Una composición por página.** Antes todas las páginas interiores repetían la misma cuadrícula de tarjetas. Ahora cada una parte de su contenido: el catálogo es un índice por marca; *Marcas*, tres terrenos comparables de un vistazo; *Contacto*, una pregunta y su destino. `ProductCard` ya no existe: `ProductRow` es la línea del índice y se reutiliza en los relacionados.

**Cada marca muestra sus productos con su propio símbolo.** Open Patio, una arcada donde la luz encendida significa “ya se puede abrir”. Buen Norte, cuatro paradas sobre un mismo sendero (medido en `vw`, porque la línea pasa justo entre el dibujo y el nombre). Piñeyro Autos, los servicios y el enlace directo a cada uno. La luz nunca es el único aviso: el estado también está escrito.

**Lo que se abre, se abre en la luz contraria.** Los paneles (productos, idioma, filtros) son claros sobre página oscura y oscuros sobre página clara. Cuelgan de su borde, sin sombra ni tarjeta flotante. `.drop` define los colores una sola vez.

**Panel de productos.** El enlace *Productos* sigue llevando al catálogo; la flecha de al lado abre los catorce productos por marca.

**Filtros.** Tres desplegables en una línea. Cada opción dice cuántos productos deja, así ninguna elección es a ciegas.

**Capturas reales.** Las páginas de PixelFit y Ábaco muestran la aplicación, no un dibujo. `npm run shots` las rehace en los cinco idiomas. `postbuild` borra las que ninguna página usa, así que producción no contiene imágenes de herramientas sin lanzar. **Al lanzar una herramienta hay que repetirlas:** hoy dicen “Versión de prueba”.

**Home.** Se conservó la dirección aprobada. Cambios: menos recorrido vacío, semillas que se apartan de las palabras en lugar de cruzarlas y uniones entre escenas sin cortes rectos.

**Textos.** Las páginas interiores seguían con la voz anterior a la V2.1.2 (voseo, anécdotas, “en un solo lugar”). Se reescribieron en los cinco idiomas según `BRAND-VOICE.md`. Una prueba impide que vuelva el voseo.

---

# Decisiones de la V2.0

## Diseño

**La idea central: una sola materia, tres marcas.** La flor de IRIS se deshace en semillas y esas mismas semillas se reordenan en el arco de Open Patio, la estrella de Buen Norte y el auto de Piñeyro Autos. Es la arquitectura de marcas contada con movimiento, sin explicarla.

**El símbolo.** Geometría medida sobre `docs/references/iris.jpeg`: ocho pétalos iguales y una pupila, con proporción 1,25:1. Así se lee como flor y como ojo. Los símbolos de Open Patio y Buen Norte se redibujaron desde `brands.jpeg`. El auto es el provisional de esa referencia, no un logotipo definitivo.

**Tipografía del Río de la Plata.** Títulos en Piazzolla (Huerta Tipográfica) y texto en Rambla (Martín Sommaruga, que la llamó como la rambla de Montevideo). Sarala extiende Rambla al devanagari. Árabe: Markazi Text y IBM Plex Sans Arabic. Chino: Noto Serif SC para títulos y la fuente del sistema para el cuerpo. Todas con licencia OFL, servidas localmente.

**Color.** La paleta aprobada, sin agregados, salvo tonos derivados para que el texto chico cumpla contraste AA. El ámbar sale de la luz del símbolo de Open Patio.

**Catorce dibujos propios**, uno por producto, hechos con las mismas piezas que los símbolos. No son capturas ni simulan aplicaciones.

**Movimiento.** Todo vive bajo `data-motion="on"`. Con movimiento reducido, con el control del pie en “No” o sin JavaScript, el sitio queda completo y quieto. No se secuestra el scroll. Los bucles se detienen fuera de pantalla y con la pestaña oculta. El cambio de página abre como un iris en los navegadores que lo soportan.

## Contenido

**Textos de producto.** La V1.0 no tenía descripciones de los diez productos planificados. Las actuales son propuestas redactadas a partir del nombre y la marca, dichas en términos de intención. Necesitan tu validación.

**Nombres de los servicios de Piñeyro Autos.** Marketplace, Financiación, Noticias y Servicios son nombres comunes, así que se traducen. Los nombres de marca y de los diez productos no.

**Estado “en línea”.** El 15/12/2026 se leyeron la portada de pineyroautos.com y las páginas de catálogo, financiación y noticias. La de servicios no permite lectura automática: se usó el enlace que publica la portada. No se publican tasas, precios ni condiciones.

**Nada privado.** El catálogo es una lista escrita a mano, no una exportación de D1. Una prueba falla si en la compilación aparecen códigos internos, rutas `/api/`, proveedores de ingresos o referencias al panel.

## Técnica

**Astro 7, salida estática.** HTML completo por idioma y ruta, sin framework en el navegador. Un solo archivo JavaScript propio (19 KB, 8 KB comprimido).

**Slugs iguales en los cinco idiomas.** Cambiar de idioma conserva la ruta, el producto y los filtros.

**Entrada `/`.** Muestra los cinco idiomas y resalta el del navegador, sin redirigir. Solo lleva directo a un idioma si la persona lo eligió antes. Es el `x-default` de la Home.

**Borradores legales fuera del buscador.** Mientras `legalReviewed` sea `false`, privacidad, términos y accesibilidad muestran el aviso, llevan `noindex` y no entran al sitemap.

**Seguridad.** `postbuild` genera `_headers` con una política de contenido estricta y los hashes exactos de los scripts en línea.

**`npm audit`.** Informa avisos moderados en `css-what`, que Astro trae a través de `svgo`. Es una herramienta de compilación que procesa solo archivos propios y no llega al sitio. La “solución” automática degradaría Astro dos versiones, así que no se aplicó.
