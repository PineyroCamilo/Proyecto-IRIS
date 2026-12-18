# Ábaco · Fases 1 a 3

Herramienta funcional de Open Patio, antes llamada CalcAtlas y después Mathora. Código de inventario: **OP-004**. Estado: **en prueba, sin lanzar**. Lo que sigue está en `ABACO-ROADMAP.md`.

Para usarla: `npm install`, `npm run dev` y abrir `http://localhost:4321/es/apps/abaco/`.

## Cambio de nombre

- Nombre, ficha, catálogo, textos, metadatos, rutas y módulo (`src/apps/abaco/`) pasaron a Ábaco. No quedan dos productos.
- Las direcciones viejas (`calcatlas` y `mathora`, en `/apps/` y `/products/`) redirigen con 301, en desarrollo y en producción. Única lista: `scripts/redirects.mjs`.
- El Control Center no se tocó: ahí OP-004 sigue figurando como CalcAtlas. Una prueba lo registra como pendiente.
- La marca se escribe **Ábaco**, con tilde, en los cinco idiomas. En direcciones y archivos va sin tilde: `abaco`.
- **Antes de lanzar, revisar el nombre:** es una palabra común y hay marcas «Abaco» registradas para software en Estados Unidos (por ejemplo ABACO GROUP, clases 9, 41 y 42). Conviene consultar a un especialista en marcas y, quizá, usar «Ábaco de IRIS».

## Espacios de trabajo

`src/apps/abaco/workspaces.ts` es la lista que leen la barra, la portada, el buscador y el sitemap. Sumar un espacio es agregar una línea, su página y sus textos. Cada uno descarga solo su propio código.

| Espacio | Ruta |
|---|---|
| Graph Studio | `/graph/` |
| Geometry Studio | `/geometry/` |
| Datos | `/data/` |
| Álgebra (7) | `/algebra/` |
| Cálculo (6) | `/calculus/` |
| Calculadoras (17) | `/calculators/` |
| Conversores (8) | `/converters/` |

Son 230 páginas en total, en 5 idiomas. Modo claro y oscuro: sigue al sistema y recuerda la elección (`abaco:theme`, en el navegador).

## Graph Studio

- Hasta 30 líneas: funciones, funciones por partes, dominios restringidos, rectas verticales, puntos y parámetros. Una línea puede usar lo que define otra, en cualquier orden.
- Se actualiza al escribir y muestra la notación matemática. Trigonométricas e hiperbólicas, inversas, exponenciales, logaritmos en cualquier base, raíces, valor absoluto, parte entera, módulo, factorial, máximo y mínimo.
- Deslizadores con límites, paso y animación.
- Arrastre, rueda, pellizco, teclado y ventana exacta. Mayúsculas + rueda escala solo el eje x; Alt + rueda, el y.
- Raíces, máximos, mínimos, intersecciones, corte con el eje, asíntotas, huecos y saltos, con `≈` cuando el valor no es exacto.
- Puntos arrastrables, lecturas fijables sobre la curva, tabla de valores de varias funciones y PNG con fondo claro u oscuro.
- El gráfico queda guardado en la dirección de la página y se abre bien aunque cambie el formato numérico de la región.

**Discontinuidades.** El programa extrae de cada expresión los únicos lugares donde puede cortarse (denominadores, bordes de dominio, escalones, límites de cada tramo), los localiza, estudia los dos lados y dibuja cada tramo por separado.

## Geometry Studio

- 23 herramientas: puntos, segmentos, rectas, semirrectas, polígonos, polígonos regulares, circunferencias (por punto, por radio, por tres puntos), punto medio, intersección, paralela, perpendicular, mediatriz, bisectriz, tangentes, baricentro, circuncentro, incentro, ortocentro, distancia, ángulo, reflexión, giro, traslación y cambio de tamaño.
- Cada objeto guarda **cómo se hizo**, no dónde está: al mover un punto, todo lo demás se recalcula. Si algo deja de existir (dos circunferencias que se separan) desaparece y vuelve cuando corresponde.
- Medidas y ecuaciones en vivo, coordenadas editables, deshacer y rehacer, ajuste a la cuadrícula, PNG, cinco ejemplos y construcción guardada en la dirección de la página.
- Se puede usar completo con teclado: la lista de objetos también sirve para elegir.
- Código: `geometry/model.ts` (matemática, sin interfaz), `tools.ts`, `draw.ts`, `studio.ts`. Hasta 200 objetos.

## Datos

