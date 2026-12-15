# IRIS — Handoff para Claude / Claude Code

## Misión
Continúa el proyecto existente; no empieces desde cero. Construye la web corporativa pública IRIS V2.0, moderna, internacional, muy interactiva y con animaciones de alta calidad, junto con todas sus páginas públicas funcionales. El Control Center V1.1 es una aplicación privada ya existente: conservarlo y no mezclar sus datos con la web pública. Prioriza entregar código ejecutable y no solo recomendaciones, renders o planes.

## Lee antes de editar
1. `iris-control-center/AGENTS.md` y `iris-control-center/docs/PRODUCT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `OPERATIONS.md`, `V1.1-IMPLEMENTATION.md`.
2. Las tres imágenes de `iris-control-center/docs/references/`: `iris.jpeg`, `brands.jpeg`, `control-center.png`. El dashboard de referencia contiene cifras ficticias, no datos públicos.
3. `iris-public/index.html` y `iris-public/README.md`: home V1.0 real, estática, bilingüe EN/ES, con animaciones y catálogo. Es punto de partida visual, no límite del diseño.
4. `iris-control-center/seed/0001_inventory.sql`, rutas en `src/App.tsx`, migraciones, worker y scripts de `package.json`.
5. `SPEC-PUBLIC-V2.md`: alcance y criterios de aceptación. `HANDOFF-NOTES.md`: contenido del ZIP, omisiones y validación.

## Identidad y límites no negociables
- IRIS — Independent Product Company. Eslogan original exacto: **Good things for everyday life.** Empresa matriz conceptual uruguaya, público internacional. No afirmar que existe una estructura jurídica, sedes, empleados, usuarios o ingresos no verificados.
- Open Patio (herramientas y juegos gratuitos), Buen Norte (vida cotidiana y productividad), Piñeyro Autos (vertical automotriz existente). Conservar nombres, códigos, marcas, colores y flor de referencia. No inventar un logotipo definitivo de Piñeyro Autos; solicitar el activo cuando haga falta.
- Web pública gratuita, sin login obligatorio, sin paywall ni publicidad agresiva; no implementar las diez aplicaciones planificadas ahora. No publicar ingresos, métricas, horas, objetivos, credenciales ni estrategia interna. No inventar disponibilidad, enlaces ni resultados.
- Arquitectura de dos despliegues separados, sin exponer D1 ni `/api/*` privados. Mantener Cloudflare Access y validación en servidor. No tocar DNS, GitHub, Google, Piñeyro Autos ni desplegar a producción sin autorización. Cualquier gasto o servicio de pago requiere aprobación; presupuesto conjunto interno máximo USD 100/mes.
- Preferir un sitio estático pre-renderizado, ligero, con páginas HTML indexables; puedes organizarlo con Astro o Vite + generación estática y TypeScript si lo justificas. Conserva la home original o archívala dentro del proyecto antes de migrar. No necesitas transformar el Control Center en un monorepo ni cambiar sus dependencias. Mantén versiones fijadas y lockfile si agregas herramientas.

## Entrega
Primero inspecciona y propón un plan breve, luego implementa en el mismo trabajo. Si no dispones de terminal o escritura, dilo y genera archivos completos por fases, sin simular pruebas. Entrega un ZIP limpio con ambos proyectos, instrucciones para Windows/macOS, inventario de cambios, pruebas realmente realizadas, capturas reales si es posible y pendientes explícitos. Mantén el alcance público primero; las mejoras privadas se documentan y se abordan aparte sin romper lo existente.
