import {readdirSync,readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const dir='generado/preview/iris-public/dist/_astro/';
for(const file of readdirSync(dir)){
 if(!file.endsWith('.js')) continue;
 const data=readFileSync(dir+file);
 if(data.length<=5242880) continue;
 writeFileSync(dir+file+'.bin',gzipSync(data));
 unlinkSync(dir+file);
}
// STRATA incluye sus fuentes como data URL. Servirlas desde el mismo origen
// permite mantener la política de seguridad de la plataforma.
const root='generado/preview/iris-public/dist/';
const css=root+'strata-03/game.css';
let index=0;
writeFileSync(css,readFileSync(css,'utf8').replace(/data:font\/woff2;base64,([A-Za-z0-9+/=]+)/g,(_,data)=>{
 const file='strata-'+(++index)+'.woff2';
 writeFileSync(root+'strata-03/'+file,Buffer.from(data,'base64'));
 return '/strata-03/'+file;
}));
const game=root+'es/apps/strata/index.html';
writeFileSync(game,readFileSync(game,'utf8').replace('<head>','<head><link rel="icon" href="/favicon.svg">'));
