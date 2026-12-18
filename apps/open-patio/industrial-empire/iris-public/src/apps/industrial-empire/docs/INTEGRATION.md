# Integración

El módulo funciona sin tocar nada compartido. Todo lo siguiente es opcional y lo decide quien integra.

## 1. Copiar

Archivos nuevos, sin modificar ninguno existente:

```
src/apps/industrial-empire/
src/pages/[locale]/apps/industrial-empire.astro
tests/unit/industrial-empire/
tests/industrial-empire/
playwright.industrial-empire.config.ts
```

## 2. Parche de archivos compartidos

`integration.patch` agrega el juego a `src/apps/registry.ts`, un comando a `package.json` y la comprobación de ausencia en producción a `tests/e2e/static.spec.ts`. Desde `iris-public/`:

```
patch -p1 --dry-run < src/apps/industrial-empire/docs/integration.patch
patch -p1 < src/apps/industrial-empire/docs/integration.patch
```

Si el trabajo de Monetra ya cambió esas líneas, se agregan a mano: son una línea en el registro, una en `package.json` y tres en la prueba. Con el parche, la ficha del producto enlaza al juego en las compilaciones de prueba. Después se pueden borrar `app.ts` y su uso en la página.

## 3. Tipografía china

`scripts/fonts/build-subsets.py` ya lee `src/apps/*/i18n/zh-hans.ts` para el texto. Para los títulos hay que agregar los nombres de edificios y paneles del juego a la lista `titles` y regenerar `public/fonts/iris-serif-sc.woff2`. Mientras tanto se ve la serif del sistema.

## 4. Lanzamiento

Cambiar `launched` a `true` en el registro. Antes conviene: probar en teléfonos reales, Safari y Firefox; revisar las traducciones; jugar una semana con personas, y hacer una imagen social propia. El Control Center no se tocó: OP-006 conserva su ficha.
