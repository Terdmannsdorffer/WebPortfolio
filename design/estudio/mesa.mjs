import * as T from 'three'
import {Sculpture,v,PI,tau,sin,cos,gold,group} from './taller.mjs'
const ink=0x102e45,paper=0xffedbf,red=0xee4827,teal=0x298c8b
function notebook(s){
  for(let sign of [-1,1]){
    const x=sign*1.04
    s.box(v(x,0,-.22),2.11,2.84,.17,teal)
    for(let i=0;i<6;i++)s.box(v(x,.008*i,-.11+i*.042),2.02-.016*i,2.68,.04,i%2?paper:0xe7bf87,[0,.025*sign,0])
    for(let j=0;j<9;j++)s.box(v(x,-1+j*.234,.148),1.7,.012,.013,0x8eb2ae)
  }
  for(let j=0;j<7;j++)s.hoop(v(0,j*.35-1,.1),.153,.031,gold,[PI/2,0,0],18)
  for(let i=0;i<3;i++){
    const a=-1.82+.383*i
    s.tri(v(a,-.42,.18),v(a+.36,.51+.45*(i%2),.18),v(a+.8,-.42,.18),[teal,ink,0x4da5a1][i])
  }
  s.rod(v(-1.57,.79,.19),v(-1.57,.79,.2),.174,red,.174,23)
  const p=t=>v(.34+t*1.54,-1.15+t*2.69,.312)
  s.rod(p(.131),p(.9),.151,0xffab18,.151,6)
  s.rod(p(.04),p(.131),.035,paper,.15,6)
  s.rod(p(0),p(.04),.004,ink,.036)
  s.rod(p(.9),p(.95),.157,ink)
  s.rod(p(.95),p(1.04),.15,red)
}
function cards(s){
  for(let j=-1;j<=1;j++){
    const a=j*.43,c=cos(a),d=sin(a)
    const pos=(x,y,z=0)=>v(j*.89+c*x+d*y,-.16*j*j+c*y-d*x,j*.36+z)
    const box=(x,y,z,w,h,depth,color,angle=0)=>s.box(pos(x,y,z),w,h,depth,color,[0,0,-a+angle])
    box(0,0,0,2.04,3.05,.129,gold)
    box(0,0,.078,1.91,2.91,.048,[teal,red,ink][j+1])
    box(0,0,.111,1.74,2.71,.028,paper)
    box(0,.19,.134,1.57,1.87,.033,[0x196770,0xbb3b22,0x296575][j+1])
    s.hoop(pos(0,.19,.19),.628,.035,gold,[0,0,0])
    for(let i=0;i<8;i++){
      const r=i*tau/8
      s.tri(pos(.168*cos(r-.54),.19+.168*sin(r-.54),.19),pos(.57*cos(r),.19+.57*sin(r),.19),pos(.168*cos(r+.54),.19+.168*sin(r+.54),.19),i%2?gold:paper)
    }
    s.ball(pos(0,.19,.21),.162,red)
    for(let i=-1;i<=1;i++)box(.31*i,-1,.169,.127,.127,.058,ink,.785)
  }
}
function gamepad(s){
  const at=(x,y,z)=>v(x,y,z)
  s.box(at(0,.14,0),2.43,1.53,.63,ink)
  for(let d of [-1,1]){
    s.gem(at(d*1.22,-.26,0),.81,1.29,.53,ink,[0,0,d*.36],2)
    s.gem(at(d*1.18,.23,.182),.83,.811,.383,paper,null,2)
    s.box(at(d*1.21,.998,.06),.72,.23,.44,red)
    s.rod(at(d*.55,-.3,.3),at(d*.55,-.3,.62),.266,teal,.266,18)
    s.rod(at(d*.55,-.3,.61),at(d*.55,-.3,.7),.211,ink,.211,18)
    s.box(at(d*.18,.35,.36),.195,.082,.084,gold)
  }
  s.box(at(-1.28,.29,.59),.27,.9,.19,ink)
  s.box(at(-1.28,.29,.59),.9,.27,.19,ink)
  for(let i=0;i<4;i++){
    const x=1.26+.34*cos(i*PI/2),y=.29+.34*sin(i*PI/2)
    s.rod(at(x,y,.45),at(x,y,.69),.152,[red,gold,teal,ink][i],.152,16)
  }
}
// The three stops in the work history share a little brass and walnut plinth.
function plinth(s){
  s.pillar(v(0,-1.52,0),1.95,1.83,.21,0x803f26,32)
  s.pillar(v(0,-1.396,0),1.95,1.95,.061,gold,32)
  s.pillar(v(0,-1.31,0),1.86,1.96,.12,ink,32)
}
function graz(s){
  plinth(s)
  const wood=0x653322,terracotta=0xb93117
  s.box(v(0,-.48,0),1.69,1.58,1.69,paper)
  s.box(v(0,-1.13,0),1.84,.26,1.84,0xcfa36e)
  s.box(v(0,.37,0),2.14,.2,2.14,wood)
  s.box(v(0,.6,0),2,.3,2,0x9f5c2b)
  for(let i=-3;i<=3;i++){
    s.box(v(i*.31,.64,1),.062,.38,.06,wood)
    s.box(v(1,.64,i*.31),.06,.38,.062,wood)
  }
  for(let i=0;i<6;i++){
    const w=1.64-i*.2
    s.pillar(v(0,.855+i*.145,0),w-.25,w,.16,i%2?terracotta:0xdd4821,4,[0,PI/4,0])
  }
  s.rod(v(0,1.6,0),v(0,1.98,0),.074,wood,.036)
  s.ball(v(0,1.91,0),.1,gold)
  for(let face of [0,1]){
    const at=(x,y,z)=>face?v(z,y-.36,-x):v(x,y-.36,z)
    for(const [depth,radius,col] of [[.88,.603,wood],[.912,.547,gold],[.928,.51,ink]])s.rod(at(0,0,.847),at(0,0,depth),radius,col,radius,32)
    for(let i=0;i<12;i++){
      const a=i*PI/6
      s.rod(at(.38*sin(a),.38*cos(a),.95),at(.467*sin(a),.467*cos(a),.95),.026,paper)
    }
    s.rod(at(0,0,.97),at(-.34,.17,.97),.039,gold)
    s.rod(at(0,0,.97),at(.13,.207,.97),.037,gold)
    s.ball(at(0,0,.99),.068,red)
  }
  for(let d of [-1,1]){
    const x=d*1.24,z=d*.42
    s.rod(v(x,-1.26,z),v(x,-.35,z),.084,wood)
    for(let i=0;i<3;i++)s.gem(v(x,-.64+.31*i,z),.411-i*.06,.51,.42,[0x257765,0x559f55,0xb9b948][i])
  }
}
function citi(s){
  plinth(s)
  // Three cabinets connected by a cable, one for each application.
  for(const k of [-1,0,1]){
    const x=k*1.09,z=k?.34:-.39,n=k===0?6:k<0?3:4
    s.box(v(x,-1.24+.207*n,z),.94,n*.414,1.09,ink)
    for(let j=0;j<n;j++){
      const y=-1.016+.406*j
      s.box(v(x,y,z),1,.346,1.2,j%2?0x166588:0x2687a4)
      s.box(v(x,y,z+.614),.87,.23,.053,ink)
      for(let i=0;i<3;i++)s.box(v(x-.315+i*.119,y,z+.655),.052,.116,.026,0x96ddde)
      s.ball(v(x+.3,y,z+.65),.07,j%3===2?gold:0x6ae4b1)
    }
    s.box(v(x,-1.19+.414*n,z),1,.095,1.2,paper)
  }
  s.tube([v(-1.08,-.01,.35),v(-1.28,1.1,.28),v(-.82,1.63,0),v(.32,1.71,-.17),v(1.18,1.22,.37),v(1.1,.41,.35)],.077,red,8,28)
  s.ball(v(.3,1.71,-.17),.153,gold)
}
function falabella(s){
  plinth(s)
  const green=0x388d61,lime=0x96b935
  s.box(v(0,-.12,-.23),2.81,2.22,1.52,paper)
  s.box(v(0,.91,-.22),3.04,.38,1.77,green)
  s.box(v(0,1.14,-.23),3.16,.13,1.83,lime)
  s.box(v(0,-.51,.545),2.57,1.45,.07,ink)
  for(let j=0;j<9;j++){
    const x=(j-4)*.34,col=j%2?paper:lime
    s.box(v(x,.62,.92),.342,.148,.99,col,[.51,0,0])
    s.rod(v(x,.35,1.29),v(x,.35,1.42),.171,col,.171,14)
  }
  for(let i=0;i<3;i++){
    const x=-.895+.577*i
    s.box(v(x,-.535,.78),.456,.61,.07,paper,[0,0,i*.11-.1])
    s.box(v(x,-.435,.845),.31,.252,.034,[teal,red,gold][i])
    for(let j=0;j<2;j++)s.box(v(x,-.66-.082*j,.85),.281-.078*j,.033,.034,ink)
  }
  s.box(v(-.395,-.94,.74),1.85,.15,.56,green)
  s.box(v(.48,-.51,.63),.098,1.47,.12,gold)
  s.box(v(.908,-.529,.664),.63,1.32,.11,teal)
  s.box(v(.915,-.288,.733),.49,.692,.077,0x97dcd3)
  s.ball(v(.73,-.774,.81),.08,gold)
}
export const SUNRISE={sun:0xffd9ae,power:3.35,sky:0xfff0f4,ground:0xc79ab0,fill:1.62}
// A single WebGL context draws the six objects on demand.
export function keepsakes(light={sun:0xffecd3,power:3.21,sky:0xfff9da,ground:0x91bdeb,fill:1.71}){
  const cardsUI=[...document.querySelectorAll('[data-keepsake],[data-career],[data-object]')]
  if(!cardsUI.length)return
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  renderer.setSize(520,432)
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-2.72,2.72,2.26,-2.26,.1,20)
  cam.position.z=9
  const sun=new T.DirectionalLight(light.sun,light.power)
  sun.position.set(-4,7,8)
  scene.add(sun,new T.HemisphereLight(light.sky,light.ground,light.fill))
  const parent=group(scene),mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:18,specular:0x464131})
  const builders={notebook,cards,gamepad,graz,citi,falabella},nameOf=b=>b.dataset.object||b.dataset.keepsake||b.dataset.career,TILT={notebook:.23,cards:.18,gamepad:-.24}
  const objects=cardsUI.map(b=>{
    const s=new Sculpture()
    builders[nameOf(b)](s)
    return s.mesh(parent,mat)
  })
  cardsUI.forEach((b,i)=>{
    const ctx=b.querySelector('canvas').getContext('2d')
    let queued=false,x=0,y=0
    function render(){
      queued=false
      objects.forEach((o,j)=>o.visible=i===j)
      parent.rotation.set((nameOf(b) in TILT ? -.32 : .235)+.41*y,-.31+.7*x,TILT[nameOf(b)]??0)
      renderer.render(scene,cam)
      ctx.clearRect(0,0,520,432);ctx.drawImage(renderer.domElement,0,0)
    }
    function update(a=0,d=0){
      x=a;y=d
      if(!queued){requestAnimationFrame(render);queued=true}
    }
    render()
    b.addEventListener('pointermove',e=>{
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
      const r=b.getBoundingClientRect()
      update((e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5)
    })
    b.addEventListener('pointerleave',()=>update())
  })
}
