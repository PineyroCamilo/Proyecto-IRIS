import {showcase} from './discovery.js'
import {studio} from './audio.js'
import * as T from 'three'
import {layouts,biome,specimen,V,pi,machine,setup,landscape,makeOre,makeTool,glow,shadow,sites,ores,names} from './world.js'
const $=id=>document.getElementById(id),canvas=$('world')
let engine
try{engine=setup(canvas)}catch{ $('error').hidden=false;$('error').textContent='Para explorar STRATA abrí el archivo en un navegador con WebGL 2 y aceleración gráfica.'}
const {scene,cam,lighting,renderer}=engine
let world,rocks=[],level=0
function resize(){renderer.setPixelRatio(Math.min(d.quality?1.55:.8,devicePixelRatio,Math.sqrt(2000000/(innerHeight*innerWidth))));renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
window.addEventListener('resize',resize)
function mainView(t=0){
 const phone=cam.aspect<1
 cam.fov=phone?74:55;cam.position.set(phone?1.5:1.1,phone?2.36:2.22,phone?10.35:9.8)
 cam.lookAt(phone?2:-2.4,phone?2.6:2.1,-3.85);cam.updateProjectionMatrix()
}
function mount(l){
 if(world){scene.remove(world);world.traverse(x=>{if(x.isMesh){x.geometry.dispose();x.material.dispose()}})}
 for(const f of fx)scene.remove(f.o);fx=[];level=l;world=landscape(l);scene.add(world);lighting(l);rocks=[]
 region=biome(l);world.add(region);for(const [k,[x,z]] of layouts[l].entries()){
 let i=level*4+[2,0,1,3,0,1,0,2,1,3][k],o=makeOre(i),s=shadow(2.6),a=glow(ores[i][2],2,.27)
 o.position.set(x,0,z);o.castShadow=false;s.position.set(x,.036,z);a.position.set(x,1.18,z+.35);world.add(o,s,a);rocks.push({o,s,a,x,z,i,k,hp:3+level*2,max:3+level*2,ready:0})
 }
}
import {icon,jewel} from './icons.js'
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
const key='openpatio.strata.01',fresh=()=>({coins:0,bag:Array(12).fill(0),found:Array(12).fill(0),tool:1,depth:0,broken:0,orders:0,sparks:3,job:null,geodes:0,opened:0,drill:0,stamp:Date.now(),sound:true,quality:1,paths:[-1,-1,-1],steps:[0,0,0],relics:[0,0,0],goal:0,boost:0,zone:0})
let d=fresh(),canSave=true,started=false,playing=false,panel='',lastT=0,tick=0,begin=0,infoTimer,panTimer,flashTimer,fx=[],ctx,rockFocus,hold=false,walk=null,swing=0,hitAt=0,steps=0,combo=0,until=0,streak=0,prevPanel='',yaw=0,pitch=0,pointer=null,lookId=null,joy={x:0,y:0},keys={},booted=false,skip=false,bagNote='',sessionTime=0
try{let stored=JSON.parse(localStorage.getItem(key));if(stored&&stored.bag?.length===12&&stored.found?.length===12)d={...fresh(),...stored}}catch{canSave=false}
const relics=['Espiral del Alba','Alas de Jade','Corona de Magma']
let echoTarget=null,region=null,kick=0,display=null,previewFrame=0,previewSpin=0
const trail=new T.Group(),orb=glow(0xffcb38,1.8,.85),diamond=new T.Mesh(new T.OctahedronGeometry(.19),new T.MeshBasicMaterial({color:0xffde61})),beads=[]
trail.add(orb,diamond)
for(let j=0;j<11;j++){let b=new T.Mesh(new T.OctahedronGeometry(.045),diamond.material);trail.add(b);beads.push(b)}
scene.add(trail);trail.visible=false
function mark(){
 echoTarget=rocks[d.paths[level]]
 trail.visible=!!echoTarget&&playing
 $('echo').hidden=!trail.visible
 if(trail.visible)$('echo').innerHTML='<i>↑</i> Eco '+d.steps[level]+'/3'
}
function follow(r,awards){
 if(echoTarget&&echoTarget!==r)return
 if(echoTarget){
  d.steps[level]++
  if(d.steps[level]===3){
   d.steps[level]=0;d.relics[level]++;d.coins+=50*(level+1)
   if(d.job)d.job.end=Math.max(Date.now(),d.job.end-8000)
   awards.push(relics[level]+' · +'+50*(level+1)+' monedas')
   chime([392,494,587,784,988,1175]);d.paths[level]=-1;mark();return
  }
 }else if(d.relics[level]&&d.broken%3)return
 const available=rocks.filter(o=>!o.ready&&o!==r).sort((a,b)=>dist(a)-dist(b))
 const chosen=available[Math.min(d.steps[level],available.length-1)]
 d.paths[level]=chosen?.k??-1
 if(chosen&&d.sound)sound?.echo(level,clamp(((chosen.x-cam.position.x)*Math.cos(yaw)-(chosen.z-cam.position.z)*Math.sin(yaw))/4,-1,1),1.64)
 if(chosen&&d.steps[level]===0&&!d.relics[level])awards.push('Seguí el eco dorado')
 mark()
}
function trace(t){
 if(!trail.visible||!echoTarget)return
 const r=echoTarget,p=cam.position,end=V(r.x,2.24+.12*Math.sin(t*3),r.z)
 orb.position.copy(end);diamond.position.copy(end);diamond.rotation.y=t*3;diamond.scale.y=1.45
 for(let j=0;j<beads.length;j++){
 const v=(j/11+t*.37)%1,b=beads[j]
 b.position.lerpVectors(p,end,v);b.position.y=.18+v*v*v*end.y+.12*Math.sin(v*9+t);b.scale.setScalar(.4+Math.sin(v*pi))
 }
 const angle=Math.atan2(p.x-r.x,p.z-r.z)-yaw
 $('echo').firstElementChild.style.transform='rotate('+(-angle)+'rad)'
}
let posterIndex=0,snapshot=null
function card(){
 if(!snapshot)return
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920
 const c=canvas.getContext('2d'),n=posterIndex,k=n>=12?n-12:Math.floor(n/4),color=['#ffa845','#41ecc6','#ff6943'][k]
 const g=c.createRadialGradient(540,850,35,540,930,1170)
 g.addColorStop(0,color+'77');g.addColorStop(.55,'#202943');g.addColorStop(1,'#101425')
 c.fillStyle='#11192e';c.fillRect(0,0,1080,1920);c.fillStyle=g;c.fillRect(0,0,1080,1920)
 for(let i=0;i<128;i++){
 const x=540+500*Math.sin(i*34.2),y=960+810*Math.cos(i*29.12)
 if(y<540||y>1290)continue
 c.fillStyle=color+(i%3?'70':'ba');c.beginPath();c.arc(x,y,2+i%4,0,Math.PI*2);c.fill()
 }
 c.textAlign='center'
 function label(txt,y,size,col,font='Lilita'){c.font=size+'px '+font;c.fillStyle=col;c.fillText(txt,540,y,940)}
 label('STRATA',293,151,'#9c4e25');label('STRATA',283,151,'#ffebaf')
 label('B A J O   L A   S U P E R F I C I E',349,31,'#ffdc98','Nunito')
 label(n>=12?'RELIQUIA DESCUBIERTA':'MINERAL DESCUBIERTO',533,39,color)
 const art=snapshot()
 c.drawImage(art,540-480*art.width/art.height,462,960*art.width/art.height,960)
 label(n>=12?relics[k]:ores[n][0],1465,96,'#fff4d8')
 label(names[k],1543,48,color,'Nunito')
 label('open patio',1720,56,'#ffebc1')
 const a=document.createElement('a');a.download='STRATA-'+(n>=12?relics[k]:ores[n][0])+'.png';a.href=canvas.toDataURL('image/png');a.click()
}

function stopDisplay(){
 snapshot=null;
 cancelAnimationFrame(previewFrame)
 if(display){display.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});display=null}
}
let galleryRenderer
function exhibit(i){
 posterIndex=i;
 const canvas=$('display');let moving=null,tilt=.15
 galleryRenderer??=new T.WebGLRenderer({alpha:true,antialias:true})
 const view=galleryRenderer.domElement
 view.id='display';canvas.replaceWith(view)
 const room=new T.Scene(),eye=new T.PerspectiveCamera(36,1,.1,10)
 eye.position.set(0,.58,3.65);eye.lookAt(0,.13,0)
 const key=new T.DirectionalLight(0xffe6b6,2.45);key.position.set(3,4,2)
 room.add(key,new T.HemisphereLight(0xeafaff,0xffb08b,1.65))
 display=specimen(i);room.add(display)
 snapshot=()=>{
 const out=document.createElement('canvas');out.width=out.height=1024
 const w=view.width,h=view.height,aspect=eye.aspect
 galleryRenderer.setSize(1024,1024,false);eye.aspect=1;eye.updateProjectionMatrix()
 galleryRenderer.render(room,eye);out.getContext('2d').drawImage(view,0,0)
 galleryRenderer.setSize(w,h,false);eye.aspect=aspect;eye.updateProjectionMatrix();galleryRenderer.render(room,eye)
 return out
 }
 view.onpointerdown=e=>{moving=[e.clientX,e.clientY];view.setPointerCapture(e.pointerId)}
 view.onpointermove=e=>{if(moving){previewSpin+=(e.clientX-moving[0])*.019;tilt=clamp(tilt+(e.clientY-moving[1])*.013,-.72,.72);moving=[e.clientX,e.clientY]}}
 view.onpointercancel=view.onpointerup=()=>moving=null
 let stamp=0
 function spin(t){
  if(!display)return
  previewFrame=requestAnimationFrame(spin)
  if(t-stamp<32)return
  if(!moving)previewSpin+=Math.min(80,t-stamp)*.00055
  stamp=t
  const w=view.clientWidth,h=view.clientHeight
  if(!h||!w)return
  if(view.width!==Math.round(w*1.4)||view.height!==Math.round(h*1.4)){
    galleryRenderer.setSize(Math.round(w*1.4),Math.round(h*1.4),false);eye.aspect=w/h;eye.updateProjectionMatrix()
  }
  display.rotation.set(tilt,previewSpin,0);galleryRenderer.render(room,eye)
 }
 previewFrame=requestAnimationFrame(spin)
}
function album(){
 const items=relics.map((n,k)=>btn('see'+(12+k),jewel('#fff4a9',d.relics[k]?['#c88931','#13ae99','#ef5324'][k]:'#59607b')+(d.relics[k]?n:'???')+'<small>'+names[k]+'</small>',!d.relics[k],'tile display-tile')).join('')
 return '<h3>Reliquias · '+d.relics.filter(Boolean).length+'/3</h3><div class="grid">'+items+'</div><p>Rompé tres vetas marcadas por el eco dorado en una misma zona. Tocá la flecha para orientarte. Podés inspeccionar cada pieza descubierta.</p>'+names.map((n,k)=>'<h3>'+n+'</h3><div class="grid four">'+ores.slice(k*4,k*4+4).map(([name],j)=>{const i=k*4+j;return btn('see'+i,d.found[i]?stoneIcon(i)+name+'<small>× '+d.found[i]+'</small>':jewel('#697182','#465367')+'???',!d.found[i],'tile display-tile')}).join('')+'</div>').join('')
}

