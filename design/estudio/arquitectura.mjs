import * as T from 'three'
import {Sculpture,v,seed,rand,pick,PI,tau,sin,cos,stone,gold,bronze,rgb} from './taller.mjs'
import {leaf} from './follaje.mjs'
const ink=0x183348, ivory=0xf3dbaf, wood=0x6e3422, gilt=0xf9aa28, teal=0x107577
const radial=(a,r,y)=>v(r*sin(a),y,r*cos(a))
const flat=[PI*.5,0,0]
function lamp(s,lit,p,h=.42){
  s.pillar(p.clone().add(v(0,h*.12,0)),h*.12,h*.18,h*.24,wood,6)
  lit.pillar(p.clone().add(v(0,h*.49,0)),h*.21,h*.16,h*.53,0xffda68,6)
  s.pillar(p.clone().add(v(0,h*.85,0)),.006,h*.31,h*.33,teal,6)
  s.ball(p.clone().add(v(0,h*1.04,0)),h*.06,gilt)
}
function observatory(s,lit){
  // Two open arcades hold small instruments. Their copper roofs read above the trees.
  for(const sign of [-1,1]){
    const x=sign*2.82,z=-.86,y=sign>0?3.16:2.72
    s.pillar(v(x,.67,z),.72,.88,1.33,stone[1],10)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      const point=(r,h)=>radial(a,r,h).add(v(x,0,z))
      s.pillar(point(.56,y/2+.46),.074,.094,y-1,ivory,8)
      s.pillar(point(.56,y-.17),.145,.082,.29,stone[1],8)
      s.pillar(point(.56,1.44),.12,.14,.24,stone[0],8)
      const pts=Array.from({length:8},(_,j)=>{
        const b=a+PI/4*(j/7)
        return radial(b,.566,y-.24+.15*sin(j/7*PI)).add(v(x,0,z))
      })
      s.tube(pts,.066,ivory,5,7)
      const edge=[point(.883,y+.12),point(.61,y+.23),point(.34,y+.61),point(.09,y+.78)]
      s.tube(edge,.022,gilt,6,10)
    }
    s.pillar(v(x,y,z),.82,.72,.19,stone[0],16)
    s.pillar(v(x,y+.135,z),.66,.89,.16,teal,16)
    s.pillar(v(x,y+.435,z),.21,.66,.47,teal,16)
    s.pillar(v(x,y+.79,z),.023,.29,.41,gilt,8)
    s.rod(v(x,y+.88,z),v(x,y+1.45,z),.021,bronze)
    lit.ball(v(x,y+1.35,z),.076,gold)
    s.hoop(v(x,y+.054,z),.84,.023,gilt,flat,36)
    s.hoop(v(x,1.36,z),.81,.046,bronze,flat,36)
    s.hoop(v(x,1.45,z),.79,.026,gold,flat,36)
    s.pillar(v(x,y-.19,z),.08,.045,.37,wood,8)
    lit.gem(v(x,y-.5,z),.157,.293,.16,0xffc137)
  }
  // A radial instrument scale on the observatory floor.
  for(let j=0;j<48;j++){
    let a=j*tau/48
    s.box(radial(a,1.34,.933),.036,.024,j%4?.23:.46,j%4?bronze:teal,[0,a,0])
  }
  for(const d of [-1,1]){
    const x=d*1.04
    const rope=[v(x,.91,4.2),v(x,.79,3.52),v(x,1.03,2.84),v(x,1.6,2.06)]
    s.tube(rope,.03,bronze)
    for(let k=1;k<8;k++){
      const p=new T.CatmullRomCurve3(rope).getPoint(k/8)
      lit.ball(p,.044,gold)
    }
  }
}
function chipworks(s,lit){
  // A submerged bus of blue slate and brass, with taller stacks near the back.
  s.pillar(v(0,.52,0),2.04,2.43,.95,ink,8)
  for(let i=0;i<8;i++){
    const z=4.58-.363*i,y=.21+i*.109
    s.box(v(0,y-.136,z),1.63,.258,.33,ink)
    for(let k of [-1,1]){
      s.box(v(k*.77,y-.08,z),.117,.16,.331,gold)
      lit.box(v(k*.55,y,z),.037,.022,.32,0xffbb2e)
    }
    s.box(v(0,y,z),.22,.027,.2,teal,[0,PI/4,0])
  }
  for(const k of [-1,1]){
    for(let j=0;j<7;j++){
      const a=.43+j*.36,r=j%2?3.37:3.09,h=[.74,.8,1.22,1.95,2.98,2.32,2.58][j]
      const p=radial(a*k,r,0)
      const loc=(x,y,z)=>v(p.x+x,y,p.z+z)
      s.box(loc(0,h*.45,0),.56,h*.9,.6,ink)
      s.box(loc(0,h-.16,0),.59,.062,.64,gold)
      s.box(loc(0,h+.03,0),.48,.29,.52,0x184667)
      s.box(loc(0,h+.2,0),.42,.076,.46,bronze)
      for(let n=-1;n<2;n++){
        lit.box(loc(n*.135,h*.55,.306),.034,.5*h,.027,0x44edfc)
        s.box(loc(.294*k,h*.55,n*.15),.025,.63*h,.038,gold)
      }
      if(j%2===0){
        s.rod(loc(0,h+.18,0),loc(0,h+.67,0),.024,gilt)
        lit.ball(loc(0,h+.67,0),.065,0xbdfcff)
      }
    }
  }
  for(let j=-4;j<=4;j++){
    const h=1.6-.28*Math.abs(j)
    s.box(v(j*.18,-.11-.5*h,4.47),.136,h,.19,ink)
    s.box(v(j*.18,-.135-.5*h,4.569),.03,h-.24,.03,bronze)
    lit.box(v(j*.18,-h,4.58),.055,.07,.021,0xfed74e)
  }
}
function canal(s,lit,g,mat,animate){
  for(const d of [-1,1]){
    const x=d*2.74
    for(let b=0;b<12;b++){
      const size=b%2?.62:.7
      s.box(v(x,.16+.322*b,-1.72),size,.316,size*1.46,pick(stone))
    }
    for(let b=0;b<5;b++)s.box(v(x+(b-2)*.13,4.27,-1.72),.117,.19,.93,stone[3])
    s.box(v(x,4.09,-1.72),.94,.19,1.24,ivory)
    lamp(s,lit,v(x,4.34,-1.78),.69)
    for(let b=0;b<7;b++){
      const p=radial(d*(.59+.18*b),2.29,0).add(v(0,0,1.69))
      s.box(v(p.x,.36,p.z),.41,.16,.47,pick(stone),[0,d*(.59+.18*b),0])
      if(b%3===0)lamp(s,lit,v(p.x,.45,p.z),.42)
    }
    for(let b=0;b<6;b++)s.box(v(d*(.22+.41*b),3.83,-1.21),.35,.1,.079,teal)
  }
  s.hoop(v(-.16,2.46,1.56),.32,.054,gold,[0,0,0],32)
  // Ballistic drops leave the turning blades at the line of contact with the pool.
  const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:0xdbffff}),92)
  const dummy=new T.Object3D()
  const spec=Array.from({length:drops.count},()=>[rand(),rand(-.85,.94),rand(.04,.83),rand(.014,.052),rand(.78,1.2)])
  for(let i=0;i<drops.count;i++)drops.setColorAt(i,new T.Color(i%2?0x94effc:0xe6fffa))
  drops.frustumCulled=false;g.add(drops)
  animate.push(t=>{
    spec.forEach(([offset,x,z,r,speed],i)=>{
      const u=(offset+t*speed*1.36)%1
      dummy.position.set(-.04+x*(1+u*.35),.38+2.68*u*(1-u),.93+z+u*1.5)
      dummy.scale.setScalar(r*(1-u*.65));dummy.updateMatrix()
      drops.setMatrixAt(i,dummy.matrix)
    })
    drops.instanceMatrix.needsUpdate=true
  })
}
function depot(s,lit){
  // A covered platform sits over the rock, reached by a timber suspension walkway.
  for(let i=0;i<15;i++){
    const z=4.61-i*.219,y=.42+.037*i-.115*sin(PI*i/14)
    s.box(v(0,y,z),1.59,.096,.196,pick([0x934c2b,0xc2763e,0x79452b,0x9e5931]))
    for(const k of [-1,1]){
      s.box(v(k*.57,y-.09,z),.11,.14,.24,wood)
      s.ball(v(k*.59,y+.043,z),.036,gold)
      if(i%3===0){
        s.box(v(k*.805,y+.16,z),.114,1.05,.114,wood)
        s.box(v(k*.805,y+.695,z),.145,.07,.146,bronze)
      }
    }
  }
  for(let d of [-1,1]){
    s.tube(Array.from({length:19},(_,i)=>v(d*.805,1.04+i*.028-.15*sin(i*PI/18)-.073*sin(i*PI/4.5),4.61-i*.146)),.024,ivory)
    s.box(v(-.31,1.79,.22+d*1.13),3.42,.14,.16,wood)
    for(let j=-6;j<=6;j++)s.box(v(-.3+j*.251,2.034,.22+d*.64),.033,.05,1.59,teal,[.51*d,0,0])
    // Facade timbers, covered ticket window and an entrance.
    for(let j=0;j<4;j++)s.box(v(-1.6+j*.861,1.14,.22+1.09*d),.1,1.34,.11,wood)
    s.box(v(0,1.22,.22+1.13*d),.62,.88,.085,0x344a49)
    for(let j=0;j<5;j++)s.box(v(-.23+.114*j,1.22,.22+1.18*d),.022,.86,.03,bronze)
    for(let j of [-1.14,.72])lit.box(v(j,1.23,.22+1.047*d),.25,.39,.019,0xffd479)
    s.pillar(v(d*3.06,4.91,-.29),.027,.21,.56,0xbb4e24,8)
    lit.ball(v(d*3.06,5.22,-.29),.066,0xff603e)
    lamp(s,lit,v(d*.805,1.13,4.61),.34)
  }
  s.box(v(-1.11,2.43,-.19),.39,1.44,.4,0xa54f2a)
  for(let j=0;j<4;j++)s.box(v(-1.11,2.63+.145*j,-.19),.409,.031,.41,ivory)
  s.box(v(-1.11,3.19,-.19),.5,.125,.51,wood)
  for(let j=0;j<3;j++){
    const p=v(-1.4+.31*(j%2),.47+.42*(j===2?1:0),2.14+j%2*.44)
    s.box(p,.54,.56,.56,0xbe723e)
    s.box(p.clone().add(v(0,0,.282)),.067,.68,.05,wood,[0,0,.79])
    for(let k of [-1,1])s.box(p.clone().add(v(.21*k,0,.283)),.062,.56,.046,wood)
  }
}
function atrium(s,lit){
  // Curving stepping stones reach a ring of folded petals. The opening frames the heart.
  for(let i=0;i<10;i++){
    const c=v(.73*sin(i*.353)-.19,.14+i*.088,4.37-i*.29),r=rand(.57,.75)
    s.pillar(c,r,r*.87,.184,pick(stone),9)
    s.pillar(c.clone().add(v(0,-.105,0)),r*.91,r*.77,.079,0x886439,9)
    if(i%3===1)s.hoop(c.clone().add(v(0,.099,0)),.162,.012,bronze,flat,20)
  }
  for(let n=0;n<16;n++){
    const a=n*tau/16
    const root=radial(a,1.58,.53)
    const tip=radial(a,2.14,.87+Math.abs(sin(a))*.36)
    leaf(s,root,tip,.33,-a,n%2?0x498537:0x7a9e3d)
  }
  for(let d of [-1,1]){
    const r=d*2.43
    s.pillar(v(r,.69,-.29),.27,.44,1.28,0xb78d62,9)
    s.pillar(v(r,1.38,-.29),.48,.29,.19,ivory,9)
    for(let j=0;j<2;j++){
      // The broken upper halves of two rain collectors lean out towards the garden.
      const p=[v(r,1.38,-.29),v(r+d*.32,2.42,-.33),v(r+d*.16,3.58,-.64),v(r-d*.79,4.43,-.89)]
      p.forEach((q,i)=>q.z-=j*.31*i)
      s.tube(p,t=>.093-.052*t,0x8a5630,7,28)
      const c=new T.CatmullRomCurve3(p)
      for(let k=1;k<11;k++){
        const u=k/11,point=c.getPoint(u)
        const end=c.getPoint(Math.min(.999,u+.119)).add(v(.25*d*(k%2?1:-1),.02,.16))
        leaf(s,point,end,.135,.61, k%2?0x47873d:0x649935)
      }
      lit.ball(p[3],.092,0xffc063)
    }
    for(let i=0;i<9;i++){
      const a=d*(.42+rand(0,.68)),p=radial(a,rand(2.19,3.88),0)
      const h=rand(.32,.83)
      const end=p.clone().add(v(rand(-.38,.38),h,.24))
      s.rod(p,end,.021,0x547431)
      for(let j=0;j<6;j++){
        const a=j*tau/6
        leaf(s,end,end.clone().add(v(.22*sin(a),.096,.22*cos(a))),.09,-a,i%2?0xff808c:0xffe2c5)
      }
      lit.ball(end.clone().add(v(0,.063,0)),.057,gold)
    }
  }
  for(let j=0;j<9;j++){
    const a=rand(.18,1.2)*(j%2===0?-1:1)
    const start=radial(a,4.53,.06),end=radial(a,3.12,-rand(2.26,3.93))
    const pts=[start,radial(a-.055,4.61,-.51),radial(a+.03,4.11,-1.66),end]
    s.tube(pts,u=>.068*(1-u*.91),0x744321)
    const vine=new T.CatmullRomCurve3(pts)
    for(let k=0;k<15;k++){
      const p=vine.getPoint(k/15),q=p.clone().add(v(k%2?.21:-.21,-.29,.12))
      leaf(s,p,q,.125,.52,pick([0x597a25,0x8fa532,0x809824]))
    }
  }
}
function weather(s,lit,g,m,animate){
  // A weather station. A gallery under the roof and a rotating cup anemometer.
  s.pillar(v(0,2.04,0),1.24,1.02,.19,wood,24)
  for(let i=0;i<24;i++){
    const a=i*PI/12
    const p=radial(a,1.17,2.36)
    if(Math.abs(sin(a))>.39){
      s.box(p,.053,.52,.055,ivory,[0,a,0])
      s.rod(radial(a,1.175,2.57),radial(a+PI/12,1.175,2.57),.038,wood)
      s.rod(radial(a,1.15,2.11),radial(a,.914,1.73),.047,bronze)
    }
    if(i%2===0){
      s.rod(radial(a,1.14,3.6),radial(a,.11,4.95),.032,0x53a491,.01)
      lit.box(radial(a,.942,2.64),.127,.23,.053,0xffc454,[0,a,0])
    }
  }
  for(let j=0;j<7;j++){
    const r=1.147-j*.141
    s.hoop(v(0,3.6+j*.186,0),r,.025,0x164757,flat,36)
  }
  s.pillar(v(0,5.04,0),.052,.16,.28,gold,8)
  s.rod(v(0,5,0),v(0,5.64,0),.025,wood)
  const dial=new Sculpture()
  for(let i=0;i<3;i++){
    const a=i*tau/3
    dial.rod(v(),radial(a,.48,0),.023,bronze)
    dial.ball(radial(a,.51,0),.114,0xc74817)
  }
  const device=dial.mesh(g,m.brass,false);device.position.y=5.52
  animate.push(t=>device.rotation.y=t*1.75)
  for(let d of [-1,1]){
    for(let j=0;j<24;j++){
      const p=v(d*(1.22+rand(0,1)),.15,rand(1.47,3.1))
      const tip=p.clone().add(v(rand(-.16,.16),rand(.41,.85),.1))
      s.rod(p,tip,.013,0x8b8532,.008,4)
      s.gem(tip,.045,.18,.043,gold,[0,0,-.24])
    }
  }
}
export function buildings(s,g,k,m,animate){
  seed(2193+k*33)
  const lit=new Sculpture()
  ;[observatory,chipworks,canal,depot,atrium,weather][k](s,lit,g,m,animate)
  lit.mesh(g,m.lamp,false)
}
