import {build} from 'esbuild'
import {readFileSync as read, writeFileSync as write,mkdirSync} from 'node:fs'
const r=await build({entryPoints:['src/game.js'],bundle:true,write:false,minify:true,format:'iife',legalComments:'none'})
let b=read('src/index.html','utf8'),s=read('src/style.css','utf8')
for(const [k,name,w] of [['DATA1','lilita-one',400],['DATA2','nunito',800]]){
 s=s.replace(k,'data:font/woff2;base64,'+read('node_modules/@fontsource/'+name+'/files/'+name+'-latin-'+w+'-normal.woff2').toString('base64'))
}
const l=['three','@fontsource/lilita-one','@fontsource/nunito'].map(n=>read('node_modules/'+n+'/LICENSE','utf8')).join('\n')
mkdirSync('dist',{recursive:true})
write('dist/index.html',b.replace('STYLEHERE',()=>s).replace('CODEHERE',()=>r.outputFiles[0].text.replaceAll('</script','<\\/script'))+'<!--'+l.replaceAll('--','—')+'-->')
const root='IRIS/iris-public/'
const path='src/pages/[locale]/apps/'
mkdirSync(root+path,{recursive:true});mkdirSync(root+'public/strata-03/',{recursive:true})
const frag=b.split('<body>')[1].split('<script>')[0]
write(root+'public/strata-03/strata.js',r.outputFiles[0].text)
write(root+'public/strata-03/game.css',s)
write(root+'public/strata-03/LICENSES.txt',l)
write(root+path+'strata.astro',`---
import { siteUrl } from '../../../lib/seo';
export function getStaticPaths(){return import.meta.env.DEV||!siteUrl?[{params:{locale:'es'}}]:[]}
---
<!doctype html><html lang="es"><head>
<meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
<meta name="robots" content="noindex" /><title>STRATA · Open Patio</title>
<link rel="stylesheet" href="/strata-03/game.css" is:inline />
</head><body>${frag}<script is:inline src="/strata-03/strata.js"></script></body></html>`)