function save(){try{localStorage.setItem(key,JSON.stringify(d))}catch{canSave=false}}
let sound,vol=[85,55,32],lastZone=-1,nextAir=0,nextNote=0,beat=0,wind=0,pace=0,side=1
try{let v=JSON.parse(localStorage.getItem(key+'.mix'));if(Array.isArray(v)&&v.length===3&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=100))vol=v}catch{}
function audio(){
 try{
  if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();sound=studio(ctx)}
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
  sound.mix(d.sound,vol)
 }catch{}
}
document.addEventListener('visibilitychange',()=>{
 if(!ctx)return
 if(document.hidden)ctx.suspend().catch(()=>{})
 else if(d.sound)audio()
})
function score(){
 if(!sound||!d.sound||document.hidden)return
 const z=playing?level:0,t=ctx.currentTime
 if(z!==lastZone){lastZone=z;nextAir=nextNote=wind=beat=0}
 if(t>=nextAir){sound.air(z,wind++);nextAir=t+1.53}
 if(t>=nextNote){sound.music(z,beat++);nextNote=t+[1.04,1.32,.86][z]+(beat%8===0?5:0)}
}
setInterval(score,135)
function tone(...args){if(d.sound)sound?.tone(...args)}
const mixer=()=>['Efectos','Ambiente','Música'].map((k,i)=>`<label class="slider">${k}<input aria-label="${k}" data-mix="${i}" type="range" min="0" max="100" value="${vol[i]}"><output>${vol[i]}%</output></label>`).join('')
$('app').addEventListener('input',e=>{
 const el=e.target,i=el.dataset.mix
 if(i===undefined)return
 vol[i]=+el.value;el.nextElementSibling.textContent=el.value+'%'
 audio()
 try{localStorage.setItem(key+'.mix',JSON.stringify(vol))}catch{}
})
function chime(a=[523,659,784,1046]){a.forEach((n,i)=>tone(n,.49,.053,'sine',i*.078))}
function clank(rate,broken=false){if(d.sound)sound?.hit(rate,broken)}
function soundUI(){$('tools').firstElementChild.innerHTML=icon(d.sound?'sound':'mute');$('tools').firstElementChild.setAttribute('aria-label',d.sound?'Silenciar':'Activar sonido')}
const sum=arr=>arr.reduce((a,b)=>a+b,0),count=()=>sum(d.bag),worth=()=>sum(d.bag.map((v,i)=>v*ores[i][3])),found=()=>d.found.filter(Boolean).length
const fmt=n=>Math.floor(n).toLocaleString('es-UY'),money=n=>'<span class="money">'+icon('coin',20)+fmt(n)+'</span>',btn=(act,label,off=false,klass='btn')=>'<button class="'+klass+'" data-act="'+act+'" '+(off?'disabled':'')+'>'+label+'</button>',row=(h,p,action)=>'<div class="row"><div><h3>'+h+'</h3><p>'+p+'</p></div>'+action+'</div>'
const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'),remaining=()=>d.job?Math.max(0,Math.ceil((d.job.end-Date.now())/1000)):0
const hex=x=>'#'+x.toString(16).padStart(6,'0'),stoneIcon=i=>jewel(hex(ores[i][1]),hex(ores[i][2]))
const objectives=[
 ['Tu primera veta','Rompé una roca',()=>d.broken,1,15],
 ['Piedras de colores','Descubrí 3 minerales',found,3,35],
 ['Una sorpresa adentro','Abrí una geoda en la mochila',()=>d.opened,1,50],
 ['Manos al fuego','Recogé un lote del taller',()=>d.orders,1,70],
 ['El camino de jade','Entrá en la segunda zona',()=>d.depth,1,120],
 ['El coleccionista','Descubrí 8 minerales',found,8,160],
 ['Más profundo','Entrá al sector de magma',()=>d.depth,2,250],
 ['El último cristal','Descubrí los 12 minerales',found,12,500]]
