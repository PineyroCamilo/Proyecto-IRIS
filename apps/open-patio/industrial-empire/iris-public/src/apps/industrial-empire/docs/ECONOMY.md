# Economía: supuestos y ritmo medido

Todos los números están en `core/data.ts` y las fórmulas en `core/economy.ts`. El ritmo se comprueba en `tests/unit/industrial-empire/pace.test.ts`: si un cambio saca al juego de estos márgenes, la prueba falla.

## Reglas

| Tema | Regla |
| --- | --- |
| Costo de un nivel | `costo × crecimiento^nivel`; crecimiento de 1,11 a 1,14 en los talleres y mayor en almacén, viviendas y oficina |
| Producción | `ritmo × nivel × 2^hitos × mejoras`; hitos en 10, 25, 50, 75, 100, cada 50 hasta 500 y después cada 100 |
| Personal | sin nadie no se produce; una persona da al menos el 40 % y el equipo completo el 100 % |
| Cadenas | cada material se reparte en proporción a lo que pide cada taller; toda transformación vale al menos 1,5 veces lo que consume |
| Corriente | suma hasta un 50 %; si falta, nunca resta |
| Cinta | lleva la producción al almacén; sin ella el patio se llena y el taller se detiene |
| Teleférico | une dos talleres de una misma cadena: +25 % al que recibe |
| Venta | los camiones llevan primero lo más valioso que sobra; se reserva lo que piden talleres y pedidos |
| Pedidos | no vencen; 100 s de descanso antes del siguiente |
| Ausencia | 4 h, hasta 8, 14 y 24 h con investigación, más 2 h por cada nivel de Continuidad |
| Entrega del parque | desde 600 G ganados y con planta electrónica; patentes `8 × (ganado / 600 G)^0,28` |

| Puesta a punto | un taller llama 100 s después de empezar y 70 s después de cada una; ×1,5 durante 240 s; la llamada no vence |
| Golpe justo | ×5 la tanda manual, +5 % por acierto seguido, hasta ×10 |
| Pedido conducido | +25 %, +60 % o +100 % sobre el pago y las ideas |
| Encomienda | 90 s de ingreso, o 90 s de ideas cada tercera |
| Hazañas | 47, +2 % de producción cada una, permanentes |
| Campaña | 60 misiones en 10 capítulos; cada una paga 60 s de ingreso (150 s las obras, el doble la última del capítulo) con un mínimo, más una o dos veces el valor de un plano en ideas; +5 % de producción por capítulo |
| Obras | minutos de producción del momento: de 4 en la primera a 20 en la última, con un mínimo que se duplica por capítulo |
| Primeros pasos | 12 lecciones, 257 de dinero y 25 ideas en total; el patio de carga, el horno y la cinta se construyen con el dinero propio y la lección paga después |
| Planos | seis por parque; cada uno da el 12 % de la investigación más barata disponible, con un mínimo de 10 ideas |

Atender todas las llamadas durante una hora sube el ingreso entre un 10 y un 55 % según la prueba; las mediciones de abajo no las cuentan.

## Supuestos de las mediciones

Juega un robot (`tests/unit/industrial-empire/bot.ts`) con las mismas acciones que una persona: 1,5 toques por segundo, una decisión cada 2 s en la primera hora y cada 5 s después. Compra lo que se paga antes. Día típico: la primera hora seguida y luego 5 o 6 visitas de 15 minutos, separadas por 2,5 h y una noche de 9 h. Una persona real decide peor y más despacio: estos tiempos son un mínimo razonable, no un promedio.

| Momento | Edificios en pie | Investigaciones | Ganado en total | Pedidos | Parques entregados |
| --- | --- | --- | --- | --- | --- |
| 5 minutos | 7 | 2 | 98,5 k | 4 | 0 |
| 1 hora | 14 | 14 | 5,71 G | 36 | 0 |
| 1 día | 12 (parque nuevo) | 9 | 5,48 T | 86 | 1 |
| 1 semana | 18 | 23 | 10,3 P | 455 | 8 |

Primeras veces: contratar 0,2 min; patio de carga 1,1; ladrillera 1,9; cinta 2,0; oficina técnica 3,0; mina 5,2; fundición y teleférico 5,8; taller mecánico 7,3; central 9,1; cantera 22; vidriería 26; cables 40 min; electrónica 3,5 h; motores 9,2 h; primera entrega posible 11,8 h; robótica 92,8 h.

El robot no conduce, no da golpes justos, no abre encomiendas ni acaricia al gato; sí recibe las hazañas que llegan solas (edificios, personas, producción). Quien juega a pie avanza más rápido que esta tabla, y cuánto más no está medido.

Otras comprobaciones: con 1, 2 y 4 toques por segundo siempre hay algo nuevo cada menos de 110 s en los primeros cinco minutos; tocar mucho adelanta como máximo dos edificios a los cinco minutos; nunca pasan más de 26 h entre dos novedades de la primera semana; un año simulado sin jugar no rompe ningún número.

## Ritmo de la historia

Medido con el mismo robot cuando sigue la tarjeta (gasta primero en lo que pide la misión y entrega las obras): unas 24 misiones en la primera hora sin tutorial, el capítulo 6 al final del primer día y el final cerca del octavo día de juego con visitas diarias. `tests/unit/industrial-empire/story.test.ts` exige entre 15 y 30 misiones la primera hora, el final entre el día 4 y el 11 y ninguna espera mayor a 55 horas.

La espera más larga (unas 49 h) es la línea de tranvía del capítulo 8: el robot entrega parques antes de tener la fábrica de motores en el parque nuevo, y la obra espera ese taller. Una persona que sigue la tarjeta probablemente espere menos; no está medido.

## Lo que no está probado

- El equilibrio no se probó con personas. Los márgenes salen de un robot.
- Después de la primera semana no hay contenido nuevo: siguen los parques, las patentes y los oficios.
- Entre la primera hora y la planta electrónica (3,7 h) el avance es sobre todo de niveles.
