# STRATA · Bajo la superficie

Prototipo 0.3 en español para Open Patio. El mapa, los objetos y las partículas se generan localmente en 3D con Three.js. La tipografía usa Lilita One y Nunito. El juego no descarga recursos externos.

## Jugar

Abrí dist/index.html en un navegador de escritorio con WebGL 2. En teléfonos conviene servir el archivo por HTTPS. La vista previa de un archivo en un gestor de descargas puede bloquear JavaScript. Si el equipo se calienta, cambiá a Gráficos · Ahorro en Opciones.

- En PC, arrastrá para mirar y usá WASD o flechas para caminar. Mantené clic o espacio sobre una veta para romperla. Al tocar una veta lejana se inicia el acercamiento. Si hay obstáculos, rodealos con los controles.
- En teléfono, movete con la palanca izquierda y arrastrá sobre el mundo para mirar. Mantené presionado el pico para excavar.
- 1 abre la mochila, 2 el taller, 3 las mejoras, 4 la colección. Q abre expediciones. M abre el mapa. Esc cierra el panel o abre la pausa.
- Vendé en la mochila o mandá el lote al taller para duplicar su valor. Mientras trabaja, seguí excavando o tocá Pulir a mano. Acertar al arco dorado recorta 6 segundos. No se pierde nada por fallar.
- Abrí las geodas de la mochila y reclamá los premios de expediciones. Viajá desde Mejoras o Pausa. La primera zona nueva requiere pico 2 y 125 monedas. La siguiente requiere pico 3 y 490 monedas.
- La perforadora produce cuarzo cada 90 segundos, hasta ocho horas acumuladas fuera de la partida. Los tiempos dependen del reloj del dispositivo.

## Guardado

Guardado local por navegador en openpatio.strata.01. Exportá una copia JSON desde Opciones antes de cambiar de archivo, equipo o dominio. Importar sustituye el avance anterior con confirmación. Los datos no se sincronizan. Las compras simuladas no cobran nada y las chispas de prueba no tienen límite. No se incluyen pagos, anuncios, registro de usuario ni analítica.

## Proyecto e integración

Ejecutá npm ci y npm run build desde la raíz del proyecto con Node 22 o 24. El script genera dist/index.html y el directorio IRIS. Para volver a editar, trabajá en src. Las licencias se incluyen en el HTML y en IRIS/iris-public/public/strata-03/LICENSES.txt.

El directorio IRIS es un módulo aditivo para una copia de IRIS V3. Conservá el registro y catálogo compartidos. Copiá su carpeta iris-public encima de la del proyecto y compilá en modo de prueba sin PUBLIC_SITE_URL. La ruta /es/apps/strata/ utiliza archivos externos del mismo origen para respetar las restricciones de scripts. El juego no se añade automáticamente al catálogo ni se activa en producción. Los recursos públicos, si se despliegan, podrían seguir disponibles por URL. Para esta entrega no se realizó ningún despliegue.

## Pruebas opcionales

En un entorno Linux compatible, instalar las herramientas con npm install --no-save playwright-core@1.66.0 @sparticuz/chromium@158.0.1. Después de compilar, ejecutar node tests/flow.mjs y node tests/progression.mjs. La primera prueba usa Chromium con ventana móvil, teclado, acciones de la interfaz y guardado. La segunda instrumenta una copia temporal y adelanta el posicionamiento y los golpes para comprobar la economía de los tres sectores sin usar la tienda. Ambas pruebas se deben ejecutar en un entorno de desarrollo aislado. No incluyen pruebas de rendimiento en GPU de teléfonos reales.

## Alcance

Esta versión permite comprobar la sensación de picar, el movimiento, la progresión y el taller. Las zonas comparten el campamento y tienen distintos recorridos de vetas, iluminación y ambientación. No hay todavía una campaña larga, cuentas en servidor ni compras con dinero real. Los valores y los tiempos son iniciales y quedan sujetos a pruebas con jugadores.

## 0.2 · Ecos

La primera roca inicia un rastro dorado. Seguí el diamante o tocá Eco para orientarte y caminar hacia él. Rompé tres vetas señaladas en esa zona. No hay límite de tiempo. El premio incluye una reliquia, monedas y hasta ocho segundos de descuento si hay un lote activo. Las vetas normales siguen dando recursos. Después de conseguir la reliquia, las siguientes cadenas se inician al romper una roca cuando el contador de roturas es múltiplo de tres.

En Colección, tocá un hallazgo y arrastrá para girarlo. Guardar imagen 9:16 exporta una composición vertical de 1080 × 1920 píxeles. No publica ni envía datos. Las imágenes de ejemplo incluidas en la carpeta postales se generaron con el visor y una partida de prueba.

Las versiones 0.1, 0.2 y 0.3 usan la misma clave local en un origen compartido. Para mover el avance entre archivos, abrí la versión anterior y elegí Opciones → Exportar partida. En 0.2, usá Opciones → Importar partida. El progreso del rastro y las reliquias empiezan en cero si el respaldo es anterior.

## Sonido de la edición 0.2
El primer toque o clic habilita Web Audio. En Opciones podés mezclar efectos, ambiente y música. Los volúmenes quedan en el navegador, separados del respaldo de partida. El silencio general se guarda con la partida. Al ocultar la pestaña se suspende el audio. Los sonidos se sintetizan en src/audio.js. La muestra de 19 segundos usa esos instrumentos con una secuencia programada de las tres zonas y una ganancia adicional de 5 dB.

## 0.3 · Destellos
El movimiento del pico empieza antes del impacto. El primer ejemplar de cada mineral aparece en 3D con una breve secuencia sonora y se guarda automáticamente. Los siguientes se recogen sin la presentación. El modo de juego y el guardado de la 0.2 siguen disponibles. El clip se renderizó en Chromium con controles programados y tiempo por fotograma, a 396 × 704, escalado a 720 × 1280 con audio estéreo sintetizado por el juego y ganancia de 4 dB. No es una medida de rendimiento en un dispositivo físico.