function ui(){
 $('money').textContent=fmt(d.coins);$('cargo').textContent=fmt(count());$('forgeText').textContent=d.job?remaining()?time(remaining()):'¡Listo!':'Taller'
 const a=objectives[d.goal]
 $('mission').innerHTML=a?'<b>'+a[0]+' · '+Math.min(a[2](),a[3])+'/'+a[3]+'</b>'+(a[2]()>=a[3]?'¡Recoger premio!':a[1]):'<b>'+names[level]+'</b>'+d.broken+' rocas · '+found()+'/12'
 if($('countdown'))$('countdown').textContent=time(remaining())
 if((panel==='forge'||panel==='polish')&&d.job&&!remaining()&&$('countdown'))show('forge')
}
function notice(s,ms=2400){clearTimeout(infoTimer);$('notice').textContent=s;infoTimer=setTimeout(()=>$('notice').textContent='',ms)}
function float(s){let el=document.createElement('span');el.textContent=s;el.className='float';$('drops').append(el);setTimeout(()=>el.remove(),1050)}
function passive(){
 const now=Date.now(),period=90000
 if(!d.drill){d.stamp=now;return}
 const n=Math.floor(Math.min(8*3600000,Math.max(0,now-d.stamp))/period)
 if(n>0){d.bag[0]+=n*d.drill;d.found[0]+=n*d.drill;d.stamp=now-(now-d.stamp)%period;save();return n*d.drill}
}
const toolCosts=[0,48,145,370,850,1850]
const drillCosts=[140,360,900]
function zones(){
 return names.map((n,i)=>{
 const cost=i===1?125:490,unlocked=d.depth>=i,ok=d.tool>=i+1&&d.coins>=cost&&d.depth===i-1
 return row(n,unlocked?(i===level?'Estás acá':d.found.slice(4*i,4*i+4).filter(Boolean).length+' de 4 descubiertos'):'Pico '+(i+1)+' · '+cost+' monedas',btn('zone'+i,unlocked?'Viajar':'Abrir',i===level||!unlocked&&!ok))
 }).join('')
}
function clearControl(){pending=null;swing=0;hold=false;walk=null;keys={};pointer=null;joy.x=joy.y=0;lookId=null;$('stick').firstElementChild.style.transform=''}
function close(){stopDisplay();if(rafRing){cancelAnimationFrame(rafRing);rafRing=0}panel='';$('veil').hidden=true;clearControl();ui()}
function show(id){stopDisplay();
 if(!id)return close();if(id!=='polish'&&rafRing){cancelAnimationFrame(rafRing);rafRing=0}
 if(id!==panel){$('sheet').scrollTop=0;prevPanel=panel}
 panel=id;clearControl();$('veil').hidden=false
 let title='',html=''
 const cash='<div class="line">'+money(d.coins)+'<span class="accent">✦ '+d.sparks+' chispas</span></div>'
 const tip=x=>'<p>'+x+'</p>'
 if(id==='pause'){
 title=names[level];html=cash+btn('close','Seguir jugando')+btn('zones','Mapa de la mina',false,'brown')+btn('settings','Opciones y controles',false,'brown')+btn('home','Menú principal',false,'brown')+tip(canSave?'Partida guardada en este navegador. El taller sigue trabajando.':'No se pudo guardar. Exportá tu partida antes de salir.')
 }else if(id==='settings'){
 title='Opciones';html=btn('sound',d.sound?'Sonido activado':'Sonido silenciado',false,'brown')+mixer()+btn('quality',d.quality?'Gráficos · Alta calidad':'Gráficos · Ahorro',false,'brown')+btn('full','Pantalla completa',false,'brown')+
 '<h3>Cómo jugar</h3>'+tip('Arrastrá para mirar. Usá WASD o las flechas para caminar. Tocá una veta para acercarte y manténe el botón del pico o la barra espaciadora para romperla. En celular, caminá con el control izquierdo.')+
 tip('Mochila · 1 &nbsp; Taller · 2 &nbsp; Mejoras · 3 &nbsp; Colección · 4 &nbsp; Mapa · M &nbsp; Pausa · Esc')+btn('export','Exportar partida',false,'brown')+btn('import','Importar partida',false,'brown')+tip('Sin conexión ni compras reales. El guardado local depende del navegador.')+btn('logo','Ver presentación',false,'brown')
 }else if(id==='bag'){
 title='Mochila';html=cash+(d.geodes?row('Geodas × '+d.geodes,'Hay un cristal escondido.',btn('geode','Abrir')):'')+
 (count()?'<div class="grid">'+d.bag.map((v,i)=>v?'<div class="tile">'+stoneIcon(i)+ores[i][0]+' × '+v+'<small>'+fmt(v*ores[i][3])+' monedas</small></div>':'').join('')+'</div>'+btn('sell','Vender todo · '+fmt(worth()))+btn('forge','Pulir en el taller',false,'brown'):tip('Las vetas de cristal te dan minerales. Tocá una para empezar a excavar.'))+btn('close','Volver a la mina',false,'brown')
 }else if(id==='forge'){
 title='Taller de pulido';html=cash
 if(d.job){
 const left=remaining()
 html+='<div class="tile"><div class="line"><h3>'+(left?'Puliendo…':'¡Lote terminado!')+'</h3>'+(left?'<b id="countdown">'+time(left)+'</b>':'')+'</div><p>'+d.job.n+' piezas · '+fmt(d.job.value)+' monedas al recoger.</p></div>'
 if(left)html+=btn('polish','Pulir a mano · Minijuego');html+=left?btn('boost','Terminar ahora · 1 chispa',!d.sparks)+tip('Conseguís chispas al completar misiones o romper cinco rocas. El taller avanza incluso si cerrás el juego.'):btn('claim','Recoger '+fmt(d.job.value)+' monedas')
 }else{
 html+='<div class="tile"><h3>'+count()+' piezas en la mochila</h3><p>Al pulirlas valdrán el doble. Cada lote tarda '+duration()+' segundos.</p></div>'+btn('startjob',count()?'Pulir por '+fmt(worth()*2)+' monedas':'Buscá una veta primero',!count())
 }
 html+=btn('close','Seguir excavando',false,'brown')+btn('shop','Probar aceleradores',false,'brown')
 }else if(id==='polish'){
 title='El pulso del cristal'
 html='<div class="line"><span>Tiempo restante</span><b id="countdown">'+time(remaining())+'</b></div><button id="wheel" data-act="cut" aria-label="Pulir al pasar por el arco dorado"><span class="arc"></span><span class="needle"></span><span class="centerGem">'+stoneIcon(level*4+2)+'</span></button><h3 id="ringMsg" style="text-align:center">Tocá al cruzar el arco dorado</h3>'+tip('Cada acierto recorta 6 segundos. Si fallás, probá de nuevo sin perder nada.')+btn('forge','Volver al taller',false,'brown')
 }else if(id==='up'){
 title='Mejoras';let price=toolCosts[d.tool],dr=drillCosts[d.drill]
 html=cash+row('Pico · Nivel '+d.tool,price?'Un punto más de fuerza por golpe.':'Potencia máxima.',btn('tool',price?money(price):'Máx.',!price||price>d.coins))+
 row('Perforadora · '+d.drill+'/3','Extrae cuarzo cada 90 s. Hasta 8 h sin conexión.',btn('drill',dr?money(dr):'Máx.',!dr||dr>d.coins))+
 row('Pulidora · '+d.boost+'/3','Reduce el tiempo del próximo lote.',btn('speed',d.boost===3?'Máx.':money(80*(d.boost+1)),d.boost===3||d.coins<80*(d.boost+1)))+
 btn('zones','Explorar otra zona')+btn('shop','Tienda de prueba',false,'brown')
 }else if(id==='zones'){
 title='Mapa de la mina';html=cash+zones()+tip('Cada zona tiene cuatro minerales propios. Podés volver a cualquier zona abierta sin costo.')
 }else if(id==='book'){
 title='Colección · '+found()+'/12';html=album()
 }else if(id.startsWith('see')){
 const n=+id.slice(3),q=n>=12?n-12:Math.floor(n/4)
 title=n>=12?relics[q]:ores[n][0]
 html='<canvas id="display"></canvas><h3 class="center">'+names[q]+'</h3>'+tip(n>=12?'Reliquia · '+d.relics[q]+' hallazgos':'Piezas encontradas · '+d.found[n]+' · Valor por pieza · '+ores[n][3]+' monedas')+tip('Arrastrá la pieza para girarla.')+btn('poster','Guardar imagen 9:16')+btn('book','Volver a la colección',false,'brown')
  }else if(id==='goals'){
 title='Expediciones';html=cash+objectives.map(([h,p,f,n,prize],i)=>i<=d.goal+1?row(h,p+' · '+Math.min(f(),n)+'/'+n,i<d.goal?'✓':i>d.goal?'Luego':btn('reward',money(prize),f()<n)):'').join('')+tip('Cada premio incluye una chispa para el taller.')+btn('zones','Mapa de la mina',false,'brown')
 }else if(id==='shop'){
 title='Tienda de prueba';html=cash+tip('Simulación gratuita. No se realiza ningún cobro. Los precios son propuestas en dólares.')+row('5 chispas','Aceleran cinco lotes. US$ 0,99',btn('trial','Probar'))+row('Pico solar','Acabado dorado. US$ 1,99',btn('gild',d.gold?'Quitar':'Probar'))+tip('También ganás chispas excavando. Todos los sectores se pueden abrir sin compras.')
 }else if(id==='geode'){
 title='Geoda intacta';html='<div id="geodeStage"><button id="geodeRock" data-act="crack" aria-label="Romper geoda"><i></i><i></i></button></div>'+tip('Golpeá la geoda tres veces para revelar el cristal.')
 }else if(id==='reset'){title='Restaurar';html=tip('La partida actual será reemplazada.')+btn('restore','Restaurar') }
 $('sheetTitle').textContent=title;$('content').innerHTML=html;if(id.startsWith('see'))exhibit(+id.slice(3))
 if(id==='polish'){ringOrigin=performance.now();safeAngle=51;lastCut=-900;drawRing(ringOrigin)}
}
function duration(){return [35,26,18,11][d.boost]}
let crack=0,rafRing=0,safeAngle=51,ringOrigin=0,lastCut=-900,angle=0
function drawRing(t){
 if(panel!=='polish'||!$('wheel'))return
 angle=(t-ringOrigin)*.139%360
 $('wheel').querySelector('.needle').style.transform='rotate('+angle+'deg)'
 $('wheel').querySelector('.arc').style.transform='rotate('+(safeAngle-33)+'deg)'
 rafRing=requestAnimationFrame(drawRing)
}

