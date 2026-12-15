# IRIS Control Center — especificación de producto v1.0

## Contexto y propósito

IRIS — Independent Product Company. Good things for everyday life. Uruguay, mercado internacional. Proyecto Libertad es la estrategia interna: autonomía, activos digitales útiles, ingresos adicionales netos iniciales USD 100/mes, luego USD 200, máximo USD 100/mes de gasto y dos horas diarias de dedicación total. Sin captación manual para los nuevos activos ni modelos de licencias/regalías. Las marcas son una arquitectura conceptual, no una afirmación de sociedades jurídicas constituidas. No incluir información estratégica privada en el sitio público.

## Portafolio inicial

| Código | Producto          | Marca         | Estado inicial                   | Monetización prevista        |
| ------ | ----------------- | ------------- | -------------------------------- | ---------------------------- |
| OP-001 | PixelFit          | Open Patio    | Planificado                      | Publicidad web               |
| OP-002 | TimeLedger        | Open Patio    | Planificado                      | Publicidad web               |
| OP-003 | DocPilot          | Open Patio    | Planificado                      | Publicidad web               |
| OP-004 | CalcAtlas         | Open Patio    | Planificado                      | Publicidad web               |
| OP-005 | Cargo Rush        | Open Patio    | Planificado                      | Publicidad de juegos         |
| OP-006 | Industrial Empire | Open Patio    | Planificado                      | Publicidad de juegos         |
| BN-001 | Monetra           | Buen Norte    | Planificado                      | Publicidad web               |
| BN-002 | ShiftFlow         | Buen Norte    | Planificado                      | Publicidad web               |
| BN-003 | MotorLog          | Buen Norte    | Planificado                      | Publicidad web               |
| BN-004 | IntervalX         | Buen Norte    | Planificado                      | Publicidad web               |
| PA-001 | Marketplace       | Piñeyro Autos | Existente, verificar integración | Comisiones                   |
| PA-002 | Financiación      | Piñeyro Autos | Existente, verificar integración | Comisiones/intereses propios |
| PA-003 | Noticias          | Piñeyro Autos | Existente, verificar integración | Publicidad si se configura   |
| PA-004 | Servicios         | Piñeyro Autos | Existente, verificar integración | Comisiones/servicios         |

Los estados reflejan el inventario de negocio, no la salud técnica ni la existencia de ingresos. Las 14 entradas deben poder editarse; alta de nuevos productos con código único inmutable, archivo sin perder historia. Las tres marcas tienen su propia identidad y resultados. Piñeyro Autos usa pineyroautos.com, no modificarlo ni asumir acceso a su infraestructura.

## UI e identidad

Referencias en `docs/references/`: iris.jpeg (marca y eslogan), brands.jpeg (colores y símbolos, nombres completos Open Patio / Buen Norte / Piñeyro Autos), control-center.png (dashboard conceptual; cifras ficticias, no usar en producción). Paleta base propuesta: #202820 carbón, #78845F oliva, #C3CEA6 salvia, #F5F1E6 marfil, #EAE5D9 Open Patio, #173C32 Buen Norte, #0C2139 Piñeyro Autos. Superficies oscuras suaves, bordes finos, contraste legible, tipografía limpia, sin efectos excesivos. Mantener identidad y nombres completos. Responsive desktop/MacBook y iPhone; accesible por teclado; formatos es-UY, moneda explícita; UI español inicialmente con arquitectura i18n para inglés. La referencia es guía, no obligación de reproducir texto truncado o indicadores imposibles.

## Módulos

