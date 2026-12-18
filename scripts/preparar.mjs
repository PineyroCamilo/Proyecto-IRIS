import {existsSync, mkdirSync, readdirSync, copyFileSync, writeFileSync, rmSync, constants} from 'node:fs'
import {join, dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
const root=fileURLToPath(new URL('../',import.meta.url))
const mode=process.argv[2]||'base'
if(!['base','preview'].includes(mode))throw Error('Usá base o preview')
const dest=join(root,'generado',mode)
const marker=join(dest,'.iris-generado')
if(existsSync(dest)){
 if(!existsSync(marker))throw Error('Carpeta no identificada como generada. Revisá '+dest)
 rmSync(dest,{recursive:true})
}
mkdirSync(dest,{recursive:true})
writeFileSync(marker,'Copia temporal. Editá los originales en apps y plataforma.')
function copy(a,b){
 for(const item of readdirSync(a,{withFileTypes:true})){
  const name=item.name
  if(['node_modules','.git','.astro','.wrangler','test-results','playwright-report','dist','dist-local','.DS_Store'].includes(name)||(/^\.env($|\.)/.test(name)&&name!=='.env.example'))continue
  const src=join(a,name),to=join(b,name)
  if(item.isDirectory())copy(src,to)
  else if(item.isFile()){
   mkdirSync(dirname(to),{recursive:true})
   copyFileSync(src,to,constants.COPYFILE_EXCL)
  }else throw Error('Revisá el enlace '+src)
 }
}
for(const dir of ['plataforma','apps/buen-norte/abaco','apps/buen-norte/pixelfit'])copy(join(root,dir),dest)
if(mode==='preview'){
 copy(join(root,'apps/buen-norte/monetra'),dest)
 copy(join(root,'apps/open-patio/industrial-empire/iris-public'),join(dest,'iris-public'))
 copy(join(root,'apps/open-patio/strata/IRIS'),dest)
 execFileSync(process.execPath,['integrar-monetra.mjs'],{cwd:dest,stdio:'inherit'})
}
console.log('Web preparada en '+join(dest,'iris-public'))
