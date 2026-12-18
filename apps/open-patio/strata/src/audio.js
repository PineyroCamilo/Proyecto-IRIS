// All instruments and textures are synthesized locally.
export function studio(c){
 const main=c.createGain(), buses=['Efectos','Ambiente','Música'].map(()=>c.createGain())
 main.connect(c.destination); buses.forEach(b=>b.connect(main))
 const noise=c.createBuffer(1,c.sampleRate*3,c.sampleRate)
 const data=noise.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 function mix(on,vol){
  ;[main,...buses].forEach((b,i)=>b.gain.setTargetAtTime(i?vol[i-1]/100:on?.82:0,c.currentTime,.018))
 }
 function play(bus,hz,len,amp,type,delay,end,pan=0,attack=.006){
  const t=c.currentTime+delay,g=c.createGain(),dust=type==='noise'
  const s=dust?c.createBufferSource():c.createOscillator()
  let node=s
  if(dust){s.buffer=noise;s.loop=true;node=c.createBiquadFilter();node.type='bandpass';node.Q.value=.86;s.connect(node)}
  else s.type=type
  node.frequency.setValueAtTime(hz,t);node.frequency.exponentialRampToValueAtTime(end,t+len)
  g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(amp,t+attack);g.gain.exponentialRampToValueAtTime(.00001,t+len)
  node.connect(g)
  if(pan&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=pan;g.connect(p).connect(buses[bus])}
  else g.connect(buses[bus])
  if(dust)s.start(t,Math.random()*2);else s.start(t)
  s.stop(t+len+.01)
 }
 function tone(f,l=.13,a=.05,k='sine',t=0,e=f){play(0,f,l,a,k,t,e)}
 function hit(f,broken=false,t=0){
  const p=.96+Math.random()*.08
  play(0,3600,.115,.23,'noise',t,510)
  tone(168*p,.21,.19,'triangle',t,42)
  ;[1,1.51,2.73].forEach((m,i)=>tone(f*m*p,.48-i*.1,.065/(1+i),'sine',t+.008,f*m*p*.994))
  if(broken){
   play(0,470,.74,.39,'noise',t+.035,95)
   for(let i=0;i<8;i++)play(0,850+Math.random()*3100,.15,.105/(1+i*.25),'noise',t+.06+i*.052,320,Math.random()*1.4-.7)
  }
 }
 function step(z,side,t=0){
  play(0,[890,1950,530][z],.26,.124,'noise',t,180,side*.28)
  play(0,118,.12,.059,'sine',t,49,side*.28)
  play(0,2600,.16,.039,'noise',t+.052,570,side*.28)
 }
 function air(z,n,t=0){
  const side=n%2?-.55:.55
  play(1,[410,1420,153][z],4.7,[.08,.046,.18][z],'noise',t,[750,680,72][z],side,1.24)
  if(z===0&&n%4===0)for(let j=0;j<3;j++)play(1,2030-j*130,.27,.025,'sine',t+.3+j*.16,3200-j*360,-.63,.035)
  if(z===1)for(let j=0;j<3;j++)play(1,530,.35,.033/(j+1),'sine',t+.2+j*.207,1160,side)
  if(z===2){play(1,86,1.3,.085,'triangle',t,42,side);play(1,2800,.59,.055,'noise',t+.1,450,side)}
 }
 function music(z,n,t=0){
  const root=[146.83,123.47,110][z]
  const degree=[[0,7,14,16,9,7,4,2],[0,7,15,14,10,5,7,3],[0,3,7,12,10,7,5,3]][z]
  const hz=root*2**(degree[n%8]/12),side=n%2?.32:-.32
  play(2,hz*2,2.6,.069,'sine',t,hz*2,side,.022)
  play(2,hz*4.01,.68,.017,'sine',t,hz*4,side)
  if(n%4===0)for(const r of [1,1.498])play(2,root*r,5.4,.046,'triangle',t,root*r,-side,.58)
 }
 function echo(z,pan,t=0){
  const f=[880,740,660][z]
  for(let j=0;j<3;j++)play(0,f*(j?1.5:1),.95,.078/(1+j),'sine',t+j*.236,f*(j?1.5:1),pan,.035)
 }
 function ready(t=0){[660,990,1320].forEach((f,i)=>tone(f,1,.072,'sine',t+i*.16))}
 function sweep(){
  play(0,410,.19,.112,'noise',0,2900,.38,.118)
 }
 function reveal(i){
  const f=[293.66,246.94,220][Math.floor(i/4)]
  play(0,148,.68,.18,'sine',0,49)
  play(0,570,.99,.11,'noise',.02,5400,0,.27)
  ;[1,1.5,2,2.5,3,4].forEach((r,j)=>{
    const at=.12+j*.074
    play(0,f*r,1.7,.082,'sine',at,f*r,j%2?.43:-.43,.014)
    play(0,f*r*2.004,1.14,.022,'sine',at,f*r*2,-.25,.025)
  })
  play(0,3400,.43,.058,'noise',1.32,480,-.4,.11)
  tone(f*4,.56,.066,'sine',1.56)
 }
 return {sweep,reveal,mix,tone,hit,step,air,music,echo,ready}
}

