import * as T from 'three'
export const V=(...a)=>new T.Vector3(...a),pi=Math.PI
export const ores=[
 ['Cuarzo',0xe8fff9,0x6ac9d4,6],['Cobre',0xffb269,0xda572f,9],['Amatista',0xdcb1ff,0x9145f3,16],['Pirita',0xffef7f,0xe79517,23],
 ['Aguamarina',0x84fff9,0x08b4d5,27],['Fluorita',0xabff9b,0x06c787,36],['Rodocrosita',0xffbed3,0xf4377a,44],['Ópalo',0xfff1ee,0x95aafa,65],
 ['Azufre',0xfaff8c,0xe2c72a,66],['Rubí',0xff816e,0xe51039,85],['Zafiro',0x85ceff,0x2d52ef,110],['Solario',0xffe8a2,0xff642d,150]]
let seed=6
const rnd=()=>((seed=seed*16807%2147483647)/2147483647),range=(a,b)=>a+rnd()*(b-a),pick=a=>a[Math.floor(rnd()*a.length)],tau=pi*2
const cube=new T.BoxGeometry(),stone=new T.DodecahedronGeometry(.5),icos=new T.IcosahedronGeometry(.5),cyl=new Map()
function cylinder(sides,ratio){let k=sides+'_'+ratio;if(!cyl.has(k))cyl.set(k,new T.CylinderGeometry(.5*ratio,.5,1,sides));return cyl.get(k)}
let P=[],C=[],E=[]
const M=new T.Matrix4(),Q=new T.Quaternion(),euler=new T.Euler(),point=V(),rgb=new T.Color()
function shape(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,lit=0){
 M.compose(V(x,y,z),Q.setFromEuler(euler.set(rx,ry,rz)),V(w,h,d))
 const a=g.attributes.position,ind=g.index,col=new T.Color(c)
 let br=1
 for(let i=0;i<(ind?ind.count:a.count);i++){
  if(i%3===0)br=range(.9,1.09)
  point.fromBufferAttribute(a,ind?ind.getX(i):i).applyMatrix4(M)
  P.push(point.x,point.y,point.z);rgb.copy(col).multiplyScalar(br*(.85+.25*(point.y-y)/h))
  C.push(rgb.r,rgb.g,rgb.b);E.push(lit)
 }
}
const box=(c,...a)=>shape(cube,c,...a),rock=(c,x,y,z,w,h=w,d=w)=>shape(pick([stone,icos]),c,x,y,z,w,h,d,rnd()*.5,rnd()*5,rnd()*.5)
function cone(c,x,y,z,w,h,s=7,r=0,rx=0,ry=0,rz=0,l=0){shape(cylinder(s,r),c,x,y,z,w,h,w,rx,ry,rz,l)}
function beam(c,a,b,w,d=w){const p=V(...a),v=V(...b).sub(p),mid=p.addScaledVector(v,.5),rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.clone().normalize()));box(c,mid.x,mid.y,mid.z,w,v.length(),d,rot.x,rot.y,rot.z)}
function batch(unlit=false){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setAttribute('shine',new T.Float32BufferAttribute(E,1));g.computeVertexNormals()
 P=[];C=[];E=[]
 const mat=unlit?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshLambertMaterial({vertexColors:true})
 if(!unlit)mat.onBeforeCompile=sh=>{
 sh.vertexShader='attribute float shine; varying float vShine;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vShine=shine;')
 sh.fragmentShader='varying float vShine;\n'+sh.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*vShine;\n#include <opaque_fragment>')
 }
 const o=new T.Mesh(g,mat);o.castShadow=!unlit;o.receiveShadow=!unlit;return o
}
function gem(i,x,y,z,h,w,az,tilt){
 const [,top,base]=ores[i],a=Math.cos(az)*tilt,b=Math.sin(az)*tilt
 const unit=V(0,1,0).applyEuler(new T.Euler(a,az,b))
 const body=V(x,y,z).addScaledVector(unit,h*.37),tip=V(x,y,z).addScaledVector(unit,h*.86)
 cone(base,body.x,body.y,body.z,w,h*.75,5,.91,a,az,b,.48)
 cone(top,tip.x,tip.y,tip.z,w*.91,h*.26,5,.03,a,az,b,.72)
}
function cluster(i,x,y,z,s,n=8){for(let j=0;j<n;j++){const a=j*2.4,r=j?s*range(.16,.45):0;gem(i,x+Math.sin(a)*r,y,z+Math.cos(a)*r,s*(j?range(.4,.93):1.23),s*range(.19,.38),a,j?range(.15,.87):.08)}}
const wood=0x995331,edge=0x522c29,metal=0x354050
function pine(x,y,z,h){
 cone(0x684132,x,y+h*.36,z,h*.085,h*.76,7,.6)
 const hue=pick([[0x123e43,0x176051,0x258065,0x499761],[0x112f40,0x154754,0x276763,0x3c8970],[0x183835,0x285442,0x3b7249,0x689449]])
 for(let j=0;j<4;j++){
 const r=h*(.45-j*.067),yy=y+h*(.385+j*.148)
 cone(hue[j],x,yy,z,r,h*(.4-j*.023),9,.03,0,rnd())
 for(let k=0;k<5;k++){let a=k*tau/5+j*.8;cone(hue[j],x+Math.sin(a)*r*.26,yy-h*.072,z+Math.cos(a)*r*.26,r*.46,h*.21,5,.15,0,a)}
 }}
