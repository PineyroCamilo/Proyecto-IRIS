#!/bin/sh
set -eu
test -z "${PUBLIC_SITE_URL:-}" || { echo 'Esta entrega requiere PUBLIC_SITE_URL sin definir'; exit 1; }
node scripts/preparar.mjs preview
cd generado/preview/iris-public
npm ci --no-audit
npm run build
grep -q 'X-Robots-Tag: noindex' dist/_headers
for app in strata industrial-empire monetra abaco pixelfit; do
  test -s "dist/es/apps/$app/index.html"
done
test ! -e dist/sitemap.xml
cd ../../..
node scripts/compactar.mjs
