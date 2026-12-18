# Pendientes antes de lanzar

## Dependen de una decisión tuya

1. **Conflicto de nombre.** `iris.pineyroautos.com` ya usa el nombre IRIS para otra cosa: una plataforma y directorio de empresas automotrices, con planes pagos. Esta web presenta a IRIS como la empresa matriz. Si se publican las dos así, confunden a la gente y al buscador. El sitio nuevo no enlaza ni menciona al otro.
2. **Dominio** de la web corporativa.
3. **Contacto** público aprobado. Hoy la página dice que todavía no existe.
4. **Descripciones de los diez productos planificados.** Son propuestas: confirmá que describen lo que querés construir.
5. **Logotipo oficial de Piñeyro Autos.** Se usa el auto provisional de la referencia (`src/components/BrandMark.astro` y la función `car` de `src/scripts/shapes.ts`).

6. **Al lanzar PixelFit o Ábaco:** después de cambiar `launched`, compilar, ejecutar `npm run shots` y volver a compilar. Las capturas actuales muestran “Versión de prueba”.

## Necesitan un profesional

6. **Revisión legal** de privacidad, términos y accesibilidad. Cada página lista lo que falta confirmar.
7. **Revisión de traducciones** por hablantes nativos de chino, hindi y árabe, y una lectura del inglés. El eslogan traducido merece atención especial:

| Idioma | Eslogan |
|---|---|
| Inglés (canónico) | Good things for everyday life. |
| Español | Cosas buenas para la vida cotidiana. |
| Chino | 好东西，为日常生活而做。 |
| Hindi | रोज़मर्रा की ज़िंदगी के लिए अच्छी चीज़ें। |
| Árabe | أشياء جيدة للحياة اليومية. |

8. **Marcas:** búsqueda de antecedentes de “IRIS” y de los nombres de producto en los mercados donde se quiera operar. “Iris” es un nombre muy usado.

## Control Center

9. **`npm run build`, `npm run dev` y `npm run deploy:dry` fallan en el paquete original**, antes de cualquier cambio. La versión fijada `@cloudflare/vite-plugin` 2.0.3 ya no lee `wrangler.jsonc`. No se modificó el proyecto. En una copia aparte, este cambio lo resolvió y pasaron tipos, pruebas, compilación y dry-run:

```
npm install --save-dev --save-exact @cloudflare/vite-plugin@1.72.2
```

10. El backlog privado de la sección 9 de la especificación sigue sin abordarse.