1. **Inicio:** tarjetas de marcas, visitas/sesiones, usuarios por ámbito, ingresos estimados/confirmados, gastos, beneficio operativo, productos activos/conectados, alertas; tabla de productos; gráficos por fecha/marca/producto; actividad de sincronización. Selector hoy/7/30 días/mes/año/rango personalizado, filtros por marca y producto. Mostrar cobertura de datos incompletos; comparación solo con períodos comparables.
2. **Marcas:** alta/edición/archivo, logo, color, dominio, descripción, resumen económico, listado de productos y navegación a ficha.
3. **Productos:** alta/edición/archivo, código único, estado de ciclo (planificado/desarrollo/pruebas/publicado/pausado/archivado), URL, responsable, plataforma, modelo de ingresos, fuentes asignadas, métricas, gastos, horas, notas, última sincronización y salud separada. Búsqueda y filtros. Cada producto tiene página individual con historial y exportación CSV.
4. **Analítica:** páginas vistas, sesiones, usuarios activos por propiedad, origen, país, tendencia, eventos relevantes; separar conceptos y no sumar únicos entre propiedades. Excluir visitas internas si la fuente permite configurarlo; sin almacenar PII de visitantes. Datos diarios y actualización documentada.
5. **Finanzas:** entradas de ingresos por producto y fuente, moneda original, importes estimados/finalizados/cobrados según disponibilidad, gastos recurrentes/únicos y compartidos; regla de asignación explícita; beneficio operativo = ingresos reconocidos menos gastos asignados, no sumar cobros y devengados. Saldos/retenciones/impuestos separados si se conocen. USD/UYU, tipo de cambio fechado con fuente o manual explícito; no sumar sin convertir. Costo por hora y beneficio por hora con tiempo registrado, sin dividir por cero. Presupuesto digital USD100 separado de gastos Piñeyro. Meta USD100/mes y luego 200 con progreso sobre períodos completos o claramente parciales.
6. **Automatización:** estado de cada integración, última ejecución correcta, próxima ejecución prevista, sincronizar ahora con permisos, historial de errores, reintentos limitados, tareas pendientes y alertas por fuente. Cero eventos falsos.
7. **Infraestructura:** dominios/URLs, chequeos HTTP autorizados, latencia, incidentes, caducidades solo si verificadas, estado desconocido si falla la medición; no asumir que un HTTP 200 equivale a negocio sano.
8. **Roadmap:** tareas y prioridades, vínculo a producto, etapa, responsable, fecha, horas y criterios de aceptación; persistencia real.
9. **Equipo:** owner/admin, colaborador con ámbitos explícitos, lectura; permisos efectivos en API. Empezar con owner y preparar la extensión. No mostrar datos sensibles de otras marcas por defecto.
10. **Alertas y configuración:** umbrales configurables, centro de alertas (sin duplicados), leída/resuelta, catálogo de integraciones, moneda/zonahoraria, preferencias, auditoría, exportación y respaldo. Correos/notificaciones externos opcionales posteriores; no fingir envío.

## Flujo crítico para cada app futura

Registrar producto → asignar código → vincular propiedad/stream y regla de atribución de ingresos → instrumentar app con guía documentada → validar evento/consulta → activar sync → revisar métricas y cobertura. Una app nueva no exige rehacer el centro. No incrustar secretos en apps públicas. No vincular datos privados de finanzas personales de usuarios finales al dashboard.

## Alcance y fases

- A (primer encargo): app funcional local privada preparada para producción, layout, navegación, D1/migraciones, 3 marcas/14 registros reales de inventario, CRUD de marcas/productos, filtros, ficha, finanzas manuales, roadmap mínimo, estados vacíos, auth y pruebas. UI del dashboard basada en datos persistidos. Integraciones visibles con estado no conectado y contrato para adaptadores, no falsas conexiones.
- B: GA4 Data API y AdSense Management API reales, mapeos por producto, sincronización programada/manual, manejo de credenciales, exportación, auditoría, pruebas con respuestas simuladas y conexión real solo con autorización. Integrar Piñeyro primero por fuente analítica/solo lectura después de verificar compatibilidad.
- C: AdMob cuando haya apps, juegos/reportes disponibles, indicadores avanzados, alertas/uptime, equipo ampliado y backups. No todos los proveedores tendrán API; ofrecer importación CSV/manual claramente etiquetada.
- D: IRIS Corporate pública separada, con identidad y marcas, sin publicar KPIs/finanzas ni estados internos. No construir las diez apps todavía.

## Definición de terminado de A

Se puede ejecutar con instrucciones desde una instalación limpia, navegar, crear/editar/archivar un producto, recargar sin perder cambios, registrar ingreso/gasto manual y ver cálculos coherentes con período y moneda, filtrar marca, ver estados sin datos, exportar CSV, probar auth y permisos en backend. No hay secretos ni cifras inventadas en producción. Build, typecheck, lint y tests pasan o se documentan fallos reproducibles. Entregar capturas reales si el entorno lo permite, no renders falsos. Las conexiones externas no se consideran activas hasta validación con cuenta real.