- Tabla editable de hasta 20.000 filas y 30 columnas; solo se dibujan las filas visibles. Se puede escribir, pegar desde una planilla, abrir o arrastrar un CSV. Detecta separador, comillas, codificación y si los decimales usan punto o coma.
- **Una variable:** resumen completo, cuartiles por dos métodos, valores atípicos, frecuencias, histograma, caja y barras.
- **Relación:** dispersión, correlación y seis tendencias (recta, parábola, cúbica, exponencial, logarítmica, potencial) con ecuación, R², error y estimación. Avisa cuando se estima fuera del rango. La tendencia y los puntos pasan a Graph Studio.
- **Comparar:** cajas de todas las columnas numéricas y sus medidas lado a lado.
- Exporta CSV (protegido contra fórmulas) y el gráfico en PNG. **Los datos no se guardan:** al cerrar la página se pierden, y la pantalla lo dice.
- Código: `data/table.ts`, `stats.ts`, `charts.ts` (SVG), `studio.ts`.

## Álgebra y Cálculo

| Herramienta | Qué hace |
|---|---|
| Ecuaciones e inecuaciones | Soluciones reales y complejas, todos los períodos en las trigonométricas, conjunto solución con intervalos y recta numérica, fórmula cuadrática desarrollada |
| Sistemas | Lineales de hasta 6 ecuaciones, exactos y con cada operación entre filas; sin solución, única o infinitas. No lineales cuando el motor los resuelve |
| Simplificar, desarrollar, factorizar | Señala los valores que la expresión original no permitía |
| Fracciones algebraicas | Unir y separar en fracciones simples |
| Matrices | Determinante, inversa, A×B, A±B, reducción de filas, valores propios (hasta 4×4) y traspuesta. Hasta 5×5 con fracciones exactas |
| Vectores | En 2 y 3 dimensiones |
| Números complejos | Forma binómica y polar, módulo, argumento, conjugado y plano |
| Derivadas | Hasta orden 4, reglas paso a paso y recta tangente |
| Integrales | Definidas (área sombreada, impropias, divergentes) y primitivas |
| Límites | Por cada lado y en el infinito |
| Estudio de funciones | Dominio, simetría, raíces, extremos, crecimiento, inflexión y asíntotas |
| Series de Taylor | Hasta grado 10, con el error cometido |
| Sumas y sucesiones | Finitas e infinitas |

**Tres tipos de respuesta.** *Exacto*: calculado con símbolos y comprobado. *Aproximado*: hallado con decimales. *Puede haber más*: lo que se ve es correcto, pero el método no descarta otras soluciones.

**Doble control.** El motor propone y un evaluador propio (`cas/checks.ts`), que no comparte código con él, comprueba: sustituye cada solución, compara cada derivada con la pendiente medida, cada integral con el área medida, cada límite con los valores de la función. Lo que no coincide no se muestra como exacto.

**Procedimiento.** Solo aparecen pasos reales. Las primitivas se presentan con su comprobación (derivarlas), no con los pasos para hallarlas, porque las reglas internas del motor no son legibles para una persona. Los límites no tienen procedimiento: se muestran los valores cercanos.

**Motor.** `@cortex-js/compute-engine` 0.224.0 (MIT, versión fija), elegido tras compararlo con otros con problemas de respuesta conocida. Es la única dependencia de la aplicación. Solo `cas/ops.ts` la usa, así que se puede cambiar sin tocar lo demás. Vive en un Worker con un límite de 12 segundos y pesa 1,5 MB comprimida; solo se descarga en las 13 páginas que la necesitan. Las fracciones, matrices y sistemas lineales usan álgebra exacta propia (`cas/linear.ts`). El aviso de licencia está en `public/licenses/abaco.txt`.

## Calculadoras y conversores

25 herramientas, cada una con su página:

- **Números:** calculadora básica y científica (grados y radianes), porcentajes, variación porcentual, descuentos, fracciones, regla de tres, media, mediana y desviación (muestra y población).
- **Geometría:** áreas (11 figuras), volúmenes (7 cuerpos), Pitágoras.
- **Dinero:** interés simple, interés compuesto con aportes, cuotas de préstamos con cuadro de pagos, impuestos. Empiezan vacías: no hay tasas cargadas.
- **Conversiones:** longitud, masa, temperatura, superficie, volumen, presión, energía, velocidad.
- **Tiempo:** entre fechas, duraciones, horas trabajadas.

Todas muestran el resultado con su unidad y una nota de criterio. Las que usan una fórmula la muestran junto con el procedimiento. Los gráficos aparecen solo donde representan datos.

## Cómo está hecho

