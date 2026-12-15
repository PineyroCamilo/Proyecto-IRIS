# Notas del paquete (15/12/2026)

Se conservan 72 archivos fuente/documentación/configuración de ejemplo del Control Center y los 2 archivos de la web pública. El HTML suelto IRIS-Home.html es idéntico al index.html de la web pública y no se duplica. Se excluyeron 21497 archivos de dependencias instaladas, Git, estado local de Wrangler, compilaciones, cachés o configuración privada según reglas de limpieza. No se conserva la base local ni su contenido: si contiene registros reales que el propietario necesite, debe respaldarlos de manera privada, no subirlos a terceros por defecto. No se modificó el código fuente de las dos aplicaciones. Se conservaron migraciones, seed, .dev.vars.example, lockfile, pruebas y las tres referencias originales.

La configuración Wrangler original usa un ID D1 de marcador y valores Access vacíos. No se incluyeron credenciales privadas ni se hizo un escaneo exhaustivo de secretos; revisar los archivos antes de compartir externamente si se añadieron datos sensibles.

Se verifica integridad ZIP y equivalencia byte a byte de los archivos retenidos. No se ejecutó build, pruebas funcionales, traducción V2 ni publicación durante este empaquetado. Las instrucciones de V2 son requisitos para el próximo trabajo, no funcionalidades ya implementadas.

---

# Entrega IRIS Public V2.0 (15/12/2026)

- **Nuevo:** todo `iris-public/` salvo `archive/`. Proyecto Astro con 25 rutas en cinco idiomas, pruebas, documentación y capturas.
- **Movido sin cambios:** la Home V1.0, de `iris-public/index.html` a `iris-public/archive/v1.0/index.html`, con su README. Las menciones a la ruta anterior en `CLAUDE.md` se refieren a ese archivo.
- **Sin tocar:** `iris-control-center/` (72 archivos idénticos byte a byte), `CLAUDE.md` y `SPEC-PUBLIC-V2.md`.
- **Reescrito:** `README.md` de la raíz.
- **No se hizo:** publicar, tocar DNS, GitHub, Google ni Piñeyro Autos, contratar servicios.
- Resultados en `iris-public/docs/TEST-REPORT.md`; asuntos abiertos en `iris-public/docs/PENDIENTES.md`.