function crate(x,y,z,s){
 box(edge,x,y+s/2,z,s,s,s)
 for(let i=0;i<5;i++)box(i%2?0xb36838:0x995331,x+(i-2)*s*.19,y+s*.5,z,s*.18,s*.91,s*1.015)
 for(let sign of [-1,1]){box(0xe29951,x+sign*s*.44,y+s*.5,z,s*.11,s,s*1.06);box(0xcb7a43,x,y+s*(.5+sign*.44),z,s,s*.1,s*1.06)}
 box(0xd98942,x,y+s*.5,z+s*.55,s*.12,s*1.16,s*.07,0,0,.78)
}
const lampPos=[]
function lamp(x,y,z,s=1){
 for(let a of [-1,1]){box(metal,x,y+a*.22*s,z,.38*s,.085*s,.38*s);box(edge,x+a*.14*s,y,z,.035*s,.46*s,.32*s)}
 box(0xffc54e,x,y,z,.29*s,.4*s,.29*s,0,0,0,3)
 cone(metal,x,y+.31*s,z,.55*s,.16*s,4,.38,0,pi/4)
 lampPos.push([x,y,z,s])
}
function grass(x,z,s){
 let c=pick([0x7f9b32,0xacc342,0x4a863a,0x7bac3e])
 for(let i=0;i<6;i++)cone(c,x+range(-.18,.18),s*.4,z+range(-.18,.18),s*.23,s*range(.6,1.5),3,0,range(-.65,.65),rnd()*4,range(-.6,.6))
 if(rnd()<.17){const color=pick([0xffb723,0xffdf6d,0xfc6943,0xfdf1bc]);for(let i=0;i<3;i++){const a=x+rnd()*.2,b=z+rnd()*.2,t=s*range(1,1.6);cone(0x52762b,a,t*.5,b,.025,t);rock(color,a,t,b,.13,.12,.1)}}
}
function portal(x,z,l){
 for(let i=0;i<6;i++){
 const a=z-i*2.15
 for(let k of [-1,1]){
 box(edge,x+k*2,1.82,a,.54,3.7,.52,0,0,k*.043)
 box(wood,x+k*2,1.83,a+.13,.42,3.6,.39,0,0,k*.043)
 beam(0xb56c39,[x+k*1.94,2.27,a+.16],[x+k*.79,3.76,a+.16],.32,.32)
 for(let y of [.46,2.3,3.24]){box(metal,x+k*(2+.08-y*.043),y,a+.03,.56,.18,.64);box(0xb5ad94,x+k*(2+.08-y*.043),y,a+.37,.08,.08,.04)}
 }
 box(wood,x,3.8,a,5.5,.56,.66,0,0,.02)
 box(0xdd8846,x,4.05,a+.35,5.55,.08,.05,0,0,.02)
 if(i===2)lamp(x+1.56,2.56,a+.48,.92)
 if(i===0){lamp(x-1.58,2.56,a+.48,.92);for(let k=-1;k<=1;k++){box(0x69382b,x,4.28+k*.24,a+.48,2.85,.226,.21);box(0xa46032,x,4.28+k*.24,a+.59,2.78,.193,.05)}}
 }
 box(0x151029,x,2,z-10.4,5,6,.8);box(0x22192c,x,4.04,z-5.62,4.6,.75,10)
 for(let k of [-1,1])box(0x322531,x+2.36*k,1.8,z-5,.7,4,10)
 for(let i=0;i<8;i++)cluster(l*4+2,x+pick([-1,1])*1.62,0,z-1-i,range(.45,1.1),5)
}
function cart(x,z,s=1){
 for(let k of [-1,1])for(let j of [-1,1]){cone(0x232635,x+k*.64*s,.32*s,z+j*.5*s,.54*s,.15*s,10,1,0,0,pi/2);cone(0x928577,x+k*.72*s,.32*s,z+j*.5*s,.2*s,.05*s,8,1,0,0,pi/2)}
 box(metal,x,.52*s,z,1.45*s,.16*s,1.8*s)
 for(let i=0;i<3;i++)box(i%2?0xb97643:0x985233,x,(.73+i*.235)*s,z,(1.38+i*.09)*s,.218*s,(1.7+i*.08)*s)
 for(let k of [-1,1])for(let j of [-1,1])box(metal,x+k*.64*s,.94*s,z+j*.88*s,.135*s,.85*s,.16*s,j*.16,0,-k*.13)
 box(0x4a4950,x,1.35*s,z,1.68*s,.12*s,2*s)
 for(let i=0;i<11;i++)rock(0x333041,x+range(-.58,.58)*s,1.47*s,z+range(-.69,.69)*s,range(.3,.68)*s)
 cluster(2,x,1.47*s,z,.56*s,6)
}
export function makeOre(i){
 for(let j=0;j<7;j++)rock(pick([0x51465c,0x69546a,0x403b52,0x715849]),range(-.45,.45),range(.18,.42),range(-.4,.4),range(.68,1.05),range(.82,1.35),range(.68,1.2))
 cluster(i,0,.55,0,1,10);cluster(i,.35,.29,.43,.57,5)
 return batch()
}
export function makeTool(){
 box(0x834328,0,0,0,.102,1.64,.105)
 box(0xc4793c,-.024,.21,.054,.011,.77,.008)
 for(let j=0;j<7;j++)box(j%2?0x62302c:0x7c3930,0,.055+j*.051,0,.122,.047,.12,0,.04,.12)
 for(let y of [.012,.4])box(0xffc864,0,y,0,.134,.032,.135)
 for(let i=0;i<9;i++)box(i%2?0x442f2d:0x604139,0,-.58+i*.054,0,.135,.05,.135,0,.07,.05)
 for(let k of [-1,1]){
 beam(0x43536b,[0,.79,0],[k*.38,.74,0],.173,.18);beam(0xa8c7d0,[0,.875,0],[k*.375,.817,0],.04,.171)
 beam(0x6c8396,[k*.355,.74,0],[k*.61,.62,0],.114,.133)
 cone(0xe3e8cd,k*.664,.553,0,.154,.265,5,.035,0,0,k*-.785+pi,.18)
 beam(0xf1b451,[k*.12,.731,.093],[k*.36,.701,.093],.021,.015)
 for(let j=0;j<3;j++)box(0xffd381,k*(.173+j*.062),.793-.008*j,.096,.026,.026,.017,0,0,.785,.48)
 }
 box(0xd88c32,0,.77,0,.23,.31,.26);box(0xffdf87,0,.78,.144,.112,.112,.04,0,0,.785);box(0x583528,0,.96,0,.085,.085,.08)
 box(0x149c9d,0,.78,.171,.076,.076,.024,0,0,.785,.65)
 box(0x9fffee,0,.795,.188,.031,.031,.014,0,0,.785,.85)
 for(let y of [.56,.48,-.68])box(0xe7a540,0,y,0,.135,.058,.135)
 box(0x4b3131,0,-.29,.052,.28,.35,.26)
 for(let i=0;i<4;i++)box(0xaa603a,.045,-.16-i*.081,.15,.23,.076,.14,0,.15,.045)
 box(0xc47d43,-.09,-.22,.138,.108,.24,.13,0,0,-.36)
 beam(0x354956,[.02,-.48,.09],[.62,-1.36,.42],.304,.319)
 box(0x283544,0,-.53,.07,.33,.16,.33)
 box(0xc27937,.045,-.624,.114,.34,.051,.335,.04,.04,.16)
 return batch()
}

