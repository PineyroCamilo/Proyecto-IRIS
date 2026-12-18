# Cambios

Solo archivos nuevos; ninguno existente de la web fue modificado.

## Versión 5, 2026-12-18

- Campaña (`core/story.ts`): 10 capítulos de 6 misiones que siguen a los primeros pasos y terminan en un final. Cada misión pide algo real del juego y paga al cumplirse.
- Las obras del pueblo (cerca, escuela, puente, estación, mercado, alumbrado, hospital, tranvía, cochera, puerto, torre y la ciudad) piden materiales cada vez más elaborados que se entregan desde el almacén con un botón. Piden minutos de lo que la planta produce al empezar, así que tardan parecido a cualquier ritmo.
- Cada capítulo completo suma un 5 % de producción para siempre; tres hazañas nuevas por capítulos (50 en total).
- Al terminar la última obra aparece el cierre con el resumen de la partida; después se puede seguir jugando.
- La tarjeta se puede achicar. La línea de ayuda vuelve a verse debajo y se corre según el alto de la tarjeta.
- Arreglado: el pago de la tarjeta tapaba la moneda.
- Guardado versión 6. Quien ya jugaba pasa sin cobrar las misiones que ya cumple.

## Versión 4, 2026-12-17

- Primeros pasos (`core/tutor.ts`): 12 lecciones que llevan de la mano desde mirar alrededor hasta la cinta. Cada una paga al cumplirse, con un sonido, un número que vuela hasta el dinero y papeles de colores. Se puede saltar una o todas.
- Las partidas de antes no ven las lecciones; las nuevas sí. Una hazaña más: terminar los primeros pasos sin saltar ninguno (47).
- Controles: caminar algo más rápido, una ayuda de puntería que también toma lo que está apenas al costado, y el objetivo ya no parpadea en el borde de un terreno.
- Mando de consola, mirar invertido (Ajustes), R o el mando para volver el camión a la calle, y un joystick de muestra en el teléfono mientras no se toca.
- El camión dobla con más firmeza a poca velocidad.
- Guardado versión 5; se abren las partidas anteriores.

## Versión 3, 2026-12-17

- Trabajo a mano con ritmo y rachas.
- Un camión para llevar los pedidos a la ciudad, con tiempo y carga.
- Viajes en teleférico, encomiendas en globo y un gato que guía a los planos.
- 46 hazañas con mejora permanente, y la guía las propone.
- Sonidos, sacudidas, papeles de colores y mercancía que salta.
- Los avisos salen uno tras otro en vez de taparse.
- Guardado versión 4; se abren las partidas anteriores.

## Versión 2, 2026-12-17

- Vista en primera persona de toda la fábrica (`walk/`), con el mapa a un botón de distancia.
- Puestas a punto y planos escondidos (`core/rounds.ts`).
- Guardado versión 3; las partidas de las versiones 1 y 2 se abren.
- Corregido: el botón Vender anunciaba más unidades de las que caben en una carga.
- Ajuste nuevo: velocidad de la mirada. Teclas nuevas en el recorrido.

## Versión 1, 2026-12-17

- `src/apps/industrial-empire/`: el juego, su arte, su sonido, sus textos y esta documentación.
- `src/pages/[locale]/apps/industrial-empire.astro`: su dirección en cinco idiomas.
- `tests/unit/industrial-empire/`: 90 pruebas de reglas, guardado, reloj, ritmo y textos.
- `tests/industrial-empire/` y `playwright.industrial-empire.config.ts`: 86 pruebas en navegador, escritorio y teléfono emulado.
- `docs/integration.patch`: cambios propuestos en archivos compartidos, **sin aplicar**.