- Módulo en `src/apps/abaco/`: `core/` (matemática pura), `tools/` (campos, fórmula y resultado de cada herramienta), `engine.ts`, `ui/`, `parts/`, `i18n/`. `cas/` (álgebra y cálculo). Sin `eval()`: las expresiones tienen su propio intérprete.
- **Números regionales:** acepta `1.234,5`, `1,234.5`, `12,34,567` y cifras árabes o hindi. Manda la región del navegador, no solo el idioma.
- **Redondeo:** hasta 10 cifras significativas (12 en la calculadora), con `≈` cuando se recorta. Se pueden elegir los decimales. Los importes usan dos decimales y el cuadro de pagos cierra al centésimo.
- `registry.ts`: interruptor `launched`, igual que PixelFit, y la lista de páginas que entrará al sitemap. Con `false`, una compilación con `PUBLIC_SITE_URL` no contiene la herramienta.
- Fuente nueva de 5 KB (`calc-math.woff2`, subconjunto de Latin Modern Math, licencia GUST incluida) para que raíces y paréntesis se vean en cualquier dispositivo. El subconjunto de títulos en chino creció de 142 a 194 KB.
- Fuera del módulo solo cambiaron los textos de Ábaco en el catálogo. En las pruebas de PixelFit se corrigió una línea que suponía que era la única herramienta en prueba; su código no cambió.

## Pruebas

| Comando | Resultado |
|---|---|
| `npm run typecheck` | 0 errores |
| `npm test` | 475 aprobadas, 1 omitida a propósito |
| `npm run test:abaco` | 40 de 40 |
| `npm run test:pixelfit` | 18 de 18 |
| `npm run test:e2e` (sitio completo, modo producción) | 29 de 29 |
| `npm run build` y `npm run build:local` | Correctos |

En Graph Studio se prueba, entre otras cosas, que ninguna curva una los lados de una asíntota o un salto (en el cálculo y en los píxeles dibujados), que las curvas continuas no se corten y que no aparezcan raíces ni máximos falsos.

## Limitaciones

- Geometry Studio no tiene cónicas, lugares geométricos, texto ni arcos, y las medidas son decimales, no exactas.
- Datos no abre archivos de Excel (solo CSV y texto) ni hace pruebas de hipótesis. En tablas de más de 5.000 filas, deshacer queda desactivado para no agotar la memoria.
- Las tendencias exponencial y potencial se ajustan sobre logaritmos, igual que en las planillas.

- Álgebra y Cálculo: las ecuaciones que mezclan tipos (por ejemplo, `e^x = x + 2`) se buscan además entre −50 y 50, y el estudio de funciones cubre de −30 a 30. La pantalla lo aclara.
- Integrales que oscilan hasta el infinito (`sen(x)/x` de 0 a ∞) y convergencias muy lentas se declaran «no se pudo determinar».
- Las inecuaciones admiten una sola incógnita y una sola desigualdad; los sistemas no admiten letras como parámetros.
- El motor es anterior a su versión 1.0: al actualizarlo hay que volver a correr `cas.test.ts` y `cas-tools.test.ts`.

- Graph Studio trabaja con `y = f(x)`. No dibuja curvas implícitas, paramétricas, polares ni desigualdades.
- Los puntos clave se buscan de forma numérica en la ventana visible: en funciones que oscilan muy rápido puede faltar alguno. La pantalla lo aclara.
- Con más de 300 cortes a la vista no se estudian uno por uno.
- Solo se probó en Chromium. **Falta Safari (iPhone y Mac) y Firefox reales.**
- Precisión de unas 15 cifras. Las fracciones son exactas, con hasta 18 cifras por número.
- Los días de lunes a viernes no descuentan feriados. Horas trabajadas no aplica horas extra ni recargos.
- Los préstamos son de cuota fija mensual (sistema francés), hasta 50 años, sin comisiones, seguros ni impuestos.
- Las fechas van de 1583 a 9999. El selector de fecha y hora usa el formato del dispositivo.
- En calculadoras y conversores nada se guarda: al recargar se pierden los datos y el historial.
- Chino, hindi y árabe necesitan revisión de una persona nativa.

## Medición y publicidad futuras

`events.ts` emite avisos solo dentro de la página: `app_open`, `calc_complete` y `result_copy`, con la herramienta usada y nunca con números ni resultados. El identificador público es `abaco`; el Control Center lo asocia a **OP-004**. Las visitas saldrán de las páginas vistas de `/{idioma}/apps/abaco/*`.

`AdSlot` reserva un único lugar al pie, lejos de los campos y del resultado. Hoy no muestra ni carga nada. Activar anuncios o analítica exige consentimiento, abrir la política `connect-src 'none'` de `/apps/*` y actualizar la página de privacidad.

## Para lanzarla (requiere autorización del propietario)

1. Probar en iPhone, Mac y Firefox reales, y revisar los idiomas.
2. Cambiar `launched` a `true` en `src/apps/registry.ts`: entran las 230 páginas, el sitemap y el estado «Disponible».
3. Actualizar los textos que dicen que todo Open Patio está planificado (detalle en `PIXELFIT-V1.md`).
4. Adaptar la prueba «a tool that isn’t launched…» de `static.spec.ts`.
5. Cambiar el nombre de OP-004 en el Control Center y quitar la excepción de `catalog.test.ts`.
6. Sumar `abaco:theme` a la página de privacidad.