function act(id){
 audio();tone(326,.09,.035,'triangle',0,196)
 if(id==='poster'){card();return}
 if(id.startsWith('see')){show(id);return}
 if(id==='guide'&&echoTarget){pointAt(echoTarget);walk=echoTarget;return}
 if(id==='play'){start();return}
 if(id==='cut'&&panel==='polish'&&d.job){
 const now=performance.now();if(now-lastCut<455)return;lastCut=now
 const ok=Math.abs((angle-safeAngle+540)%360-180)<=33
 $('ringMsg').textContent=ok?'¡Buen corte!  −6 s':'Un poco más cerca…'
 if(ok){d.job.end=Math.max(Date.now(),d.job.end-6000);safeAngle=(safeAngle+112+Math.random()*75)%360;chime([659,988]);save();ui()}
 else tone(153,.2,.07,'triangle')
 return
 }
 if(id==='sound'){d.sound=!d.sound;audio();soundUI();save();if(panel==='settings'){show('settings');$('sheet').scrollTop=0};return}
 if(id==='full'){try{(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notice('Pantalla completa no disponible'))}catch{notice('Pantalla completa no disponible')}return}
 if(id==='logo'){home();intro();chime([392,494,587,784]);return}
 if(id==='home'){home();return}
 if(id==='close'){close();return}
 if(id==='quality'){d.quality=1-d.quality;resize();save();show('settings');return}
 if(id==='export'){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'}));a.download='STRATA-partida.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return}
 if(id==='import'){importSave();return}
 if(['polish','book','settings','pause','bag','forge','goals','zones','shop','up','geode'].includes(id)){crack=0;show(id);return}
 if(id==='sell'&&count()){const value=worth();d.coins+=value;d.bag.fill(0);close();chime();notice('Venta · +'+fmt(value)+' monedas')}
 else if(id==='startjob'&&count()&&!d.job){d.job={end:Date.now()+duration()*1000,n:count(),value:worth()*2};d.bag.fill(0);close();notice('Taller en marcha · '+duration()+' s')}
 else if(id==='boost'&&d.job&&remaining()&&d.sparks){d.sparks--;d.job.end=Date.now();chime();show('forge')}
 else if(id==='claim'&&d.job&&!remaining()){d.coins+=d.job.value;d.orders++;notice('Pulido · +'+fmt(d.job.value)+' monedas');d.job=null;close();chime()}
 else if(id==='drill'&&drillCosts[d.drill]<=d.coins){d.coins-=drillCosts[d.drill];if(!d.drill)d.stamp=Date.now();d.drill++;show('up');chime()}
 else if(id==='speed'&&d.boost<3&&d.coins>=80*(d.boost+1)){d.coins-=80*(d.boost+1);d.boost++;show('up');chime()}
 else if(id==='tool'&&toolCosts[d.tool]<=d.coins){d.coins-=toolCosts[d.tool];d.tool++;show('up');chime()}
 else if(id.startsWith('zone')){
 const i=+id.slice(-1),pay=i===1?125:490
 if(i>d.depth){if(i!==d.depth+1||d.tool<i+1||d.coins<pay)return;d.depth=i;d.coins-=pay}
 d.zone=i;start();notice(names[i]);chime()
 }
 else if(id==='trial'){d.sparks+=5;show('shop');chime()}
 else if(id==='gild'){d.gold=!d.gold;tool.material.color.set(d.gold?0xffbf4a:0xffffff);show('shop')}
 else if(id==='reward'){let a=objectives[d.goal];if(a&&a[2]()>=a[3]){d.coins+=a[4];d.sparks++;d.goal++;close();notice('+'+a[4]+' monedas · +1 chispa');chime()}}
 else if(id==='crack'&&d.geodes){
 crack++;clank(700+crack*120,crack===3)
 if(crack===3){let i=4*level+Math.floor(Math.random()*4);d.bag[i]+=5;d.found[i]+=5;d.geodes--;d.opened++;chime([330,554,660,830,1108]);$('sheetTitle').textContent='¡'+ores[i][0]+'!';$('content').innerHTML='<div class="reveal">'+stoneIcon(i)+'</div><h3 style="text-align:center">+5 para tu mochila</h3>'+btn('bag','Volver a la mochila')}
 else{$('geodeRock').className='crack'+crack}
 }
 save();ui()
}
$('app').addEventListener('click',e=>{let b=e.target.closest('[data-act]');if(b&&!b.disabled)act(b.dataset.act);else if(e.target===$('veil'))close()})
function importSave(){
 const inp=document.createElement('input');inp.type='file';inp.accept='.json'
 inp.onchange=async()=>{try{
 const f=inp.files[0];if(!f||f.size>100000)throw Error()
 const s=JSON.parse(await f.text()),safe=fresh()
 for(const [k,v] of Object.entries(safe)){
 if(typeof v==='number'){if(!Number.isSafeInteger(s[k])||s[k]<0)throw Error();safe[k]=s[k]}
 if(typeof v==='boolean')safe[k]=!!s[k]
 if(['paths','steps','relics'].includes(k)){
    if(s[k]===undefined)continue;
    if(!Array.isArray(s[k])||s[k].length!==3||!s[k].every(x=>Number.isSafeInteger(x)&&x>=(k==='paths'?-1:0)&&x<=(k==='paths'?9:k==='steps'?2:1e8)))throw Error()
    safe[k]=s[k];continue
  }
  if(Array.isArray(v)){if(!Array.isArray(s[k])||s[k].length!==12||!s[k].every(x=>Number.isSafeInteger(x)&&x>=0&&x<1e8))throw Error();safe[k]=s[k]}
 }
 if(s.tool<1||s.tool>6||s.zone>s.depth||s.depth>2||s.boost>3||s.drill>3||s.goal>objectives.length||s.quality>1)throw Error()
 if(s.job){if(!['n','end','value'].every(k=>Number.isSafeInteger(s.job[k])&&s.job[k]>=0))throw Error();safe.job={n:s.job.n,end:s.job.end,value:s.job.value}}
 safe.gold=!!s.gold
 if(confirm('¿Reemplazar la partida actual por este respaldo?')){d=safe;save();location.reload()}
 }catch{alert('El archivo no es una partida válida de STRATA.')}}
 inp.click()
}

