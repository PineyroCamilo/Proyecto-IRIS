# Ábaco: hoja de ruta

Las fases 1, 2 y 3 están hechas (`ABACO-V1.md`). Nada de lo que sigue se anuncia en la web hasta que funcione.

## Cómo se suma un espacio

1. Una línea en `workspaces.ts`, una página en `src/pages/[locale]/apps/abaco/` y sus textos en `i18n/`.
2. Código propio en `src/apps/abaco/<espacio>/`, cargado solo en su página. Cálculo sin interfaz, con pruebas.
3. Reutilizar: `core/number.ts` (números regionales), `math.ts` (notación), `graph/parse.ts` y `graph/analyse.ts` (expresiones y curvas), `graph/ui/draw.ts` (plano).
4. Bibliotecas pesadas: importación diferida y dentro de un Worker, para no frenar la página. Deben funcionar con `connect-src 'none'`.

## Regla de honestidad

Cada resultado dice de qué tipo es: **exacto**, **aproximado** (`≈`) o **sin garantía de ser completo**. Toda solución simbólica se comprueba evaluándola. Si una biblioteca no da los pasos, se muestra el resultado sin procedimiento; nunca se inventa.

## Mejoras posibles de la Fase 2

- Curvas implícitas, paramétricas, polares y desigualdades en Graph Studio.
- Pasos para hallar primitivas (sustitución, por partes) y límites (factorizar, L'Hôpital), solo si se pueden generar y comprobar.
- Editor visual de fórmulas (`mathlive`) como alternativa a escribirlas.
- Ecuaciones diferenciales simples, derivadas parciales, optimización.

## Mejoras posibles de la Fase 3

- **Geometría:** cónicas, lugares geométricos, arcos y sectores, texto, medidas exactas, deslizadores compartidos con Graph Studio.
- **Datos:** abrir `.xlsx`, agrupar por una columna de texto, fórmulas entre columnas, distribuciones de probabilidad, pruebas de hipótesis e intervalos de confianza.

## Fase 4: 3D y ciencia

Superficies, campos vectoriales, herramientas de ingeniería y más magnitudes en los conversores (fuerza, potencia, par, densidad, caudal, datos, ángulo). Las magnitudes solo requieren una tabla y sus nombres en 5 idiomas: se pueden adelantar cuando convenga.

## Bibliotecas evaluadas

Licencias y versiones según el registro de npm, al 16 de diciembre de 2026. En la Fase 1 no hizo falta ninguna.

| Biblioteca | Versión | Licencia | Para qué | Nota |
|---|---|---|---|---|
| `@cortex-js/compute-engine` | 0.224.0 | MIT | Álgebra simbólica | **Elegida en la Fase 2** |
| `nerdamer-prime` | 1.5.0 | MIT | Ecuaciones, factorización, integrales | No hizo falta |
| `mathjs` | 15.3.0 | Apache-2.0 | Matrices, complejos, derivadas | Estable. Exige conservar el aviso de licencia |
| `algebrite` | 1.4.0 | MIT | Álgebra simbólica | Sin cambios desde 2022: descartada |
| `pyodide` (con SymPy) | 314.0.8 | MPL-2.0 | Álgebra muy completa | Descarga de varios MB: solo si lo demás no alcanza |
| `mathlive` | 0.111.4 | MIT | Editor de fórmulas | Posible mejora, con RTL y celular |
| `katex` | 0.19.1 | MIT | Mostrar fórmulas | No hace falta: MathML nativo |
| `jsxgraph` | 1.14.4 | MIT o LGPL-3.0 | Geometría dinámica | No hizo falta |
| `function-plot` | 1.26.1 | MIT | Gráficos | Descartada: Graph Studio controla cortes y dominios con más detalle |
| `mafs` | 0.21.0 | MIT | Gráficos en React | Descartada: obliga a sumar React |
| `papaparse` | 5.7.2 | MIT | CSV | No hizo falta |
| `simple-statistics` | 8.0.0 | ISC | Estadística | Solo si hace falta más que lo propio |
| `three` | 0.187.0 | MIT | 3D | Candidata de Fase 4 |

Todas permiten uso comercial con publicidad. Volver a verificar licencia y mantenimiento al empezar cada fase. No se usan Desmos, GeoGebra ni Wolfram Alpha: ni su código, ni sus servicios, ni su interfaz.
