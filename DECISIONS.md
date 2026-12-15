# Decisiones V1.1

## Datos desconocidos

Los valores ausentes se representan con `NULL` y la interfaz muestra “—” o “sin datos”. Cero queda reservado para una medición real igual a cero.

## Usuarios únicos

IRIS no suma usuarios únicos entre propiedades, ámbitos ni períodos. Solo presenta el total como comparable cuando el rango corresponde a un único día y una única fuente; sesiones y páginas vistas sí son aditivas.

## Ingresos

Un registro sincronizado tiene una fila canónica y un estado actual. El historial registra transiciones, pero no participa en el total. Los ingresos sin filtro verificable quedan sin atribuir. USD y UYU siempre se agregan por separado.

## Tiempo y rentabilidad

El costo operativo imputado se deriva de minutos reales y costo horario. Un beneficio por hora desconocido permanece nulo si faltan horas, moneda o resultado financiero comparable.

## Automatización

Las claves únicas de proveedor/identidad externa y ámbito/fecha hacen idempotentes las escrituras. Un lock por integración evita ejecuciones solapadas. Los proveedores sin credenciales se omiten y permanecen desconectados.

## Infraestructura

El módulo es un registro de solo lectura respecto de sistemas externos. Solo acepta URLs HTTPS públicas, bloquea hosts locales o privados y no sigue redirecciones en comprobaciones.