const rig=machine();scene.add(rig);const tool=makeTool();tool.castShadow=false;tool.receiveShadow=false;tool.visible=false;tool.material.color.set(d.gold?0xffbf4a:0xffffff);cam.add(tool)
const dustGeometry=new T.BufferGeometry()
dustGeometry.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:510},(_,i)=>i%3===1?Math.random()*6:Math.random()*18-9),3))
const motes=new T.Points(dustGeometry,new T.PointsMaterial({size:.042,transparent:true,opacity:.79,depthWrite:false,blending:T.AdditiveBlending}))
scene.add(motes)
const reveal=showcase(cam),flash=glow(0xffde88,1,.8)
scene.add(flash);flash.visible=false
let pending=null,blink=0
const chipGeo=new T.IcosahedronGeometry(.5),chipMats=ores.map(o=>new T.MeshBasicMaterial({color:o[1]}));chipMats.push(new T.MeshLambertMaterial({color:0x987c65}))
let aimRock=null,transition=0,walking=0,heldRock=null,finishIntroTimer,firstTime=true
function intro(){
 const el=$('intro');clearTimeout(finishIntroTimer);el.hidden=false;el.style.opacity=1;el.getAnimations({subtree:true}).forEach(x=>{x.cancel();x.play()});finishIntroTimer=setTimeout(outIntro,2250)
}
function outIntro(){if(!booted){skip=true;return}clearTimeout(finishIntroTimer);$('intro').style.opacity=0;finishIntroTimer=setTimeout(()=>$('intro').hidden=true,490)}
$('intro').onclick=outIntro
function home(){reveal.end();
 clearControl();playing=false;transition=0;close();tool.visible=false;save();$('app').className='menu'
 if(level!==0)mount(0);mark();mainView();$('play').querySelector('span').textContent=d.broken?'Continuar':'Jugar'
}
function start(){reveal.end();
 if(!booted)return
 close();started=true;playing=true;sessionTime=performance.now();$('app').className='playing'
 if(level!==d.zone||rocks[0]?.ready)mount(d.zone)
 mark();tool.visible=true;pitch=-.225;yaw=0;transition=.77;begin=performance.now();cam.position.set(-1.1,1.65,6.38);swing=0;hitAt=-1000;heldRock=null;clearControl()
 if(firstTime){const amount=passive();if(amount)notice('Tu perforadora extrajo '+amount+' cuarzos');firstTime=false}
 ui();save();chime([220,330,440])
}
function facing(ndc=null){
 const dir=ndc?V(ndc.x,ndc.y,.5).unproject(cam).sub(cam.position).normalize():cam.getWorldDirection(V())
 let best=Infinity,selected=null
 for(const r of rocks){
 if(r.ready)continue
 const a=V(r.x,.81,r.z).sub(cam.position),along=a.dot(dir);if(along<0)continue
 const perpendicular=Math.sqrt(Math.max(0,a.lengthSq()-along*along))
 if(perpendicular<(ndc?.94:1.04)&&along<best){best=along;selected=r}
 }
 return selected
}
const dist=r=>Math.hypot(cam.position.x-r.x,cam.position.z-r.z)
const nearGate=()=>Math.hypot(cam.position.x-2.4,cam.position.z+3.85)<3.85
function pointAt(r){yaw=Math.atan2(cam.position.x-r.x,cam.position.z-r.z);pitch=-Math.atan2(.8,Math.max(1.05,dist(r)))}
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
function burst(r,n){
 for(let j=0;j<n;j++){
 const o=new T.Mesh(chipGeo,chipMats[Math.random()<.55?r.i:12]);let size=.045+Math.random()*.14;o.scale.setScalar(size);o.position.set(r.x+(Math.random()-.5)*.68,.85+Math.random()*.48,r.z+(Math.random()-.5)*.67);scene.add(o)
 fx.push({o,v:V((Math.random()-.5)*4,1.5+Math.random()*3,(Math.random()-.5)*4),life:.5+Math.random()*.48,size})
 }
}
function strike(r){
 const now=performance.now()
 if(!playing||panel||transition>0||pending||now-hitAt<410)return
 hitAt=now;swing=1;pending={r,at:now+160}
 if(d.sound)sound?.sweep()
}
function impact(){
 if(!pending)return
 const {r}=pending;pending=null
 if(!r||r.ready||dist(r)>3.85){tone(125,.11,.04,'triangle',0,46);return}
 flash.position.set(r.x,1.13,r.z).lerp(cam.position,.26)
 blink=1;flash.material.color.set(r.hp<=d.tool?0xffd879:ores[r.i][1])
 r.hp-=d.tool;kick=r.hp<=0?1:.46
 if(r.hp<=0)tone(119,.29,.14,'triangle',0,28)
 else tone(310+r.i*50,.32,.032,'sine',.04)
 r.shake=1;burst(r,r.hp<=0?27:8);clank(470+r.i*73+(r.max-r.hp)*54,r.hp<=0)
 if(r.hp<=0){
 r.ready=Date.now()+13500;r.o.visible=r.s.visible=r.a.visible=false;r.shake=0
 const first=!d.found[r.i],units=2+Math.floor(Math.random()*3)
 d.found[r.i]+=units;d.bag[r.i]+=units;d.broken++;d.coins+=2+level*2
 let awards=[];follow(r,awards)
 if(first){reveal.start(r.i,units,performance.now());if(d.sound)sound?.reveal(r.i)}
 if(d.broken%3===0){d.geodes++;awards.push('+1 geoda en la mochila')}
 if(d.broken%5===0){d.sparks++;awards.push('+1 chispa')}
 if(awards.length)notice(awards.join(' · '),3100)
 if(!first){float('+'+units+' '+ores[r.i][0]);tone(740,.25,.035,'sine',.1)}
 if(heldRock===r)heldRock=null
 save();ui()
 }
}
function moveBy(x,z){
 const p=cam.position,ox=p.x,oz=p.z
 p.x=clamp(p.x+x,-7.48,7.55);p.z=clamp(p.z+z,-3.25,11.5)
 for(const a of [...rocks.filter(r=>!r.ready),{x:2.4,z:-1.86,rad:1.23},{x:-2.72,z:-1.56},{x:5,z:-3},{x:6.1,z:-2.8},{x:6.8,z:-3},{x:-2.9,z:-3}]){
 const dx=p.x-a.x,dz=p.z-a.z,dis=Math.hypot(dx,dz),rad=a.rad||.99
 if(dis<rad&&dis>.0001){p.x=a.x+dx/dis*rad;p.z=a.z+dz/dis*rad}
 }
 pace+=Math.hypot(p.x-ox,p.z-oz)
 if(pace>1.49){pace=0;if(d.sound)sound?.step(level,side*=-1)}
}
canvas.addEventListener('pointerdown',e=>{
 if(!playing||transition||panel||pointer||e.button!==0)return;audio();canvas.setPointerCapture(e.pointerId)
 pointer={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,at:performance.now(),drag:false,did:false}
 walk=null;cam.updateMatrixWorld();heldRock=facing({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight})
})
canvas.addEventListener('pointermove',e=>{
 if(!pointer||pointer.id!==e.pointerId)return
 const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
 if(!pointer.drag&&Math.hypot(e.clientX-pointer.sx,e.clientY-pointer.sy)>6){pointer.drag=true;heldRock=null}
 if(pointer.drag){yaw-=dx*3.4/innerHeight;pitch=clamp(pitch-dy*2.45/innerHeight,-1.27,1.1)}
 pointer.x=e.clientX;pointer.y=e.clientY
})
function tap(r){
 if(r&&!r.ready){
 if(dist(r)>3.72){walk=r;pointAt(r);return}
 pointAt(r);strike(r)
 }else if(nearGate()){show('zones')}else strike(facing())
}
canvas.addEventListener('pointerup',e=>{if(pointer?.id===e.pointerId){if(!pointer.drag&&!pointer.did)tap(heldRock);pointer=null;heldRock=null}})
canvas.addEventListener('pointercancel',()=>{pointer=null;heldRock=null})
$('hit').onpointerdown=e=>{e.preventDefault();$('hit').setPointerCapture(e.pointerId);hold=true;audio();if(nearGate()&&!aimRock)show('zones');else if(aimRock&&dist(aimRock)>3.8)walk=aimRock;else strike(aimRock)}
$('hit').onpointerup=$('hit').onpointercancel=()=>hold=false
function setStick(e){const el=$('stick'),r=el.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,k=Math.max(r.width*.37,Math.hypot(x,y));joy.x=x/k;joy.y=y/k;el.firstElementChild.style.transform='translate('+joy.x*33+'px,'+joy.y*33+'px)'}
$('stick').onpointerdown=e=>{lookId=e.pointerId;$('stick').setPointerCapture(lookId);walk=null;setStick(e)}
$('stick').onpointermove=e=>{if(lookId===e.pointerId)setStick(e)}
$('stick').onpointerup=$('stick').onpointercancel=()=>{lookId=null;joy.x=joy.y=0;$('stick').firstElementChild.style.transform=''}
window.addEventListener('keydown',e=>{
 if(!booted)return
 if(!$('intro').hidden){outIntro();return}
 if(e.code==='Escape'){if(panel)close();else if(playing)show('pause');return}
 if(panel==='polish'&&e.code==='Space'){e.preventDefault();if(!e.repeat)act('cut');return}if(panel||!playing)return
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
 keys[e.code]=true;if(e.repeat)return
 const p={Digit1:'bag',Digit2:'forge',Digit3:'up',Digit4:'book',KeyM:'zones',KeyE:'bag',KeyQ:'goals'}[e.code]
 if(p)show(p)
 else if(e.code==='Space'){audio();if(nearGate()&&!aimRock)show('zones');else if(aimRock&&dist(aimRock)>3.8)walk=aimRock;else strike(aimRock)}
})
window.addEventListener('keyup',e=>keys[e.code]=false)
window.addEventListener('blur',clearControl);window.addEventListener('pagehide',save)
function playFrame(dt,t,now){
 if(pending&&now>=pending.at){hitAt=now-160;impact()}
 const focus=reveal.tick(now)
 blink=Math.max(0,blink-dt*5);flash.visible=blink>0;flash.scale.setScalar(.75+1.45*blink);flash.material.opacity=blink
 
 if(transition>0){
 transition=Math.max(0,.77-(now-begin)/1000);let k=transition/.77;k=k*k*(3-2*k)
 cam.position.set(-1.1+k*(cam.aspect<1?2.6:2.2),1.65+k*.6,6.38+k*3.6)
 cam.rotation.set(-.225*(1-k),k*(cam.aspect<1?-.038:.25),0,'YXZ')
 }else if(!panel){
 const x=(keys.KeyD?1:0)-(keys.KeyA?1:0)+joy.x
 const z=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y
 yaw+=((keys.ArrowLeft?1:0)-(keys.ArrowRight?1:0))*dt*2
 const stride=dt*4.35/Math.max(1,Math.hypot(x,z));walking=0
 if(x||z){walk=null;moveBy((Math.cos(yaw)*x-Math.sin(yaw)*z)*stride,(-Math.sin(yaw)*x-Math.cos(yaw)*z)*stride);walking=1}
 if(pointer&&!pointer.drag&&now-pointer.at>170){pointer.did=true;if(heldRock&&!heldRock.ready){if(dist(heldRock)>3.78)walk=heldRock;else{pointAt(heldRock);strike(heldRock)}}else if(!heldRock&&aimRock&&dist(aimRock)<3.75)strike(aimRock)}
 if(walk){
 if(walk.ready||dist(walk)<2.88){if(!walk.ready){pointAt(walk);strike(walk)}walk=null}
 else{pointAt(walk);walking=1;moveBy(-Math.sin(yaw)*stride,-Math.cos(yaw)*stride)}
 }
 steps+=dt*walking*9;cam.position.y=1.65+Math.sin(steps)*walking*.033;cam.rotation.set(pitch,yaw,0,'YXZ');cam.updateMatrixWorld()
 aimRock=facing()
 if((keys.Space||hold)&&!walk&&aimRock&&!aimRock.ready)strike(aimRock)
 }
 kick=Math.max(0,kick-dt*4.3);cam.rotation.x+=kick*.018*Math.sin(t*62);cam.fov=(cam.aspect<1?76:65)+kick*1.3;cam.updateProjectionMatrix()
 const elapsed=(now-hitAt)/1000
 if(elapsed>.41)swing=0
 const f=swing?elapsed:1,lift=f<.09?Math.sin(f*17.45):Math.max(0,1-(f-.09)/.07)
 const arc=f<.09?0:f<.16?((f-.09)/.07)**1.6:Math.max(0,1-(f-.16)/.25)**2
 const phone=cam.aspect<1,scale=phone?.51:.76,spread=Math.min(cam.aspect,1.6)
 tool.scale.setScalar(scale)
 const restX=(phone?.54:.405)*spread
 tool.position.set(restX*(1-arc)+scale*.85*arc+.056*lift+.014*Math.sin(steps)+focus*.25,
 (phone?-.328:-.365)+.12*lift+.22*arc+.017*Math.cos(steps)+.01*Math.sin(t*2.7)-focus*.56,
 -1.19+.115*lift-.14*arc+.021*Math.cos(steps))
 tool.rotation.set(-.16-.61*arc+.18*lift,-.36+.52*arc-.15*lift,-.49+.85*arc-.21*lift+.018*Math.sin(t*2))
 if(now-tick>85&&!panel){
 tick=now;const r=aimRock&& !aimRock.ready?aimRock:null
 $('target').innerHTML=r?ores[r.i][0]+(dist(r)>3.85?' · Acercarse':'<div class="track"><span style="width:'+100*r.hp/r.max+'%"></span></div>'):nearGate()?'Entrada · Abrir mapa':''
 const touch=matchMedia('(pointer:coarse),(max-width:760px)').matches
 $('hint').textContent=!d.broken?(touch?'Mantené el pico para excavar':'Mantené clic o espacio para excavar'):d.broken<3?(touch?'Arrastrá para mirar · Tocá otra veta':'WASD para caminar · Arrastrá para mirar · Clic en una veta'):nearGate()?'Tocá la entrada para viajar':''
 }
}
function animate(ms){
 requestAnimationFrame(animate)
 if(document.hidden||panel||!world||ms-lastT<(playing?0:32))return
 const dt=Math.min(.095,(ms-lastT)/1000),t=ms*.001;lastT=ms
 if(playing)playFrame(dt,t,ms)
 else{mainView(t);cam.rotation.y+=.022*Math.sin(t*.2);cam.position.y+=.035*Math.sin(t*.65)}
 motes.material.color.set([0xffd578,0x65fcff,0xff8833][level]);motes.position.set(.46*Math.cos(t*.51),.38*Math.sin(t*.63),2+.51*Math.sin(t*.43))
 motes.rotation.y=t*.034
 rig.visible=d.drill>0&&playing;rig.userData.tick(t);world.userData.tick(t);region?.userData.tick?.(t);trace(t)
 for(const r of rocks){
 if(r.ready&&r.ready<=Date.now()){r.ready=0;r.o.visible=r.s.visible=r.a.visible=true;r.hp=r.max;r.spawn=1}
 if(!r.ready){
 r.shake=Math.max(0,(r.shake||0)-dt*6);r.spawn=Math.max(0,(r.spawn||0)-dt*2.5)
 r.o.rotation.y=r.shake*.11*Math.cos(t*36);r.o.position.x=r.x+Math.sin(t*70)*.073*r.shake;r.o.scale.setScalar((1-r.spawn)*(.81+.19*r.hp/r.max));r.a.material.opacity=.23+.09*Math.sin(r.k+t*2)
 }
 }
 for(let i=fx.length-1;i>=0;i--){let p=fx[i];p.life-=dt;p.v.y-=dt*12;p.o.position.addScaledVector(p.v,dt);p.o.rotation.x+=dt*8;p.o.rotation.z+=dt*5;if(p.o.position.y<.055){p.o.position.y=.055;p.v.y=Math.abs(p.v.y)*.41}p.o.scale.setScalar(Math.max(0,p.size*Math.min(1,p.life*3)));if(p.life<=0){scene.remove(p.o);fx.splice(i,1)}}
 renderer.render(scene,cam)
}
let wasLeft=remaining()
setInterval(()=>{if(!booted||!started)return;const n=passive();if(playing&&n)notice('Perforadora · +'+n+' cuarzo');if(playing&&d.job&&wasLeft&&!remaining()){notice('¡Tu lote está listo en el taller!');if(d.sound)sound?.ready()}wasLeft=remaining();ui()},500)
Promise.all([document.fonts.load('40px Lilita'),document.fonts.ready]).then(()=>{
 mount(0);mainView();resize();soundUI();ui();renderer.render(scene,cam);booted=true
 $('play').querySelector('span').textContent=d.broken?'Continuar':'Jugar'
 if(skip||performance.now()>2350)outIntro();else finishIntroTimer=setTimeout(outIntro,2350-performance.now())
 requestAnimationFrame(animate)
}).catch(e=>{console.error(e);$('error').hidden=false;$('error').textContent='No se pudo cargar la mina. Volvé a abrir el archivo en el navegador.'})

