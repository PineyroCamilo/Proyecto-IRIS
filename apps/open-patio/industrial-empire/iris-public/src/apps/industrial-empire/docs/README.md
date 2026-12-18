# Industrial Empire (OP-006)

Juego incremental de Open Patio: de un aserradero en un terreno vacío a una ciudad industrial. Estado: **preproducción**. Solo existe en `npm run dev` y en compilaciones sin `PUBLIC_SITE_URL`; una compilación de producción no lo contiene.

Dirección en pruebas: `/{idioma}/apps/industrial-empire/` (en, zh-hans, hi, es, ar).

## Dos maneras de estar en la misma fábrica

- **A pie**, en primera persona: caminar, correr, saltar, cortar tablas con las propias manos, construir frente al terreno, abrir el tablero de cada edificio, subirse a las cintas y cruzar el río hasta la ciudad. Una partida nueva empieza así.
- **En el mapa**, desde arriba: la vista de la versión 1, para planificar.

Es una sola partida: se cambia con un botón o con la tecla M. Al bajar del mapa con un edificio elegido, se aparece enfrente.

## Primeros pasos

Una partida nueva abre con 12 lecciones cortas (`core/tutor.ts`), de a una por vez en una tarjeta arriba: mirar, caminar hasta el aserradero, cortar, acertar el golpe, hacer una racha de tres, vender, contratar, construir el patio de carga, el horno y la cinta, llevar un pedido en camión y acariciar al gato. Cada una se cumple haciéndola de verdad en el juego y paga en el momento, de 2 a 80 de dinero (257 en total) más 25 ideas por el camión. El pago se ve volar hasta el contador.

- Las que son a pie, en el mapa ofrecen ir a pie o dejarlas para después. Sin WebGL 2 se saltan solas.
- Se puede saltar todo con un enlace de la tarjeta, con confirmación. Quien termina sin saltar gana una hazaña.
- La tarjeta muestra la instrucción del aparato que se está usando: teclado, pantalla táctil o mando.
- Las partidas guardadas con versiones anteriores que ya avanzaron no las ven.

## La historia

Después de los primeros pasos sigue una campaña de 10 capítulos con 6 misiones cada uno (`core/story.ts`), en la misma tarjeta: el primer patio, el taller, hierro y vapor, precisión, cristal, corriente, segundo aire, motores, robots y la ciudad industrial.

- Las misiones piden algo verdadero del juego: un nivel, personas trabajando, cintas, teleféricos, investigaciones, pedidos, edificios del pueblo o entregar parques.
- Cada capítulo cierra con una obra del pueblo que pide materiales; se entregan desde el almacén con el botón de la tarjeta, de a partes. La cantidad se fija cuando empieza la misión: minutos de lo que la planta hace en ese momento, con un mínimo. Si falta un taller para alguno de los materiales, la obra espera y lo dice. Mientras tanto, los camiones no venden lo que la obra necesita.
- Cada misión paga entre 1 y 5 minutos de ingreso, más ideas. Cada capítulo completo suma un 5 % de producción para siempre.
- La última obra, la ciudad industrial, termina la historia con un resumen de la partida. Después la fábrica sigue.

## Qué hay para hacer a pie

Nada de esto vence, castiga ni se compra. Quien no lo hace avanza igual.

- **Golpe justo:** en los talleres, usar cuando la aguja pasa por lo dorado rinde entre 5 y 10 veces más que un toque común. Los aciertos seguidos forman una racha, que sube la paga y el tono. Mantener apretado sigue funcionando, sin racha.
- **El camión:** con un pedido listo, se lo lleva conduciendo hasta la ciudad. Unas luces marcan el camino. Cobra un 25 % más por llegar, un 60 % más con la carga entera o a tiempo, y el doble con las dos cosas; el edificio se levanta enfrente. Los choques fuertes hacen caer cajas. La lista de pedidos sigue entregando al instante, sin ese extra.
- **Teleférico:** desde el pie de un poste en uso se viaja hasta el otro. Espacio para saltar antes.
- **Encomiendas:** un globo deja una cada tanto. Siempre contiene un minuto y medio de producción o, una de cada tres, ideas. No hay azar en el contenido.
- **Puesta a punto:** un taller la pide; se mantiene E y rinde un 50 % más durante 4 minutos.
- **Planos:** seis por parque, dan ideas. **El gato** muestra dónde está el más cercano si se lo acaricia.
- **Hazañas** (`core/feats.ts`): 50 metas a la vista en Empresa. Cada una suma un 2 % de producción para siempre. Cuando la guía no tiene nada que sugerir, propone la más cercana.

| | Escritorio | Teléfono | Mando |
| --- | --- | --- | --- |
| Caminar | W A S D (Mayús corre, espacio salta) | pulgar izquierdo | palanca izquierda |
| Mirar | clic y mover el mouse, o arrastrar; flechas | pulgar derecho | palanca derecha |
| Usar | E, Enter o clic | botón o toque | A (B la segunda acción, X salta) |
| Conducir | W A S D o flechas, espacio frena, H bocina, Q baja, R vuelve a la calle | pulgar izquierdo | gatillos y palanca; cruceta abajo vuelve a la calle |
| Tablero, guía, mapa, paneles | Q, G, M, 1 a 5 | botones | Y abre el mapa |

La mirada se puede invertir en Ajustes. La puntería toma también un edificio apenas al costado del centro y lo sostiene un instante para que no parpadee.

## Cómo está hecho

