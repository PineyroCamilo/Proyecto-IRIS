import {readFileSync as read,writeFileSync as write,mkdirSync,cpSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const src='generado/preview/iris-public/dist',out='apps/open-patio/industrial-empire/dist'
mkdirSync(out,{recursive:true})
cpSync(src+'/fonts',out+'/fonts',{recursive:true})
for(const lang of ['en','es','ar','hi','zh-hans']){
 const page=read(src+'/'+lang+'/apps/industrial-empire/index.html','utf8')
 const css=page.match(/<link rel="stylesheet" href="([^"]+)"/)[1]
 const js=page.match(/<script type="module" src="([^"]+)"/)[1]
 write(out+'/juego.css',read(src+css,'utf8').replaceAll('/fonts/','fonts/'))
 const html=page.replace(/<link [^>]*>/g,'').replace('</head>','<link rel="stylesheet" href="juego.css"></head>')
 .replace(/href="\/([^/]+)\/apps\/industrial-empire\/"/g,'href="$1.html"')
 .replace(/href="\/[^"]*\/products\/industrial-empire\/"/g,'href="../../../../INICIO.html"')
 .replace(/<a href="\/[^"]+\/(?:brands\/open-patio|privacy)\/">([^<]+)<\/a>/g,'<span>$1</span>')
 .replace(/<script type="module" src="[^"]+"><\/script>/,()=>'<script type="module">'+read(src+js,'utf8').replaceAll('</script','<\\/script')+'</script>')
 write(out+'/'+lang+'.html',html)
}
