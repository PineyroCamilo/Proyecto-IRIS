import bin from '@sparticuz/chromium'
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import fs from 'node:fs'
const test=fs.readFileSync('src/game.js','utf8')+`
window.checkPath=()=>{
 act('play')
 const clearZone=()=>{
  transition=0
  for(const r of rocks){
   cam.position.set(r.x,1.65,r.z+2)
   let n=0
   while(!r.ready&&n++<16){hitAt=-1000;strike(r);impact()}
  }
  act('sell')
 }
 clearZone();act('tool');act('zone1')
 if(level!==1)throw Error('zone 1')
 clearZone();act('tool');act('zone2')
 if(level!==2)throw Error('zone 2')
 clearZone()
 if(found()!==12||d.sparks!==9)throw Error('collection')
 act('drill');d.stamp-=180000;passive()
 if(d.bag[0]!==2)throw Error('drill')
 act('geode');act('crack');act('crack');act('crack')
 if(d.opened!==1||count()!==7)throw Error('geode')
 act('startjob');act('boost');act('claim')
 if(d.orders!==1)throw Error('forge')
 act('zone0');return {mined:d.broken,collection:found(),level:d.depth,tool:d.tool,drill:d.drill,orders:d.orders,geodes:d.opened}
}`
const {outputFiles}=await build({stdin:{contents:test,resolveDir:process.cwd()+'/src'},bundle:true,format:'iife',write:false,minify:true})
let html=fs.readFileSync('dist/index.html','utf8').replace(/<script>.*?<\/script>/s,()=>'<script>'+outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
fs.writeFileSync('strata-qa.html',html)
const b=await chromium.launch({executablePath:await bin.executablePath(),args:bin.args});try{const p=await b.newPage({viewport:{width:540,height:360}});p.on('pageerror',e=>console.log(e));await p.goto('file://'+process.cwd()+'/strata-qa.html');await p.waitForSelector('#intro',{state:'hidden'});console.log(await p.evaluate(()=>window.checkPath()))}finally{await b.close();fs.rmSync('strata-qa.html')}
