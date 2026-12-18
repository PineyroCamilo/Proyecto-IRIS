> **Archivo histórico de IRIS V2.** Esta rama conserva la entrega anterior. La vista previa fue retirada. No usar esta rama para despliegues automáticos. La versión vigente está pendiente de identificar.

# IRIS

Dos proyectos separados, con despliegues separados.

| Carpeta | Qué es | Estado |
|---|---|---|
| `iris-public/` | Web corporativa pública, V2.0 | Completa, sin publicar |
| `iris-control-center/` | Panel privado, V1.1 | Conservado sin cambios |

**Para ver la web:** abrí una terminal en `iris-public`, corré `npm ci`, `npm run build` y `npm run serve`, y entrá a http://localhost:4321/. Requiere Node.js 22.12 o posterior, en Windows o macOS.

**Antes de lanzar:** leé `iris-public/docs/PENDIENTES.md`.

**Nunca publiques este ZIP completo.** A la web va solo `iris-public/dist`. El panel va en un host privado con Cloudflare Access.

`CLAUDE.md` y `SPEC-PUBLIC-V2.md` son las instrucciones originales del proyecto. `HANDOFF-NOTES.md` registra los cambios de cada entrega.
