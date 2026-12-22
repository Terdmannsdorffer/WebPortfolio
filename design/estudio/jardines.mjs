import * as T from 'three'
import {refugio} from './refugio.mjs'
import {heights,motes} from './alturas.mjs'
import {buildings} from './arquitectura.mjs'
import {Sculpture,group,seed,v,rand,pick,stone,gold,bronze,shade,leaf,frond,cypress,tree,rgb,PI,sin,cos,tau} from './taller.mjs'
const bronzeDark=0x683a22,ivory=0xffe1a2,glass=0x164f61,azure=0x24e5fb
const angleY=[PI/2,0,0],zero=v()
let heartBytes=null
export const useHeart=bytes=>{heartBytes=bytes}          // the site fetches the mesh; the disk build inlines it
// day, dusk, night as 0, 1, 2, or anything in between
export const level=(a,x)=>{const i=Math.min(a.length-2,Math.floor(x));return a[i]+(a[i+1]-a[i])*(x-i)}
function plinth(s,x,y,z,r,h){
  s.pillar(v(x,y+h/2,z),r*.96,r,h,0xd9bc8a,12)
  s.pillar(v(x,y+h-.05,z),r*1.03,r,.12,ivory,12)
  s.pillar(v(x,y+h-.16,z),r*.98,r,.06,bronze,12)
}
// The cliffs are built from overlapping, irregular basalt columns interrupted by turf shelves.
function cliff(s,k){
  const faces=[0x5b5e58,0x4b5856,0x44535a,0x685e50,0x8b7360,0x374955,0x56605d]
  const turf=k===3?[0xdc9330,0xe7a53a,0xaf7e2f]:[0x90a530,0x749731,0xbaba34,0xb2ab23,0x658832]
  s.pillar(v(0,-2.14,0),2.78,.81,2.94,0x344653,11)
  s.pillar(v(0,-1.1,0),3.99,2.42,1.86,0x5d6350,15)
  s.pillar(v(0,-.012,0),3.69,3.66,.226,turf[1],15)
  for(let j=0;j<3;j++){
    let count=[32,23,12][j]
    for(let i=0;i<count;i++){
      const a=i*tau/count+j*.53,r=[3.91,2.55,1.42][j]+rand(-.17,.22),x=sin(a)*r,z=cos(a)*r
      const top=j?-1.1:(Math.abs(x)<1.17&&z>0?-.47:rand(-.28,.19)),len=[rand(.67,2.38),rand(1.1,2.7),rand(1.85,3.4)][j]
      const w=rand(.42,.72),dx=sin(a),dz=cos(a),center=v(x,top,z)
      const b=v(x*.87,top-len,z*.87)
      s.rod(b,center,w*.78,rgb(pick(faces),1.09-j*.15),w*1.24,6)
      s.rod(v(x*.6,b.y-rand(.2,1.1),z*.6),b,.05,pick(faces),w*.87,5)
      if(j)continue
      if((k===2&&Math.abs(x)<1.26&&z>0)||(k!==2&&Math.abs(x)<.84&&z>0))continue
      const out=v(x+dx*w*.8,top,z+dz*w*.8)
      s.gem(center,w*1.34,rand(.12,.26),w*1.34,pick(turf),[0,rand(),0])
      for(let u=0;u<3;u++){
        const start=out.clone().add(v(.33*dz*(u-1),-.05,.33*dx*(1-u)))
        const low=b.clone().add(v(dx*w*.62+dz*(u-1)*.29,rand(-.83,.37),dz*w*.62-dx*(u-1)*.29))
        s.rod(low,start,.038,pick(faces),rand(.12,.27),5)
      }
      for(let q=0;q<4;q++){
        let point=out.clone().add(v(rand(-.28,.28),rand(-.08,.09),rand(-.28,.28))),bush=rand(.12,.31)
        s.gem(point,bush,bush*rand(.55,1.15),bush,pick(turf),[0,rand(),0],0,.23)
        if(rand()>.46){
          const length=rand(.36,1.88)
          for(let m=1;m<=11;m++){
            let u=m/11,d=.12*(1-u*.8)
            const b=point.clone().add(v(dx*.19+.045*sin(m),-u*length,dz*.19+.06*cos(m)))
            s.gem(b,d,d*1.68,d,rgb(pick(turf),rand(.48,1.02)),[.1,0,.3*sin(m)])
          }
        }
      }
      if(i%3===0){
        const bottom=v(x*.72,-len-1.8,z*.7)
        s.tube([out,v(x*1.06,top-len*.58,z*1.11),v(x*.79,-len,z*.9),bottom],t=>.076*(1-t*.92),0x925f3c,5,9)
      }
    }
  }
  for(let j=0;j<21;j++){
    let a=rand(0,tau),r=rand(3.2,5.82),size=rand(.026,.145)
    s.gem(v(sin(a)*r,rand(-3.5,-1.05),cos(a)*r),size,size*rand(1,2),size,pick(faces),[rand(),rand(),0])
  }
  for(let j=0;j<320;j++){
    const a=rand(.23,tau-.23),r=rand(3.74,4.24),x=sin(a)*r,z=cos(a)*r
    if(k===2&&Math.abs(x)<1.3&&z>0)continue
    let point=v(x,.11,z)
    for(let l=0;l<5;l++){
      const size=rand(.16,.48),dir=a+(l-2)*.65
      leaf(s,point,point.clone().add(v(size*cos(dir),rand(.16,.49),size*sin(dir))),rand(.04,.096),dir+PI/2,pick(turf))
    }
    if(j%4===0){
      const base=v(x,.48,z)
      s.rod(point,base,.009,0x549940,.01,3)
      for(let d=0;d<4;d++)s.gem(base.clone().add(v(.062*cos(d*1.57),rand(-.016,.03),.062*sin(d*1.57))),.046,.046,.046,pick([0xffe65a,0xfff8d6,0xffffff]))
    }
  }
  for(let i=0;i<1300;i++){
    const a=rand(0,tau),r=rand(1.86,4.14),x=r*sin(a),z=r*cos(a)
    if(Math.abs(x)<(k===2?1.86:1.06)&&z>0)continue
    let h=rand(.09,.37),base=v(x,.11,z)
    const c=pick(turf)
    for(let j=0;j<3;j++){
      const dir=rand(0,tau),b=base.clone().add(v(.056*cos(dir),0,.056*sin(dir)))
      s.tri(base,b,b.clone().add(v(.36*h,h,rand(-h,h)*.46)),rgb(c,.53),c,rgb(c,1.6))
    }
    if(i%5===0){
      const tip=v(x,.16+h,z)
      s.rod(base,tip,.012,0x58722b,.008,3)
      s.gem(tip,.058,.055,.058,pick([0xfafcee,0xffa20c,0xff4526,0xffffff,0xffef9e]),[0,rand(),rand()])
    }
  }
}
function arch(s,x,y,z,w,h,depth=.5){
  const r=w*.5,d=.24
  for(const k of [-1,1]){
    s.box(v(x+k*(r+d/2),y+h/2,z),d,h,depth,pick(stone))
    s.box(v(x+k*(r+d/2),y+h,z),d+.14,.16,depth+.14,ivory)
    s.box(v(x+k*(r+d/2),y+.16,z),d+.13,.32,depth+.11,stone[1])
  }
  const point=(a,r,k)=>v(x+cos(a)*r,y+h+sin(a)*r,z+depth*k*.5)
  for(let j=0;j<11;j++){
    const a=j*PI/11,b=(j+1)*PI/11
    const part=(i,k)=>point(i,r+.26+(j===5?.08:0),k)
    for(const k of [-1,1])s.quad(point(a,r,k),point(b,r,k),part(b,k),part(a,k),pick(stone))
    s.quad(part(a,1),part(a,-1),part(b,-1),part(b,1),ivory)
    s.quad(point(a,r,1),point(a,r,-1),point(b,r,-1),point(b,r,1),stone[1])
  }
}
function stairs(s){
  for(let j=0;j<10;j++){
    const z=4.5-.277*j,y=.021+j*.089
    s.box(v(0,y-.196,z),1.53,.38,.292,pick(stone))
    if(j%2===0)for(let k of [-1,1])s.box(v(.88*k,y-.02,z-.13),.22,.46,.55,pick(stone))
  }
  for(let k of [-1,1])for(let i=0;i<2;i++){
    const x=k*(i?.98:1.03),z=i?2.06:4.2,y=i?.72:.095
    plinth(s,x,y,z,.235,.66)
    s.pillar(v(x,y+.76,z),.14,.22,.14,bronze,8)
    s.ball(v(x,y+.94,z),.144,gold)
    s.pillar(v(x,y+1.12,z),0,.08,.28,gold,6)
  }
}
function ruins(s,k){
  if(k===0||k===5)stairs(s)
  if(k!==3&&k!==2&&k!==1){
    plinth(s,0,.04,0,2.11,.65)
    plinth(s,0,.69,0,1.83,.23)
    s.hoop(v(0,.935,0),1.58,.033,gold,angleY)
    if(k===5)arch(s,-2.15,0,-1.75,1.36,2.04)
    if(k===4)arch(s,2.34,0,-1.65,1.32,1.04)
  }
  if(k===0||k===5){
    // Warm brass inlaid risers and a stone landing at the end of the path.
    for(let i=0;i<10;i++){
      const z=4.65-i*.277,y=-.03+i*.089
      s.box(v(0,y,z),1.49,.021,.024,i%3?0xc89543:gold)
      for(let j=-2;j<=2;j++)s.box(v(j*.26,y-.018,z+.005),.044,.044,.017,bronze,[0,0,PI/4])
    }
    s.box(v(0,-.37,4.32),2.11,.21,.77,stone[1])
    s.box(v(0,-.51,4.32),1.89,.09,.66,bronze)
    for(let i=-2;i<=2;i++){
      const drop=.34*(3-Math.abs(i))
      s.pillar(v(.32*i,-.55-.5*drop,4.4),.18,.069,drop,stone[1],7)
      s.ball(v(.32*i,-.55-drop,4.4),.083,gold)
    }
  }
  seed(51904+53*k)
  for(let i=0;i<9;i++){
    let x=rand(2.48,3.5)*(i%2?1:-1),z=rand(-1.8,1.93)
    if((k===3&&z>0)||k===1||k===0&&z<.16)continue
    cypress(s,x,.08,z,rand(.82,2.63))
  }
  const positions=[
    [[-3.34,.61,2.57,0],[1.7,-2.45,2.8,1],[2.85,1.02,1.78,0]],
    [[-2.65,.7,1.48,1],[2.21,-1.7,1.65,0]],
    [[-2.9,.33,2.68,0],[2.7,-.57,2.69,2]],
    [[-3.11,-.32,1.95,0],[2.79,1.6,1.61,1]],
    [[-2.85,-.55,2.47,0],[2.91,-.94,2.4,2],[2.67,1.27,1.27,0]],
    [[-2.8,-.83,2.52,2],[3.31,-1.1,2.24,0]]
  ]
  for(const [x,z,h,c] of positions[k])tree(s,x,.09,z,h,c)
  for(let i=0;i<16;i++){
    const a=rand(.38,2.85),k=i%2===0?1:-1,r=rand(2.5,3.65)
    for(let j=0;j<3;j++)frond(s,v(r*sin(a)*k,.11,r*cos(a)),2.4*j,rand(.25,.59),rand(.33,.54),pick([0x83a127,0x6f942b,0xbac636]))
  }
}
function planetarium(s,g,m,animate){
  plinth(s,0,.86,0,.91,.52)
  s.pillar(v(0,1.38,0),.53,.82,.3,bronze,16)
  const base=v(0,3.32,0)
  const pivot=group(g,0,3.32,0);pivot.rotation.z=-.31
  for(let i=0;i<4;i++){
    const ring=new Sculpture(),r=2.03-i*.264
    ring.hoop(zero,r,.062,i===0?bronze:gold)
    if(i<3){
      ring.hoop(zero,r-.089,.018,i===0?gold:bronze)
      for(let j=0;j<64;j++){
        const a=j*tau/64,w=j%4===0?.075:.027
        ring.box(v((r-.12)*cos(a),(r-.12)*sin(a),0),w*1.78,.024,.065,gold,[0,0,a])
      }
      for(let j=0;j<4;j++){
        const a=j*PI/2,center=v(r*cos(a),r*sin(a),0)
        ring.ball(center,.138,bronze)
        ring.ball(center.clone().add(v(0,0,.075)),.09,j%2?azure:0xffe593)
      }
    }
    const o=ring.mesh(pivot,m.brass)
    animate.push(t=>o.rotation.set(i===1?1.26:i===2?-.42:.08,i===0?.14:i===1?.27:i===2?t*.23+.87:-t*.35+1.39,i===1?.21:0))
  }
  const sun=new Sculpture()
  sun.gem(zero,.65,.65,.65,0xffc339,null,2,.18)
  for(let j=0;j<16;j++){
    let a=j*PI/8,R=j%4===0?1.18:j%2===0?.92:.79
    sun.rod(v(.52*sin(a),.52*cos(a),0),v(R*sin(a),R*cos(a),0),.134,0xff9d04,.005,5)
  }
  const star=sun.mesh(g,m.glow);star.position.copy(base)
  animate.push(t=>star.rotation.z=t*.085+.17)
  for(const k of [-1,1]){
    s.pillar(v(k*2.14,1.17,0),.156,.26,2.14,ivory,9)
    plinth(s,k*2.14,2.2,0,.29,.27)
    s.pillar(v(k*2.14,2.78,0),.061,.22,.71,bronze,8)
    s.ball(v(k*2.14,3.21,0),.17,gold)
  }
}
function circuit(s,g,m,animate){
  const chip=group(g,0,3.04,0)
  const b=new Sculpture()
  b.box(zero,3.64,3.64,.39,0x152441)
  b.box(v(0,0,.21),3.35,3.35,.05,0x173f6c)
  for(let k=0;k<4;k++){
    const a=k*PI/2
    const at=(x,y,z)=>v(x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z)
    for(let j=0;j<11;j++){
      let x=(j-5)*.272,bend=.77+Math.abs(j-5)*.085
      b.box(at(x,1.98,0),.153,.34,.2,gold,[0,0,a])
      for(let dir of [-1,1]){
        const path=[[x*.36,.584],[x*.36,bend-.32],[x,bend+.13],[x,1.52]]
        const pts=path.map(p=>at(...p,.248*dir))
        for(let l=0;l<3;l++)b.rod(pts[l],pts[l+1],.018,j%2?0xf9b627:0xf7e090)
        b.ball(pts[3],.048,gold)
      }
    }
    for(let j=0;j<2;j++)b.box(at(0,1.69,.26*(1-2*j)),3.36,.046,.05,gold,[0,0,a])
  }
  for(const k of [-1,1]){
    b.box(v(0,0,k*.26),1.23,1.23,.1,bronze)
    b.box(v(0,0,k*.32),1.1,1.1,.056,gold)
    for(let j=-2;j<=2;j++)for(let l=-2;l<=2;l++)b.box(v(.2*j,.2*l,.36*k),.17,.17,.021,pick([0xf79b14,0xfdcc5a,0xffed8d]))
  }
  b.mesh(chip,m.brass)
  animate.push(t=>{chip.rotation.set(-.17,-.36+sin(t*.45)*.23,.31);chip.position.y=3.12+.11*cos(.88*t)})
  for(const k of [-1,1]){
    for(let i=1;i<=4;i++){
      const r=.8+i*.32
      const points=[v(k*.37,.98,.45),v(k*r,.98,.45+i*.13),v(k*(r+.5),.98,1.5),v(k*(r+.5),.5,2.76),v(k*(r+.5),.45,3.43)]
      for(let j=1;j<points.length;j++)s.rod(points[j-1],points[j],.042,gold)
      const pulse=new Sculpture();pulse.ball(zero,.084,0x79f7ff)
      const o=pulse.mesh(g,m.glow,false)
      animate.push(t=>{const q=(t*1.4+i*.74)%4,j=Math.floor(q);o.position.lerpVectors(points[j],points[j+1],q-j)})
    }
  }
}
function hydraulic(s,g,m,animate){
  const wheel=new Sculpture()
  for(let k of [-1,1]){
    wheel.hoop(v(0,0,.36*k),1.66,.116,bronzeDark)
    wheel.hoop(v(0,0,.36*k),1.53,.052,gold)
    wheel.hoop(v(0,0,.36*k),.52,.055,bronze)
    for(let j=0;j<12;j++){
      const a=tau*j/12
      wheel.box(v(.87*sin(a),.87*cos(a),.33*k),.112,1.42,.145,bronze,[0,0,-a])
      wheel.ball(v(1.65*sin(a),1.65*cos(a),.46*k),.065,gold)
    }
  }
  wheel.rod(v(0,0,-.95),v(0,0,.93),.217,gold,.217,12)
  for(let j=0;j<24;j++){
    let a=tau*j/24
    wheel.box(v(1.78*sin(a),1.78*cos(a),0),.094,.48,.95,bronze,[0,0,-a])
  }
  // At the bottom of the clockwise wheel the paddles throw a fine spray left.
  const spray=new T.BufferGeometry(),droplets=128
  const waterPos=new T.BufferAttribute(new Float32Array(droplets*3),3)
  spray.setAttribute('position',waterPos)
  const mist=new T.PointsMaterial({size:.047,transparent:true,opacity:.83,color:0xc3f9ff,depthWrite:false})
  const foam=new T.Points(spray,mist)
  foam.frustumCulled=false;g.add(foam)
  animate.push((t,tint)=>{
    mist.color.copy(tint)
    for(let j=0;j<droplets;j++){
      const a=(t*1.49+j*.618)%1
      const x=-.41-a*(.71+.38*sin(j*3.41))
      const y=.43+.092*cos(j)+a*(1-a)*(1.42+.72*cos(j*117.7))
      waterPos.setXYZ(j,x,y,.68+.52*sin(j*5.83)+.68*a*cos(j*2.177))
    }
    waterPos.needsUpdate=true
  })
  const rotor=wheel.mesh(g,m.base);rotor.position.set(-.16,2.46,.6)
  animate.push(t=>rotor.rotation.z=-t*.36)
  for(const k of [-1,1])s.rod(v(k*1.26-.16,.06,1.44),v(-.16,2.46,1.44),.147,bronzeDark,.104)
  for(let i=-1;i<=1;i++)arch(s,1.84*i,0,-1.76,1.58,2.28)
  s.box(v(0,3.63,-1.76),5.78,.34,1,stone[0])
  for(let k of [-1,1])s.box(v(0,3.92,-1.76+k*.46),5.9,.27,.15,ivory)
  const water=new Sculpture()
  water.box(v(0,3.95,-1.76),5.8,.11,.8,0x26bdd2)
  water.pillar(v(0,.26,1.44),2.54,2.4,.26,0x17b4cd,32)
  water.box(v(0,.32,3.7),2.24,.12,1.46,0x4bd7de)
  water.mesh(g,m.water,false)
  for(let i=0;i<32;i++){
    let x=rand(-2,2),z=rand(2,3.99)
    if(Math.abs(x)>1.2)s.gem(v(x,.24,z),.29,.28,.41,pick(stone),[0,rand(),0])
  }
}
function station(s,g,m,animate){
  const roof=0x336471,vermilion=0xda2610
  s.box(v(-.3,.85,.22),2.83,1.65,1.95,0xffad23)
  s.box(v(-.3,.44,.22),3.02,.83,2.12,stone[1])
  for(let k of [-1,1]){
    s.box(v(-.3,1.94,.22+k*.62),3.18,.14,1.52,roof,[.51*k,0,0])
    for(let j=-1;j<=1;j++){
      let x=-.3+.85*j
      s.box(v(x,1.22,.22+k*.99),.49,.67,.08,stone[3])
      s.box(v(x,1.22,.22+k*1.034),.37,.52,.052,glass)
      s.box(v(x,1.22,.22+k*1.065),.04,.52,.025,ivory)
    }
    let x=k*3.06
    plinth(s,x,0,-.29,.66,.6)
    const point=(u,w,t)=>v(x+u*(.42-.28*t),.5+t*3.98,-.29+w*(.4-.27*t))
    for(let u of [-1,1])for(let w of [-1,1]){
      s.rod(point(u,w,0),point(u,w,1),.081,bronzeDark,.065)
      for(let j=0;j<5;j++)s.rod(point(u,w,j/5),point(-u,w,(j+1)/5),.039,bronze)
    }
    s.box(v(x,4.48,-.29),.65,.17,1.9,bronze)
    s.box(v(x,4.62,-.29),.78,.11,1.96,gold)
  }
  for(let z of [.57,-1.16]){
    const sag=x=>4.48-.42*(1-pow2(x/3.06))
    s.tube([-3.06,-1.53,0,1.53,3.06].map(x=>v(x,sag(x),z)),.03,shade)
    const car=new Sculpture()
    car.box(v(0,-.32,0),.063,.72,.08,shade)
    car.box(v(0,-.74,0),.98,.16,.69,vermilion)
    car.box(v(0,-1.03,0),.85,.48,.6,glass)
    car.box(v(0,-1.34,0),.9,.27,.64,vermilion)
    car.box(v(0,-1.49,0),.94,.046,.68,gold)
    for(let j of [-1,0,1])car.box(v(j*.42,-1.03,0),.036,.49,.62,ivory)
    const o=car.mesh(g,m.base)
    animate.push(t=>{let x=2.63*sin(.57*t+.34)*(z<0?-1:1);o.position.set(x,sag(x),z);o.rotation.z=.048*sin(t*1.14)})
  }
}
const pow2=x=>x*x
// Rodero et al., CC BY 4.0. Use the actual indexed surface from this portfolio.
function garden(s,g,m,animate){
  const bytes=heartBytes??Uint8Array.from(atob(HEART_MESH),c=>c.charCodeAt(0))
  const [count,faces]=new Uint32Array(bytes.buffer,0,2)
  const points=new Int16Array(bytes.buffer,8,count*3),indices=new Uint16Array(bytes.buffer,8+6*count,3*faces)
  const frame=group(g,0,2.57,0),body=new T.BufferGeometry()
  body.setAttribute('position',new T.Float32BufferAttribute(Array.from(points,x=>x/32767),3))
  body.setIndex(new T.BufferAttribute(indices,1))
  body.rotateX(-PI/2);body.rotateY(-.436);body.computeVertexNormals()
  const organ=new T.Mesh(body,m.red);organ.scale.setScalar(1.89)
  organ.castShadow=true;organ.receiveShadow=true;frame.add(organ)
  const vessels=new Sculpture(),foliage=new Sculpture()
  const paths=[
    [[-.19,1.04,.13],[-.31,1.62,.08],[.18,2.09,0],[.7,1.89,-.09],[.83,1.19,-.5]],
    [[-.74,.77,0],[-1.08,1.37,0],[-1.24,1.77,.05]],
    [[-.06,.65,.81],[.46,1.23,.81],[1.08,1.4,.32],[1.35,1.63,.34]],
    [[.08,1.88,0],[-.03,2.24,0],[-.18,2.51,0]],
    [[.41,1.91,0],[.51,2.23,0],[.72,2.47,0]]
  ]
  for(let i=0;i<paths.length;i++){
    let curve=paths[i].map(p=>v(...p)),r=[.29,.24,.25,.13,.119][i]
    vessels.tube(curve,t=>r*(1-.18*t),0xbf2010,16,22)
    if(i!==0){
      const base=curve.at(-1),axis=base.clone().sub(curve.at(-2)).normalize()
      vessels.rod(base,base.clone().addScaledVector(axis,.019),r*.88,0x761407,r*.88,16)
      vessels.rod(base.clone().addScaledVector(axis,.02),base.clone().addScaledVector(axis,.076),r*.96,0xf56838,r*.96,16)
      for(let j=0;j<6;j++)frond(foliage,base,rand(0,tau),rand(.39,.96),rand(.51,1.29),pick([0x67ad32,0x91c62a,0xc4cb27]))
    }
  }
  // Trace branching golden vines over the actual ventricle surface.
  const ray=new T.Raycaster()
  organ.updateMatrix()
  organ.matrixWorld.copy(organ.matrix)
  for(let j=0;j<8;j++){
    const route=[]
    for(let k=0;k<23;k++){
      const t=k/22,y=1.02-2.25*t
      let x=.26*sin(6*t)-.21+t*.72+(j%4-1.5)*(.15+sin(t*3.14)*.59)
      ray.set(v(x,y,j<4?3:-3),v(0,0,j<4?-1:1))
      const hit=ray.intersectObject(organ,false)[0]
      if(hit)route.push(hit.point)
    }
    if(route.length>4)vessels.tube(route,t=>.041-.027*t,0xffad54,6,32)
  }
  for(let j=0;j<5;j++){
    let source=v(-1.1+j*.55,1.38,.29)
    const dir=j%2===0?-1:1
    for(let i=0;i<6;i++){
      let a=2.4*i,r=rand(.64,1.16)
      leaf(foliage,source,source.clone().add(v(.71*cos(a)+.34*dir,r,.44*sin(a))),.18,a+PI/2,pick([0x659028,0x459c31,0x96c014,0x638824]))
    }
  }
  for(let j=0;j<4;j++){
    const sign=j%2===0?-1:1
    const points=[]
    for(let i=0;i<16;i++){
      const u=i/15,y=1.36-2.22*u,x=sign*(.82+.36*sin(u*4)+.13*sin(u*10+j))+(j>1?.18:0)
      ray.set(v(x,y,3),v(0,0,-1))
      const p=ray.intersectObject(organ,false)[0]?.point
      if(p){
        p.z+=.055;points.push(p)
        const d=rand(.16,.31)
        leaf(foliage,p,p.clone().add(v(d*(i%2?.76:-.76),-d,.09)),.112,.26,pick([0x81bc1e,0x3c8f35,0x9bb92b]))
      }
    }
    if(points.length>=3)foliage.tube(points,t=>.043-t*.026,0x697f21,5,29)
  }
  vessels.mesh(frame,m.brass);foliage.mesh(frame,m.base)
  animate.push(t=>{let pulse=pow2(Math.max(0,sin(t*6.25)))*.032;frame.scale.set(1+pulse,1+.57*pulse,1+pulse)})
  for(let j=0;j<16;j++)frond(s,v(rand(-1,1),.87,rand(.68,1.15)),rand(0,tau),rand(.47,1.13),rand(.55,.96),pick([0x6faa27,0xaac429]))
}