const canvas=document.createElement('canvas');canvas.width=canvas.height=128
const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64)
gradient.addColorStop(0,'#ffffffff');gradient.addColorStop(.25,'#ffffff80');gradient.addColorStop(1,'#ffffff00');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
const glowTex=new T.CanvasTexture(canvas)
export function glow(color,size,a=.6){
 const sp=new T.Sprite(new T.SpriteMaterial({color,map:glowTex,transparent:true,depthWrite:false,opacity:a,blending:T.AdditiveBlending}))
 sp.scale.setScalar(size);return sp
}
export function shadow(w){const sp=new T.Mesh(new T.PlaneGeometry(w,w),new T.MeshBasicMaterial({map:glowTex,transparent:true,opacity:.72,color:0x24172b,depthWrite:false}));sp.rotation.x=-pi/2;sp.position.y=.038;return sp}
function sign(label,x,y,z,w,h){
 const c=document.createElement('canvas');c.width=512;c.height=128
 const g=c.getContext('2d');g.fillStyle='#ffdf95';g.textAlign='center';g.font='80px Lilita';g.fillText(label,256,94,486)
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.2}))
 m.position.set(x,y,z);return m
}
export const names=['Pinar del Alba','Gruta de Jade','Corazón de Fuego']
export const sites=[[-1.1,3.05],[-4.2,1.1],[4.95,2.6],[6.9,-1.3],[-1.2,-2.45],[-5.7,-2.55],[5.7,6.2],[-4.3,7.1],[1.55,9.7],[-6.6,4.3]]
export const track=z=>2.4-3.6*(1-Math.cos(Math.max(0,z+2.3)*.107))
export function landscape(level){
 seed=179+level*95;lampPos.length=0
 const world=new T.Group(),night=level>0,fire=level===2
 const palette=[[0x705651,0x937065,0xb48b6d,0x835c55,0x5b4851],[0x334161,0x33435a,0x293857,0x47687d,0x283954],[0x643443,0x4f2a3a,0x8e3c35,0x352437,0x693143]][level]
 const ground=[0x829440,0x33495d,0x5b343b][level]
 box(ground,0,-.2,0,62,.37,62)
 for(let j=0;j<290;j++){
 const x=range(-12,12),z=range(-10,15)
 cone(pick(night?palette:[0x949f43,0x70913e,0x798d33,0xabb451]),x,-.028,z,range(.5,3),.06,6,1,0,rnd()*2)
 }
 for(let j=0;j<126;j++){
 const z=12-j*.216,x=track(z)
 cone(pick(night?palette:[0xc88c56,0xe1a365,0xd89b5b]),x,-.024,z,range(2.7,3.5),.072,9,1,0,rnd()*4)
 }
 for(let i=0;i<120;i++){let x=range(-7,7),z=range(-3.5,11.7)
 if(Math.abs(track(z)-x)<2||Math.abs(z-5+.22*x)<1.2||Math.abs(z-1)<.85)cone(pick(night?palette:[0xe7ad68,0xda9a55,0xbd8158]),x,-.026,z,range(1,2.8),.073,8,1,0,rnd()*3)
 }
 for(let i=0;i<600;i++){const x=range(-9,9),z=range(-5,13)
 if(Math.abs(track(z)-x)<1.65||Math.abs(z-5+.22*x)<1){rock(pick(night?palette:[0x997253,0xf6c67f,0xae7450]),x,.02,z,range(.06,.25),.035,range(.1,.3));continue}
 if(!night)grass(x,z,range(.13,.42));else if(rnd()<.18)cluster(level*4+Math.floor(rnd()*4),x,0,z,range(.1,.38),3)
 }
 for(let i=0;i<180;i++){let x=range(-9.6,9.6),z=range(-5,13);if(Math.abs(x-track(z))>2)rock(pick(palette),x,.025,z,range(.08,.72),range(.08,.32),range(.11,.61))}
 // The timber headframe sits in a gap between two ridges.
 for(let i=-9;i<=9;i++){
 const x=i*2.14+2.4,z=-6.45-Math.max(0,-i-2)*1.9
 const h=i===0?7:range(5.5,9.5)+Math.sin(i)*1.5
 for(let j=0;j<3;j++){
 let y=h*(j+.44)/3,w=range(3.5,5.2)
 if(Math.abs(i)<=1&&j<2)continue
 cone(pick(palette),x+range(-.38,.38),y,z,w,h*.51,7,range(.68,1),.04,rnd()*3,.075)
 }
 if(!night){cone(0x69873b,x,h+.16,z,3.53,.61,8,.93);pine(x,h+.2,z,range(2.6,6.4))}
 }
 for(let k of [-1,1]){
 for(let i=0;i<16;i++){
 let z=-10+i*1.86,x=k*range(10.5,12.5),h=range(4,10)
 cone(pick(palette),x,h*.43,z,range(4,6.2),h,7,.73,.04,rnd()*3,.06)
 if(!night)pine(x,h*.86,z,range(4,10))
 if(!night&&rnd()<.8)pine(k*range(8.4,9.6),0,z,range(4,9))
 if(night)cluster(level*4+Math.floor(rnd()*4),x*.78,0,z,range(1.5,4),9)
 }
 for(let i=0;i<18;i++){const x=range(-12,12),z=range(13,17);rock(pick(palette),x,1.2,z,5,6,5);if(!night)pine(x,2,z,range(6,11))}
 }
 for(let i=0;i<65;i++){let x=range(-10,10),z=-4.75-rnd()*2;if(x>.05&&x<4.7)continue;let r=range(.7,3);rock(pick(palette),x,r*.3,z,r,r*1.31,r)}
 for(let k of [-1,1]){
 for(let j=0;j<6;j++){let x=2.4+k*(3.34+range(0,.72)),z=-5.57+range(-.3,.34);rock(pick(palette),x,.8+j*.81,z,2.8,2.7,3)}
 }
 rock(pick(palette),2.4,5.48,-5.65,6,2.6,3.2)
 portal(2.4,-3.85,level)
 if(!night){
 for(let i=0;i<45;i++){const x=range(-42,38),z=range(-38,-17),h=range(10,23)
 cone(pick([0x58799b,0x588aa0,0x6995ac]),x,h/2,z,range(12,21),h,6,.02,0,rnd())
 cone(0xffeddd,x,h*.894,z,4.2,h*.238,6,.02)
 }
 for(let i=0;i<31;i++)pine(range(-18,18),0,range(-18,-10),range(7,15))
 for(const [x,y,z,h] of [[-6,0,-3,8],[-8,0,4,10],[7,0,-3,9],[7.8,0,6.4,8],[-4.8,0,-4.3,5],[6.8,0,9,9],[-6.7,0,9,7],[-2.9,0,-3,4.7]])pine(x,y,z,h)
 for(let i=0;i<12;i++){let x=range(-53,46),z=range(-46,-24),y=range(10,27);for(let j=0;j<5;j++)rock(0xfff5de,x+range(-5,5),y+rnd(),z,range(4,10),range(1,3.7),4)}
 }else{
 box(palette[1],0,11,0,37,3,43)
 for(let i=0;i<150;i++){const x=range(-12,12),z=range(-6,15);cone(pick(palette),x,9,z,range(.4,4),range(1,8),6,.01,pi,rnd())}
 for(let k of [-1,1]){
 for(let i=0;i<32;i++){
 const z=-5+i*.56,x=k*(8.62+Math.sin(z)*.52)
 cone(fire?0xff5409:0x15e4d3,x,.06,z,1.72,.068,7,1,0,0,0,1.05)
 cone(fire?0xffb127:0x80fff6,x,.11,z,.64,.062,6,1,0,0,0,1.15)
 }
 if(fire){for(let i=0;i<6;i++){let x=k*range(7.7,9.9),z=range(-5,11);cone(0x292332,x,2.23,z,1.55,range(3.8,6.2),6,.87);cone(0xff7635,x,2.2,z,1.49,.085,6,.99,0,0,0,2)}}}
 for(let i=0;i<28;i++)cluster(level*4+Math.floor(rnd()*4),range(-8,8),7.3,range(-6,13),range(.15,1.55),4)
 }
 for(let z=-13;z<13;z+=.52){const x=track(z),yaw=Math.atan((track(z+.52)-x)/.52)
 box(pick([wood,edge,0x7e4935]),x,.053,z,1.93,.105,.22,0,yaw)
 for(let k of [-1,1]){const a=x+k*.603*Math.cos(yaw),b=z-k*.603*Math.sin(yaw)
 box(0x3b3440,a,.14,b,.107,.139,.605,0,yaw)
 box(0xb1a699,a,.216,b,.116,.024,.61,0,yaw)
 }
 }
 cart(2.4,-1.86,.88)
 crate(5.05,0,-3,1.06);crate(5.02,1.06,-3,.8);crate(6.15,0,-2.81,.91)
 crate(-2.72,0,-1.56,.95);lamp(-2.72,1.28,-1.56,.9)
 for(const [x,z,s,i] of [[5.3,-2,1.38,2],[.01,-3.45,.84,0],[6.8,1,1.36,1],[-4.85,-1.75,1.46,2],[-6.8,7.4,1.6,0],[4.2,8.2,1.27,2],[7,4.7,.8,0]])cluster(i+level*4,x,0,z,s)
 for(let i=0;i<5;i++){let x=-8.1+i*.07,z=1.5+i*1.68;box(wood,x,.6,z,.17,1.33,.18);if(i<4)for(let y of [.5,1])box(wood,x,y,z+.84,.12,.11,1.73)}
 world.add(batch(),sign(level===2?'MAGMA':level?'JADE':'EL PINAR',2.4,4.26,-3.212,2.4,.6))
 lampPos.forEach(([x,y,z,s])=>{let a=glow(0xff932f,2.32*s,.65);a.position.set(x,y,z+.23);world.add(a)})
 const light=new T.PointLight(0xff9933,14,7,1.6);light.position.set(2.4,2.85,-2.1);world.add(light)
 if(night)for(let k of [-1,1]){let l=new T.PointLight(fire?0xff4826:0x23ffce,32,16,1.7);l.position.set(6*k,2,2);world.add(l)}
 const dust=[],v=[]
 for(let i=0;i<160;i++){dust.push(range(-9,9),range(.35,8),range(-5,12));v.push(rnd())}
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(dust,3))
 const motes=new T.Points(geom,new T.PointsMaterial({map:glowTex,color:night&&!fire?0x5dffec:0xffe582,transparent:true,size:.115,opacity:.84,depthWrite:false,blending:T.AdditiveBlending}));world.add(motes)
 const glowm=glow(fire?0xff5421:level?0x33eece:0xc780ff,3.55,.63);glowm.position.set(2.38,1.74,-5.3);world.add(glowm)
 world.userData.tick=t=>{motes.position.y=.25*Math.sin(t*.65);motes.position.x=.45*Math.cos(t*.36);light.intensity=14+Math.sin(t*8)*1.5;glowm.material.opacity=.5+.15*Math.sin(t*2)}
 return world
}
export function setup(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.04,115)
 cam.rotation.order='YXZ';scene.add(cam)
 const sky=new T.Mesh(new T.SphereGeometry(88,32,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{horizon:{value:new T.Color(0xffe0a2)},top:{value:new T.Color(0x459deb)}},vertexShader:'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 p;uniform vec3 horizon;uniform vec3 top;void main(){vec3 d=normalize(p);float s=max(0.,dot(d,normalize(vec3(-.45,.47,-1.))));gl_FragColor=vec4(mix(horizon,top,smoothstep(.06,.68,d.y)) + vec3(1.,.69,.23)*(pow(s,45.)*.55+pow(s,870.)*2.),1.);
 #include <colorspace_fragment>
 }`}))
 scene.add(sky)
 const sun=new T.DirectionalLight(0xffe0a7,2.32);sun.position.set(-12,19,9);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:.5,far:60});sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00045;sun.shadow.normalBias=.025
 const ambient=new T.HemisphereLight(0xfff0e4,0xf0b5cd,1.59);scene.add(sun,ambient)
 function lighting(l){sky.visible=!l;scene.background=new T.Color([0x9acdf5,0x142343,0x561f2a][l]);scene.fog=new T.FogExp2([0xffdbb3,0x152345,0x672438][l],[.033,.069,.071][l]);ambient.color.set([0xd6efff,0x97aceb,0xffa698][l]);ambient.intensity=l?1.17:1.52;sun.intensity=l?.42:2.32;renderer.shadowMap.needsUpdate=true}
 return {scene,cam,renderer,lighting}
}

export function machine(){
 const rig=new T.Group()
 for(let k of [-1,1]){
 box(metal,k*.69,.2,0,.38,.38,1.9)
 for(let i=-4;i<=4;i++)cone(0x897158,k*.87,.2,i*.195,.21,.08,8,1,0,0,pi/2)
 box(0xed8526,k*.73,.52,0,.48,.2,2.06)
 box(metal,k*.55,1.76,0,.13,2.76,.16)
 for(let j=0;j<5;j++)box(0xffc245,k*.55,.86+j*.48,0,.17,.13,.19)
 }
 box(0x874336,0,.56,0,1.4,.22,1.8);box(0xe89b30,0,3.17,0,1.39,.3,.44)
 box(0xf8bb3d,0,.96,-.59,1.45,.75,.78)
 for(let i=0;i<6;i++)box(metal,.74,.95,-.81+i*.09,.028,.43,.037)
 box(metal,0,2.87,0,.43,.45,.44);box(0xfa9639,0,2.65,0,.54,.31,.46)
 cone(0xf78328,0,3.44,0,.22,.27,8,.92,0,0,0,.86)
 const stat=batch();stat.castShadow=false;rig.add(stat)
 cone(0x4b5471,0,1.88,0,.26,1.72,8,1)
 for(let i=0;i<5;i++)box(0xbdc4c7,0,1.1+i*.25,0,.57,.09,.23,0,.7*i,-.34)
 cone(0xc6d6de,0,.88,0,.52,.6,6,.08,pi)
 const bit=batch();bit.castShadow=false;rig.add(bit)
 const halo=glow(0xff821c,1.28);halo.position.set(0,3.5,.1);rig.add(halo)
 const pad=shadow(3.8);rig.add(pad)
 rig.position.set(-5.89,0,5.73);rig.rotation.y=1.12;rig.userData.tick=t=>{bit.position.y=.115*Math.cos(t*10);bit.rotation.y=t*4;halo.material.opacity=.55+.32*Math.sin(t*5)}
 return rig
}

export const layouts=[sites,
 [[-1.1,3.05],[-3.85,2.4],[3.4,4.15],[6,1.2],[.65,-.95],[-5.6,-1.35],[6.25,7.45],[-3.85,9.12],[2.8,9.3],[-6.55,6.8]],
 [[-1.1,3.05],[1.55,1.15],[4.95,4.7],[6.6,.04],[-1.5,-.65],[-5.5,.44],[4.4,9.35],[-5,8.22],[.18,10.3],[-6.35,3.3]]]
export function biome(level){
 const group=new T.Group(),parts=[]
 if(level===1){
  for(const side of [-1,1]){
   const x=side*6.25,z=-3.67
   for(let i=0;i<13;i++){
    const h=range(5.6,8.6)
    box(pick([0x2ac4bc,0x438bb8,0x8fffe5]),x+(i-6)*.29,h/2,z+rnd()*.45,.36,h,.25,0,0,0,.55)
   }
   for(let j=0;j<32;j++)rock(0xc0ffed,x+range(-2,2),.24,z+range(.1,.89),range(.4,1.1),.52,.82)
   for(let j=0;j<6;j++){
    let a=x+range(-1.9,1.9),b=z+range(.5,1.2),h=range(.9,3.75)
    cone(0x9b7397,a,h/2,b,.18,h,8,.55)
    cone(0x63ffe2,a,h,b,h*.54,h*.1,9,.68,0,0,0,.65)
    cone(0x3361bf,a,h*1.12,b,h*.56,h*.23,9,.18)
    for(let k=0;k<6;k++)cone(0xb8fff4,a+Math.cos(k)*h*.16,h*1.19,b+Math.sin(k)*h*.16,.09,.08,6,.6,0,0,0,.9)
   }
  }
  for(let x=-8;x<=8;x+=1.9){let y=5.8+Math.abs(x)*.2;beam(0x225255,[x,9,4],[x,y,4],.054);gem(5,x,y-.66,4,.7,.27,0,0)}
  group.add(batch())
  for(let i=0;i<80;i++)box(0xbaffff,pick([-6.25,6.25])+range(-1.75,1.75),rnd()*6,-3.11,.042,range(.12,.74),.04,0,0,0,.94)
  const rain=batch();group.add(rain)
  group.userData.tick=t=>rain.position.y=1-(t*3.8%1.4)
 }else if(level===2){
  for(let k of [-1,1]){
   const x=k*6
   for(let j=0;j<5;j++){
    const y=.4+j*1.15
    cone(0x352533,x,y,-3.9,3.3,1.09,10,.93)
    cone(0xff6624,x,y+.565,-3.9,3.32,.094,10,.96,0,0,0,1.9)
   }
   for(let i=0;i<3;i++){let a=x+(i-1)*.77;cone(0x462535,a,6.95,-3.9,.6,3.4,8,1);cone(0xff9735,a,7.6,-3.9,.69,.14,8,1,0,0,0,1)}
   for(let z=1;z<13;z+=4){box(0x353040,k*8.45,3.5,z,.76,7,.7);beam(0x75413c,[k*8.45,4,z],[k*4,7.5,z],.46);box(0x543139,0,7.55,z,17.6,.49,.55);lamp(k*4.1,6.55,z,1.45)}
  }
  group.add(batch())
  for(let side of [-1,1]){
   for(let i=0;i<16;i++){const a=i*pi/8;box(0x6a4840,1.61*Math.sin(a),1.61*Math.cos(a),0,.43,.44,.43,0,0,-a)}
   cone(0x44303c,0,0,0,3.05,.27,24,1,pi/2)
   cone(0xe86323,0,0,.16,2.72,.16,24,1,pi/2,0,0,1)
   for(let j=0;j<4;j++)box(0x372e35,0,0,.33,2.86,.23,.2,0,0,j*pi/4)
   cone(0xffc457,0,0,.43,.61,.31,8,1,pi/2)
   const gear=batch();gear.position.set(side*6,3.6,-2.12);group.add(gear);parts.push(gear)
  }
  group.userData.tick=t=>parts.forEach((o,i)=>o.rotation.z=(i?1:-1)*t*.48)
 }
 return group
}
export function specimen(i){
 const g=new T.Group()
 cone(0xa96d34,0,-.58,0,1.65,.12,12,.95)
 cone(0x34374d,0,-.5,0,1.46,.12,12,1)
 cone(0xffdb87,0,-.434,0,1.42,.035,12,1,0,0,0,.44)
 if(i<12){
 for(let j=0;j<5;j++)rock(0x515269,range(-.34,.34),-.34,range(-.21,.21),.55,.38,.52)
 cluster(i,0,-.24,0,.86,8)
 }else if(i===12){
 for(let i=0;i<34;i++){let a=i*.39,r=.64*Math.exp(-i*.072);box(i%2?0xfabc54:0xffde91,Math.sin(a)*r,.15+Math.cos(a)*r,0,r*.42,r*.51,r*.5,0,0,-a)}
 }else if(i===13){
 gem(5,0,-.43,0,1.55,.52,0,0)
 for(let s of [-1,1])for(let i=0;i<4;i++)gem(4,s*.18,-.32+i*.13,0,.77-i*.05,.21,0,-s*(1.4-i*.31))
 }else{
 for(let j=0;j<12;j++){const a=j*pi/6;gem(j%2?11:9,.42*Math.sin(a),-.4,.42*Math.cos(a),j%2?.73:1.09,.21,a,.15)}
 cone(0xf5a32c,0,-.26,0,1.08,.17,12,1)
 }
 g.add(batch());return g
}

// A cut stone with asymmetric girdle, crown, and internal colour bands.
export function jewel(i){
 const g=new T.BufferGeometry(), pos=[],col=[],n=6
 const rings=[[-.71,.01],[-.37,.275],[-.31,.29],[.24,.28],[.31,.26],[.68,.012]]
 const vertex=(k,j)=>{const [y,r]=rings[k],a=2*pi*j/n+.13
 return [Math.cos(a)*r,y+Math.sin(a*2)*r*.13,Math.sin(a)*r]}
 const rgb=(c)=>new T.Color(c)
 const base=rgb(ores[i][2]),tip=rgb(ores[i][1])
 for(let j=0;j<n;j++)for(let k=0;k<5;k++){
  const a=vertex(k,j),b=vertex(k+1,j),c=vertex(k+1,j+1),d=vertex(k,j+1)
  const l=base.clone().lerp(tip,[.32,.58,.02,.49,.76][k]).multiplyScalar([.55,1.08,.65,1.4,.8,1][j])
  const h=l.clone().lerp(rgb(0xfffafa),k===4?.62:j===1?.42:.09)
  pos.push(...a,...b,...c,...a,...c,...d)
  for(const v of [l,h,h,l,h,l.clone().multiplyScalar(.61)])col.push(v.r,v.g,v.b)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(col,3))
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 const edges=new T.LineSegments(new T.EdgesGeometry(g,14),new T.LineBasicMaterial({color:ores[i][1],transparent:true,opacity:.58}))
 mesh.add(edges)
 return mesh
}
