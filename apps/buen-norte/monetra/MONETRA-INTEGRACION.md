# Monetra V3 · Buen Norte BN-001 · beta

## Incorporación a IRIS V3

Desde una copia de IRIS, conservá el registro compartido y superponé el contenido de este ZIP en la raíz que contiene iris-public. Si venís de la V2, reemplazá los archivos del módulo, incluidas las pruebas y las capturas. El paquete incluye recursos propios, íconos, DM Sans y su licencia. Conservá las rutas de los archivos monetra-sw.js y de los manifiestos.

Ejecutá `node integrar-monetra.mjs` desde la raíz. Agrega Monetra en modo de prueba si falta. Si la entrada ya existe mantiene su estado. Desde iris-public, con las dependencias de IRIS instaladas, ejecutá lo siguiente.

```sh
npm run typecheck
npx vitest run tests/unit/monetra
npx playwright test -c playwright.monetra.config.ts
npm run build
PORT=4401 node scripts/serve.mjs dist
```

Usá la compilación de vista previa sin PUBLIC_SITE_URL y abrí http://localhost:4401/es/apps/monetra/. Playwright usa Chromium y permite especificar CHROMIUM_PATH. En producción la ruta está oculta hasta activar launched en el registro. No hay cambios al portal compartido fuera de ese registro ni un despliegue incluido.

## Uso y migración

El HTML independiente en español arranca en modo de ejemplo al abrirlo por primera vez sin cuentas. Los cambios del ejemplo se descartan al salir o recargar. La versión integrada arranca con el registro personal. Exportá en Ajustes de la V2, salí del ejemplo en la V3, elegí Ajustes → Importar respaldo y confirmá solo si querés reemplazar el registro de destino. Conservá la copia original. El CSV sirve para análisis, el JSON para restaurar.

Se mantiene la clave iris:monetra:v1 y la versión de datos 1 con campos opcionales. Las preferencias de aspecto y privacidad se guardan por navegador. Los datos no están cifrados por la aplicación. El ojo oculta importes en las vistas, no los protege frente a quien tiene acceso al dispositivo, a un archivo exportado o al editor. El almacenamiento se comparte entre páginas del mismo origen. Usá un origen propio para aislar esta aplicación si se añaden scripts externos a IRIS. El borrado del navegador o un cambio de archivo, dominio o dispositivo puede dejar los datos inaccesibles.

## Criterios de cálculo

- El saldo de hoy suma las cuentas de la moneda seleccionada hasta la fecha local. El saldo inicial es anterior al primer registro. No hay cotización ni suma de monedas distintas.
- El presupuesto diario considera cuentas no marcadas como ahorro. Resta la reserva, los vencimientos impagos anteriores al cobro, los gastos futuros registrados y transferencias previstas desde cuentas diarias hacia ahorro. Divide por los días incluidos desde hoy hasta la víspera del próximo cobro, redondeando hacia abajo a centavos. No anticipa ingresos. El primer día del mes es el valor inicial configurable. Si hoy es el día de cobro, se toma el siguiente ciclo. El sueldo se registra manualmente.
- El cierre previsto incorpora movimientos registrados hasta fin de mes y resta vencimientos pendientes, incluso atrasados. No extrapola consumos desconocidos. Evitá duplicar una factura como vencimiento y gasto futuro. Al pagar, usá Marcar pagado. Las metas manuales no modifican saldos.
- El comparativo usa el mismo número de días del mes anterior si hay gastos registrados. Una coincidencia de nota e importe entre meses sugiere recurrencia. Se destaca un gasto superior al doble de la mediana de su categoría en los tres meses previos con al menos tres gastos. Son indicios, sin cargos automáticos.
- Los vencimientos mensuales retienen su día original tras meses cortos. Si una versión anterior ya desplazó la fecha, editá el próximo vencimiento una vez.

## Instalación y verificación

Tras la primera carga por HTTPS o localhost, Ajustes indica el estado sin conexión. El navegador decide cómo ofrece la instalación. Los archivos de aplicación se guardan en caché con alcance limitado a la ruta y al idioma. El HTML descargable funciona sin red por sí solo y no registra un service worker.

Validado en Chromium con tamaños de escritorio y móvil. Queda pendiente probar en iOS y Android físicos. La interfaz está en español e inglés. Las rutas de chino, hindi y árabe muestran la interfaz en inglés. Las tres opciones de paisaje son tratamientos de color de la ilustración original. Los íconos de metas son seleccionables. No hay integración bancaria, anuncios ni sincronización.