// Cascades are tapered strips with falling highlights and a mist fade at the bottom.
function falls(g,x,y,z,width,length,velocity,anim){
  const geo=new T.PlaneGeometry(width,length,22,32)
  const pos=geo.attributes.position,uv=geo.attributes.uv
  for(let i=0;i<pos.count;i++){
    const t=1-uv.getY(i),a=uv.getX(i)
    pos.setXYZ(i,x+pos.getX(i)*(1-.23*t),y-length*t,z+velocity*Math.sqrt(t)+.05*sin(41*a)+.16*cos(3*(a-.5)))
  }
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{time:{value:0},tint:{value:new T.Color()}},
    vertexShader:'varying vec2 coord; void main(){coord=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 coord;uniform float time;uniform vec3 tint;
    void main(){
      float u=coord.x,v=coord.y;
      float wave=sin(u*36.+v*2.+time)+sin(u*137.-v*2.-time);
      float stripe=smoothstep(.7,1.7,wave+cos(30.*sqrt(1.-v)+u*21.-time*6.));
      float edge=pow(abs(2.*u-1.),6.);
      vec3 c=mix(vec3(.08,.63,.84),vec3(1.),.27+stripe*.53+edge*.39+.14*wave);
      gl_FragColor=vec4(c*tint,(.88+.1*wave)*smoothstep(.08,.69+.13*wave,v));
      #include <colorspace_fragment>
    }`
  })
  g.add(new T.Mesh(geo,mat))
  anim.push((t,tint)=>{mat.uniforms.time.value=t;mat.uniforms.tint.value.copy(tint)})
}
function pennant(s,g,x,y,z,m,anim){
  s.rod(v(x,y,z),v(x,y+1.86,z),.035,bronzeDark,.023)
  s.ball(v(x,y+1.9,z),.065,gold)
  const geom=new T.PlaneGeometry(1,.34,14,3),pos=geom.attributes.position,uv=geom.attributes.uv
  const flag=new T.Mesh(geom,m.silk)
  flag.position.set(x,y+1.7,z);g.add(flag)
  anim.push(t=>{
    for(let i=0;i<pos.count;i++){
      const a=uv.getX(i),b=uv.getY(i)
      pos.setXYZ(i,a*(1.25-.21*(1-Math.abs(b-.5)*2)*a**6),.34*(b-.5)+.1*sin(a*6-t*3+x)*a,.19*sin(9*a-3*t+z)*a)
    }
    pos.needsUpdate=true;geom.computeVertexNormals()
  })
}
function windmill(s,g,m,anim){
  s.pillar(v(0,2.21,0),.61,1.13,3.01,ivory,14)
  s.pillar(v(0,4.32,0),.08,1.14,1.46,0x338775,12)
  s.pillar(v(0,3.57,0),.92,.92,.15,bronzeDark,14)
  s.pillar(v(0,3.27,0),.91,.91,.12,bronze,14)
  s.pillar(v(0,2.05,0),1.12,1.12,.13,bronzeDark,14)
  s.box(v(0,1.42,1),.68,1,.19,glass)
  for(let j=0;j<12;j++){
    let a=j*tau/12
    s.box(v(sin(a)*.87,2.63,cos(a)*.87),.21,.36,.16,glass,[0,a,0])
  }
  const vanes=new Sculpture()
  for(let i=0;i<4;i++){
    const a=i*PI/2
    const pt=(x,y,z=0)=>v(x*cos(a)+y*sin(a),y*cos(a)-x*sin(a),z)
    vanes.rod(zero,pt(0,2.23),.065,bronzeDark,.039,5)
    vanes.quad(pt(.03,.5),pt(.32,.51,.13),pt(.61,2.13,.24),pt(.03,2.16),0xffefd0)
    for(let j=0;j<8;j++)vanes.rod(pt(0,.5+.236*j),pt(.32+j*.043,.5+.236*j,.13+j*.015),.024,bronze)
  }
  vanes.ball(zero,.18,gold)
  const fan=vanes.mesh(g,m.base);fan.position.set(0,3.12,1.08)
  anim.push(t=>fan.rotation.z=t*.58)
}
export function build(parent,k,materials){
  seed(4894+k*2026)
  const s=new Sculpture(),g=group(parent),anim=[]
  // Give the windows and guides a local tint. Keep geometry and shadows shared.
  const lamp=materials.lamp.clone()
  lamp.emissive.set([0xffad39,0x2bb7ff,0xffb946,0xff7225,0xff5932,0xffcd65,0xff8b32][k])
  materials={...materials,lamp}
  anim.push((t,_,light=0)=>{
    const fluctuation=k===4?Math.max(0,sin(6.25*t))**4:k===1?.5+.5*sin(3*t):.5+.28*sin(t*1.73+k)+.22*cos(t*3.28)
    lamp.emissiveIntensity=level([.12,.82,1.55],light)*(.83+.37*fluctuation)
  })
  cliff(s,k)
  if(k===6){
    plinth(s,0,.08,0,2.13,.79);stairs(s);refugio(s,g,materials,anim)
    pennant(s,g,-3.42,.15,2.12,materials,anim)
    falls(g,-1.89,.21,3.87,.47,6.7,.63,anim)
    motes(g,k,anim);s.mesh(g,materials.base)
    return {g,update(t,tint,light){for(const f of anim)f(t,tint,light)}}
  }
  ruins(s,k)
  ;[planetarium,circuit,hydraulic,station,garden,windmill][k](s,g,materials,anim)
  if(k===0||k===3||k===5)pennant(s,g,-3.38,.15,1.7,materials,anim)
  if(k===0||k===2)pennant(s,g,3.37,.09,.54,materials,anim)
  buildings(s,g,k,materials,anim)
  heights(g,k,materials,anim,falls)
  motes(g,k,anim)
  if(k===0){
    falls(g,1.78,.23,4.13,.6,6.85,.52,anim)
    falls(g,2.34,.25,3.88,.29,5.34,.41,anim)
  }
  if(k===2){
    falls(g,0,.38,4.42,2.28,8.32,.81,anim)
    for(let x of [-1.96,1.92])falls(g,x,4.04,-1.14,.89,6.3,1.43,anim)
  }
  s.mesh(g,materials.base)
  return {g,update(t,tint,light){for(const f of anim)f(t,tint,light)}}
}
