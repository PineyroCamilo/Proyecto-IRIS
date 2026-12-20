# IRIS · Open Patio y Buen Norte

Web IRIS V3 del archivo IRIS-Open-Patio-Buen-Norte-V2.zip. La carpeta apps agrupa Industrial Empire V5 y STRATA 0.3 en Open Patio, y Ábaco, PixelFit y Monetra beta en Buen Norte. Se mantienen los códigos y los textos originales del catálogo. En /es/products/ hay enlaces directos a las cinco aplicaciones.

## Compilar la versión sin indexación

Con Node 26.13 o posterior y npm, ejecutar `sh build.sh` desde la raíz. Dejar PUBLIC_SITE_URL sin definir. La carpeta generado/preview se reconstruye en cada ejecución. Editar los originales en plataforma y apps. Para las pruebas, ejecutar `npm test` desde generado/preview/iris-public.

## Cloudflare Workers

En línea en https://iris-corporativa.pineyrocamilo03.workers.dev (vista previa pública con noindex). El Worker `iris-corporativa` está conectado a este repo con Workers Builds: cada push a main compila con `sh build.sh` y publica con `npx wrangler@4 deploy`, sin pasos manuales.

Dominios (custom domains del Worker, en el panel de Cloudflare): iris.pineyroautos.com es la web corporativa; abaco, pixelfit, monetra, strata e industrial-empire .pineyroautos.com abren cada app en la raíz. Lo que no existe en la web corporativa redirige a dealer.pineyroautos.com, donde quedó IRIS Dealer. El ruteo está en worker.js.


Usar la rama main y la raíz del repositorio. Compilar con `sh build.sh` y publicar con `npx wrangler@4 deploy` en la cuenta de destino. Wrangler solo sirve generado/preview/iris-public/dist. Verificar X-Robots-Tag en /es/ y las aplicaciones desde /es/products/. La vista previa es pública aunque pida a los buscadores que no la indexen.

Se excluyen el panel privado, los documentos internos y el índice de archivos locales del paquete. El historial de Git conserva la entrega anterior.
