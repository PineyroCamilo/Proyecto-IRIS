import * as T from 'three'
import {jewel,glow,ores} from './world.js'

export function showcase(cam){
 const group=new T.Group(),aura=glow(0xffffff,2.2,.83)
 const stones=new Map(),sparks=[]
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512
 const c=canvas.getContext('2d');c.translate(256,256)
 const grad=c.createLinearGradient(0,0,255,0)
 grad.addColorStop(0,'#fff7ce');grad.addColorStop(1,'#fff0bf00');c.fillStyle=grad
 for(let j=0;j<38;j++){
  c.rotate(2*Math.PI/38)
  c.beginPath();c.moveTo(0,0);c.lineTo(255,0);c.lineTo(255,2+17*Math.sin(j*14)**2);c.fill()
 }
 const rays=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 rays.scale.setScalar(2.38);rays.position.z=-.35;aura.position.z=-.29
 group.add(aura,rays);cam.add(group);group.visible=false
 const geo=new T.OctahedronGeometry(1),mat=new T.MeshBasicMaterial({color:0xfff7cc})
 for(let i=0;i<21;i++){
  const star=new T.Group()
  for(let a=0;a<2;a++){const arm=new T.Mesh(geo,mat);arm.scale.set(.014,a?.038:.071,.011);arm.rotation.z=a*Math.PI/2;star.add(arm)}
  sparks.push(star);group.add(star)
 }
 let stone,at=-1
 const label=document.getElementById('find'),app=document.getElementById('app')
 function end(){
  at=-1;group.visible=false;app.classList.remove('found')
 }
 function start(i,n,now){
  if(stone)group.remove(stone)
  if(!stones.has(i))stones.set(i,jewel(i))
  stone=stones.get(i);group.add(stone)
  at=now;group.visible=true;aura.material.color.set(ores[i][2])
  label.innerHTML='<small>NUEVO HALLAZGO</small>'+ores[i][0]+' <b>×'+n+'</b>'
  app.classList.add('found')
 }
 function tick(now){
  if(at<0)return 0
  const t=(now-at)*.001
  if(t>1.64){end();return 0}
  const u=Math.min(1,t/.46),v=Math.max(0,(t-1.23)/.41)**2
  const size=(1-(1-u)**3)*(1-v)
  const w=Math.min(1,cam.aspect*1.66)
  group.position.set(-.08*v*cam.aspect,-.08*(1-u)+.061+.016*Math.sin(t*5)+.64*v,-1.08)
  group.scale.setScalar(.39*w*size+.0001)
  stone.rotation.set(.14*Math.sin(t*6),1.9*t+2.3*(1-u)**2,-.24+.12*Math.sin(t*4))
  rays.material.rotation=t*.38;rays.material.opacity=.47*size
  label.style.opacity=size
  for(let j=0;j<sparks.length;j++){
   const a=j*2.4+t*.33,r=.49+.42*Math.sin(j*54)**2
   sparks[j].position.set(Math.cos(a)*r,Math.sin(a)*r,.08)
   sparks[j].scale.setScalar((.5+.5*Math.cos(j*17+t*9))**3)
  }
  return size
 }
 return {start,end,tick}
}