| Carpeta | Qué hay |
| --- | --- |
| `core/` | Reglas puras, sin pantalla: datos, economía, simulación, pedidos, acciones, guardado, ausencia y guía |
| `art/` | Edificios (18, con 5 etapas), mercancías, paisaje, vehículos y personas |
| `view/` | Plano del terreno, cámara (arrastre, pellizco, rueda, teclado) y dibujo |
| `walk/` | Primera persona: `mold.ts` convierte los dibujos en volúmenes, `place.ts` arma el parque, `gl.ts` lo dibuja con WebGL 2, `stage.ts` ilumina y ubica, `walk.ts` mueve a la persona, `rig.ts` es el camión y sus caminos, `cat.ts` el gato |
| `ui/` | Panel lateral o inferior |
| `i18n/` | Textos en cinco idiomas |
| `game.ts` | Une todo: reloj, guardado, diálogos y ajustes |

La misma función (`core/sim.ts`) calcula el juego en vivo y las horas de ausencia. Los edificios se dibujan una sola vez (`art/`): el mapa los pinta y el recorrido obtiene de las mismas instrucciones sus paredes, techos y choques. Los supuestos económicos están en [ECONOMY.md](ECONOMY.md). No usa dependencias nuevas.

## Origen de los recursos

Todo el arte se dibuja por código, en el mapa y en 3D, con materiales, sombras, cielo y agua calculados en la tarjeta gráfica, y todo el sonido se genera con Web Audio: no hay imágenes, modelos, grabaciones ni bibliotecas de terceros, y no hay archivos en `public/industrial-empire/` porque no hacen falta. Las tipografías son las que ya usa la web (licencias en `public/licenses`). Las mecánicas son convenciones del género; nombres, textos, edificios y sistemas son propios.

## Partidas guardadas

- Dos copias alternadas en `localStorage` (`iris:industrial-empire:a` y `:b`), cada 10 segundos, al construir y al salir. Si una se daña, abre la otra; si se dañan las dos, empieza una nueva y conserva el texto para recuperarlo desde Ajustes.
- Formato `IE6.<base64>.<suma de control>`. Subir `SAVE_VERSION` exige agregar el paso en `migrations` (`core/save.ts`). Al leer se valida cada campo.
- La suma de control detecta errores, no impide hacer trampas.
- Reloj: cada hora se paga una sola vez. Si el reloj retrocede no se paga hasta que alcance el punto anterior; un error de más de 7 días se perdona sin pagar dos veces. Adelantar el reloj sí paga hasta el límite de ausencia: sin servidor no se puede distinguir de una ausencia real.

## Publicidad y medición futuras

Nada de esto está activo, ni hay proveedores, rastreadores o credenciales.

- **Medición:** el juego emite en `document` el evento local `industrial-empire` con `{ name, ... }` (`start`, `build`, `stage`, `research`, `order`, `found`, `tune`, `plan`, `parcel`, `feat`). Nadie lo escucha. Un medidor futuro, anónimo y con consentimiento, se conectaría ahí.
- **Publicidad voluntaria:** el lugar previsto es el panel Empresa, al final, fuera de la fábrica y sin recompensa que cambie el ritmo. No se dejó un espacio vacío visible. La política de `/apps/*` (`connect-src 'none'`) impide cualquier conexión: habría que cambiarla a propósito.

## Pruebas

```
npx vitest run tests/unit/industrial-empire
npx playwright test -c playwright.industrial-empire.config.ts
```

## Limitaciones

- Probado en Chromium de escritorio y con emulación de Pixel 7. No se probó en Safari, Firefox ni en teléfonos físicos.
- La vista a pie necesita WebGL 2. Sin él, o si la tarjeta gráfica falla, el juego sigue en el mapa.
- Los cuadros por segundo de la vista a pie no se midieron en ninguna tarjeta gráfica real. En un parque completo son unos 150 objetos por cuadro y 200 a 270 mil triángulos, sin contar sombras. Si el dispositivo no alcanza, baja la resolución sola; el ahorro de batería quita las sombras.
- Conducir se probó con un piloto automático que llevó un pedido a cada uno de los 24 lugares, no con personas.
- El globo, la encomienda caída, el camión y el gato no se guardan: al volver a abrir están en su lugar inicial. El pedido sigue en la lista.
- A los edificios no se entra: se recorren por fuera.
- Quien pide menos movimiento en su sistema empieza en el mapa. La vista a pie puede marear a algunas personas.
- El rendimiento del mapa se midió en un servidor sin tarjeta gráfica; el consumo real de batería no se midió.
- La campaña se calibró con un robot, no con personas: no se sabe todavía cuánto tarda alguien en cada capítulo ni si las obras se sienten largas o cortas. Los textos de la historia en chino, hindi y árabe no los revisó una persona nativa.
- Las obras se entregan solo desde la tarjeta; a pie no hay un lugar del parque donde entregarlas.
- La partida vive en un navegador. Pasar a otro dispositivo exige exportar e importar. Borrar los datos del navegador borra la partida.
- Funciona sin conexión mientras la pestaña está abierta, pero no hay service worker: para volver a abrir la página hace falta conexión.
- El lienzo no se describe edificio por edificio a un lector de pantalla; las mismas acciones están en el panel Planta.
- Las traducciones al chino, hindi y árabe no las revisó una persona nativa. Algunos títulos chinos usan la tipografía del sistema hasta regenerar el subconjunto (ver [INTEGRATION.md](INTEGRATION.md)).
- Con muchas ventanas encendidas, la noche dibuja más: por eso baja a 30 cuadros por segundo.
- El balance no se probó con personas. Los primeros pasos tampoco: no se midió si enganchan ni cuánto tarda alguien nuevo.
- El mando se probó con uno simulado en el navegador, no con uno físico. La distribución de botones es la estándar de los navegadores; un mando con otra puede quedar cruzado.
