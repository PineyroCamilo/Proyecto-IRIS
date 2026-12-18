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
