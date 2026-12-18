import {resident} from './espacio.mjs'
import * as T from 'three'
import {Sculpture,group,v,tau,PI,sin,cos,rand,seed} from './taller.mjs'
// Each wing follows a delayed wave, from the shoulder out to the tip.
// Lift and banking are tied to the path of each gliding ray.
function ray(parent,mat,scale){
  const body=group(parent),s=new Sculpture(),blue=0x106984,cream=0xffdf99,ink=0x123451
  s.gem(v(),.34,.187,.71,blue,null,1)
  s.gem(v(0,-.072,-.06),.335,.147,.613,cream,null,1)
  const wings=[]
  for(const sign of [-1,1]){
    s.ball(v(.19*sign,.093,-.38),.064,ink)
    s.ball(v(.206*sign,.124,-.41),.03,cream)
    s.tube([v(.14*sign,0,-.44),v(.22*sign,.05,-.67),v(.19*sign,.096,-.8)],u=>.074*(1-u*.8),blue,6,8)
    let prev=body,chain=[]
    for(let j=0;j<8;j++){
      const f=new Sculpture(),x=j/8,r=(j+1)/8
      const start=u=>-.48+.67*u*u, end=u=>.53-.29*u
      const a=v(0,0,start(x)),b=v(.132*sign,0,start(r)),c=v(.132*sign,0,end(r)),d=v(0,0,end(x))
      const line=(u,w)=>u.clone().lerp(w,.19)
      f.quad(a,b,line(b,c),line(a,d),0xf9b449)
      f.quad(line(a,d),line(b,c),c,d,j%4===0?0x2391ac:blue)
      f.ball(v(.07*sign,.01,(end(x)+start(x))*.5),.023,cream)
      const joint=group(prev,sign*(j===0?.16:.132),0,0)
      f.mesh(joint,mat,false);prev=joint;chain.push(joint)
    }
    wings.push(chain)
  }
  s.mesh(body,mat,false)
  body.scale.setScalar(scale)
  const tail=[]
  let prev=body
  for(let i=0;i<12;i++){
    const joint=group(prev,0,0,i===0?.42:.147)
    const bit=new Sculpture()
    bit.rod(v(),v(0,0,.158),.043-i*.0026,i===11?0xffbe32:blue,.04-i*.0026,5)
    bit.mesh(joint,mat,false)
    tail.push(joint);prev=joint
  }
  resident(body,'manta',[[0,1.25],[1.43,.59],[2.01,.53]])
  return {body,beat(t){
    for(let j=0;j<8;j++){
      const a=sin(t*2.6-j*.42)*(j===0?.36:.128)
      wings[0][j].rotation.z=-a;wings[1][j].rotation.z=a
    }
    tail.forEach((joint,j)=>joint.rotation.y=.066*sin(4*t-j*.35))
  }}
}
export function travelers(scene,mat){
  const pod=[ray(scene,mat,1.05),ray(scene,mat,.53),ray(scene,mat,.45)]
  const stream=new T.Group();scene.add(stream)
  const thread=new T.LineBasicMaterial({color:0xfffff0,transparent:true,opacity:.65})
  const tracks=[]
  seed(383)
  for(let i=0;i<14;i++){
    const n=34,geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3))
    const line=new T.Line(geo,thread)
    line.frustumCulled=false;stream.add(line)
    tracks.push([geo.attributes.position,rand(0,tau),rand(5,9),rand(-3.3,1.1),rand(.15,.57)])
  }
  return (t,presence)=>{
    thread.opacity=.65*presence
    for(const [points,start,r,y,length] of tracks){
      for(let j=0;j<points.count;j++){
        const a=t*.34+start+length*j/points.count
        points.setXYZ(j,r*1.31*cos(a),y+.49*sin(2*a+y)-.25*sin(a),r*sin(a))
      }
      points.needsUpdate=true
    }
    for(let j=0;j<pod.length;j++){
      const {body,beat}=pod[j]
      body.visible=presence>.012
      body.scale.setScalar([1.05,.53,.45][j]*presence)
      const u=t*.31-j*1.24+3.23
      // A loop beside the observatory, clear of the rear bell tower and the east falls.
      const point=a=>v(-8.68+2.37*cos(a),-2.3+.35*sin(2*a)+.36*j,.38+3.33*sin(a)-.31*j)
      body.position.copy(point(u))
      body.lookAt(point(u-.05));body.rotateZ(-.28+.22*sin(u*2))
      beat(t+j)
    }
  }
}
// On the map, trail a moving gust from the current island to the focused project.
export function guide(scene){
  const lines=[]
  for(let i=0;i<4;i++){
    const points=new T.BufferAttribute(new Float32Array(72*3),3)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',points)
    const line=new T.Line(geometry,new T.LineBasicMaterial({transparent:true,opacity:i===0?.98:.65,color:i===0?0xffad1f:0xffffec}))
    line.frustumCulled=false
    line.visible=false;scene.add(line)
    lines.push({line,points})
  }
  const train=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffa10d}),16)
  const shape=new T.Object3D()
  train.frustumCulled=false;scene.add(train)
  const normal=v(),marker=v()
  return (from,to,t,curve=2.1)=>{
    const visible=!!(from&&to&&from!==to)
    train.visible=visible
    if(visible)normal.subVectors(to,from).cross(v(0,1,0)).normalize()
    const point=(a,bend)=>{
        marker.lerpVectors(from,to,a)
        marker.y+=1.5+4.1*sin(a*PI)
        marker.addScaledVector(normal,sin(PI*a)*(bend+curve))
        return marker
      }

    for(let j=0;j<4;j++){
      const {line,points}=lines[j]
      line.visible=visible
      if(!visible)continue
      for(let k=0;k<72;k++){
        const a=j===0?k/71:Math.min(1,((t*.45+j*.32)%1)*1.3-.3+k*.3/71)
        const p=point(Math.max(0,a),.3*j)
        points.setXYZ(k,p.x,p.y,p.z)
      }
      points.needsUpdate=true
    }
    if(!visible)return
    for(let j=0;j<train.count;j++){
      const a=(j/train.count+t*.36)%1
      shape.position.copy(point(a,0));shape.scale.setScalar(.16*sin(PI*a))
      shape.updateMatrix();train.setMatrixAt(j,shape.matrix)
    }
    train.instanceMatrix.needsUpdate=true
  }
}
