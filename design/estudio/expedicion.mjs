import {resident} from './espacio.mjs'
import * as T from 'three'
import {Sculpture,group,v,tau,PI,sin,cos,rand,seed,pick,gold,bronze,stone,rgb,skip,apart} from './taller.mjs'
import {leaf,cypress,cushion,vine,flower,sward} from './follaje.mjs'
// Locations are fixed in the same coordinate frame as the main islands.
// Monuments in order: wave, whirlpool, pages, optimizer tracks and twin clocks.
export const moons=[v(-31,2,-20),v(24,1,-16),v(-30,1,-2),v(-17.7,3.65,-18.8),v(4.5,3,-29),v(6.9,.88,-12),v(-7.45,1.6,-11.9)]
const ink=0x145568,copper=0xb34c20,cream=0xffefbe
function glassRing(s,center,r,c,angle){s.hoop(center,r,.055,c,angle,42)}
export function buildMoon(parent,index,mat){
  const p=group(parent),ground=new Sculpture(),crest=new Sculpture()
  seed(994+index)
  const r=2.18
  ground.pillar(v(0,-.88,0),2.03,.68,1.86,0x665844,13)
  ground.pillar(v(0,.06,0),2.02,2.18,.21,0x9da22d,13)
  ground.pillar(v(0,.22,0),1.54,1.63,.21,cream,18)
  ground.hoop(v(0,.35,0),1.41,.054,gold,[PI/2,0,0])
  for(let j=0;j<23;j++){
    const a=j*tau/23,x=r*sin(a),z=r*cos(a)
    ground.rod(v(x*.48,-rand(1.1,2.77),z*.47),v(x,0,z),.066,pick([0x636454,0x3a4a4e,0x535052]),.41,6)
    const hue=pick([0x7ba226,0x97a01a,0xe6ab2d]);skip(20)
    apart(j*29+index,()=>cushion(ground,v(x,.05,z),.52,.27,hue,{dense:1.2}))
    for(let k=0;k<5;k++){const p=v(x+rand(-.16,.16),rand(.26,.44),z+rand(-.21,.21)),c=pick([0xffd000,0xff6c32,0xfffabe]);skip(80);apart(j*5+k,()=>flower(ground,v(p.x,.18,p.z),p.y-.06,.062,c))}
    if(j%4===0)cypress(ground,x,.15,z,.5+rand()*.8)
  }
  const origin=v()
  if(index===0){
    for(let n=0;n<11;n++){
      const points=Array.from({length:22},(_,j)=>v(-1.71+j*.16,.88*sin(j*.324+n*.163),(n-5)*.18))
      crest.tube(points,.042,n===5?gold:ink,5,25)
      for(const k of [0,10,21])crest.ball(points[k],.08,gold)
    }
  }else if(index===1){
    for(let j=0;j<5;j++){
      const points=Array.from({length:31},(_,i)=>{
        const a=i*.225+j*tau/5,q=.3+.041*i
        return v(q*cos(a),-1.24+.08*i,q*sin(a))
      })
      crest.tube(points,.115,j%2?0x0fb2ab:0x39cfff,8,32)
      crest.ball(points[30],.176,j%2?cream:gold)
    }
  }else if(index===2){
    for(let sign of [-1,1]){
      const rot=sign*.36
      for(let j=0;j<9;j++){
        const a=rot+j*.012*sign
        crest.box(v(sign*.832,j*.05-.6,0),1.75,.063,2.35,j?cream:ink,[0,0,a])
      }
      for(let j=0;j<6;j++)crest.box(v(sign*.83,-.396,.87-j*.34),1.18,.023,.04,bronze,[0,0,.46*sign])
    }
    crest.rod(v(.11,-.49,0),v(.69,1.83,-.28),.026,copper)
    for(let j=0;j<12;j++){
      const a=j/12
      leaf(crest,v(.25+.41*a,.19+1.5*a,-.18),v(.4+.41*a+(j%2?1:-1)*.52*sin(PI*a),.49+1.5*a,-.21),.145,.6,0x0e958f)
    }
  }else if(index===3){
    for(let j=0;j<3;j++){
      const a=j*1.04,k=1.62-j*.16
      glassRing(crest,origin,k,[gold,copper,ink][j],[0,a,0])
      crest.ball(v(cos(a)*k,0,-sin(a)*k),.24,[ink,0xef3b17,gold][j])
    }
    crest.ball(origin,.36,0xffad18)
  }else if(index===4){
    for(let j of [-1,1]){
      const c=v(j*.85,j*.24,0)
      glassRing(crest,c,.81,j===1?ink:bronze)
      for(let i=0;i<12;i++)crest.ball(c.clone().add(v(.72*sin(i*PI/6),.72*cos(i*PI/6),0)),.06,gold)
      crest.rod(c,c.clone().add(v(.46*j,.33,.06)),.067,ink)
      crest.rod(c,c.clone().add(v(-.19,.59,.06)),.045,copper)
      crest.ball(c,.134,gold)
    }
  }
  if(index===5){
    // A threaded route rising between enamel survey pins.
    const points=[[-1.4,-.8,.3],[-1.05,.37,-.2],[-.42,-.13,.45],[.16,1.25,-.28],[.54,.24,.29],[1.41,.79,-.2],[1.24,-.72,.16]].map(a=>v(...a))
    for(const [a,b] of [[0,1],[0,2],[1,3],[2,3],[2,4],[3,5],[4,5],[5,6],[4,6],[1,2]]){
      const best=a===0&&b===2||a===2&&b===4||a===4&&b===6
      crest.rod(points[a],points[b],best?.098:.048,best?copper:ink)
    }
    points.forEach((p,i)=>crest.ball(p,.234,[0,6].includes(i)?copper:gold))
    glassRing(crest,origin,1.79,ink)
  }
  if(index===6){
    for(let i=0;i<3;i++)glassRing(crest,origin,.68+i*.5,i===1?gold:ink,[.42,.2,0])
    crest.rod(origin,v(1.49,.77,.01),.068,copper)
    crest.ball(origin,.236,cream)
    crest.ball(v(-.81,.84,.55),.21,copper)
    for(let i=0;i<7;i++)crest.ball(v(-.8-.11*i,.81-i*.18,.56-.07*i),.102-.009*i,gold)
  }
  const enamel=[0x164c7e,0x178f92,0xa75122,0x327364,0xc15a15,0xa34525,0x15778d][index]
  ground.pillar(v(0,.34,0),1.35,1.35,.052,enamel,44)
  for(let k=0;k<3;k++)ground.hoop(v(0,.372,0),[.31,.86,1.19][k],.012,gold,[PI/2,0,0])
  for(let j=0;j<32;j++){
    const a=tau*j/32,dir=v(cos(a),0,sin(a))
    const point=(r,d=0)=>v(cos(a+d)*r,.379,sin(a+d)*r)
    ground.tri(point(1.31,-.021),point(j%4?.97:.47),point(1.31,.021),cream)
    if(j%4===0)ground.ball(point(1.23),.049,gold)
    const root=dir.clone().multiplyScalar(2.16)
    if(j%2===0){
      const len=rand(.45,1.31)
      skip(231);apart(j*13+index,()=>vine(ground,root.clone().multiplyScalar(1.16).setY(.10),dir,len))
    }
    for(let u=0;u<6;u++){
      const b=point(rand(1.62,2.31),rand(-.18,.18))
      b.y=.227
      const top=b.clone().add(v(rand(-.26,.26),rand(.18,.44),rand(-.27,.27)));skip(2)
      if(u%2){const c=pick([0xffeada,0xfee672,0xe24a17]);skip(20);apart(j*11+u,()=>flower(ground,b,top.y-b.y,.058,c))}
    }
  }
  apart(index+90,()=>sward(ground,260,()=>{const a=rand(0,tau),r=rand(1.56,2.30);return [cos(a)*r,sin(a)*r,1]},(x,z)=>.17-.5*Math.max(0,Math.hypot(x,z)-2.1),{colors:[0x3c6a2b,0x75993a,0xb0c04b],tall:.36}))
  ground.mesh(p,mat.base)
  const object=crest.mesh(p,mat.brass)
  return {g:p,update(t){
    object.position.y=2.07+.15*sin(t*1.72+index)
    object.rotation.y=index===1||index===3?t*.46:sin(t*.64)*.49
    object.rotation.z=index===3?t*.24:.053*sin(t*1.31)
  }}
}
function butterflies(parent,mat,center){
  const colony=[]
  for(let i=0;i<12;i++){
    const body=group(parent),wings=[]
    for(let sign of [-1,1]){
      const wing=new Sculpture()
      const color=pick([0xffdc69,0xff6d21,0x00e4cc,0xffed95])
      wing.gem(v(sign*.102,.023,-.089),.113,.019,.167,color,[0,sign*.46,0])
      wing.gem(v(sign*.094,0,.058),.086,.01,.085,0xf98620)
      wing.ball(v(sign*.138,.034,-.119),.024,0x442c1e)
      wings.push(wing.mesh(body,mat,false))
    }
    resident(body,'butterfly',[[0,.305]])
    colony.push({body,wings})
  }
  return t=>colony.forEach(({body,wings},i)=>{
    const a=i*tau/12+t*.32+1.1,r=5.37+sin(t*.76+i)*.36
    body.position.set(r*sin(a),2.62+.71*sin(t*1.79+i)+.46*sin(i*4+t)+2.1*Math.max(0,-cos(a)),r*cos(a)+2.18).add(center)
    body.rotation.y=a+PI*.55
    wings[0].rotation.z=.94*sin(17*t+i);wings[1].rotation.z=-wings[0].rotation.z
  })
}
function koi(parent,mat,center){
  const school=[]
  for(let j=0;j<5;j++){
    const body=group(parent),fish=new Sculpture()
    fish.gem(v(),.18,.25,.57,0xffedcb,null,1)
    fish.gem(v(0,.06,-.28),.166,.21,.22,0xec4d1d)
    for(let k of [-1,1]){
      fish.ball(v(k*.134,.089,-.336),.042,0x253241)
      fish.gem(v(k*.22,0,0),.23,.021,.124,0xffac3d,[0,-k*.6,0])
    }
    fish.mesh(body,mat,false)
    const fin=new Sculpture()
    for(let k of [-1,1])fin.gem(v(0,.1*k,.15),.054,.114,.279,0xef6727,[-.55*k,0,0])
    const tail=fin.mesh(body,mat,false);tail.position.z=.45
    resident(body,'koi',[[0,.56],[.66,.38]])
    school.push({body,tail})
  }
  return t=>school.forEach(({body,tail},j)=>{
    const a=t*.46+1.25*j+3.08
    const path=q=>v(-6.94+1.42*cos(q),.68+sin(2*q+j)*1.04,3.64+3.02*sin(q)).add(center)
    body.position.copy(path(a));body.lookAt(path(a-.02));tail.rotation.y=sin(t*10+j)*.62
  })
}
export function habitats(scene,materials,centers){
  const fauna=[butterflies(scene,materials.base,centers[4]),koi(scene,materials.base,centers[2])]
  const outcrops=group(scene)
  seed(551)
  // Wind-shaped stone spires and secluded groves give free flight a foreground and a horizon.
  for(let i=0;i<17;i++){
    let a=i*2.4,r=rand(44,64),x=cos(a)*r,z=sin(a)*r-9,y=rand(-13,-6)
    const p=group(outcrops,x,y,z),s=new Sculpture(),scale=rand(.42,1.38)
    p.scale.setScalar(scale)
    s.pillar(v(0,-1.73,0),2.3,.23,3.68,0x495962,7)
    s.pillar(v(0,.1,0),2.34,2.29,.33,0x8ca425,8)
    for(let j=0;j<10;j++){
      const b=j*tau/10
      s.rod(v(1.11*cos(b),-rand(1.2,3.6),1.11*sin(b)),v(2*cos(b),.21,2*sin(b)),.08,0x506054,.62,5)
      s.gem(v(2*cos(b),.23,2*sin(b)),.72,.26,.72,0xa0ad30)
    }
    if(i%3===0){
      for(const k of [-1,1])s.pillar(v(k*.97,1.42,0),.22,.28,2.66,stone[i%4],8)
      s.hoop(v(0,2.78,0),1,.139,gold)
    }else for(let j=0;j<6;j++)cypress(s,rand(-1.5,1.5),.21,rand(-1.5,1.5),rand(1.2,3.06))
    s.mesh(p,materials.base,false)
  }
  return (t,width)=>{outcrops.visible=width>.92;for(const f of fauna)f(t)}
}
