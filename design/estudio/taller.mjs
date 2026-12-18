import * as T from 'three'
export const {sin,cos,PI,sqrt,pow}=Math, tau=2*PI
let state=42
export const seed=s=>state=s
export const rand=(a=0,b=1)=>a+(b-a)*((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
export const pick=a=>a[Math.floor(rand(0,a.length))]
export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const rgb=(color,gain=1)=>new T.Color(color).multiplyScalar(gain)
export const stone=[0xf3d9a6,0xd4b887,0xffe7b3,0xffefce,0xe5c797], gold=0xffb637, bronze=0xae5d25, shade=0x334253
const solids=new Map()
function shape(k,f){
  if(!solids.has(k)){
    let g=f()
    if(g.index)g=g.toNonIndexed()
    solids.set(k,g)
  }
  return solids.get(k)
}
const up=v(0,1,0),p=v(),n=v(),rot=new T.Quaternion(),basis=new T.Matrix4(),normal=new T.Matrix3()
function tint(c){return c?.isColor?c:rgb(c)}
// Bake primitives in each rigid body to a single draw call, with real lighting and shadows.
export class Sculpture{
  constructor(){this.xyz=[];this.normals=[];this.colors=[]}
  vertex(a,b,c){this.xyz.push(a.x,a.y,a.z);this.normals.push(b.x,b.y,b.z);this.colors.push(c.r,c.g,c.b)}
  tri(a,b,c,color,colB=color,colC=color){
    const face=n.subVectors(b,a).cross(p.subVectors(c,a)).normalize()
    this.vertex(a,face,tint(color));this.vertex(b,face,tint(colB));this.vertex(c,face,tint(colC))
  }
  quad(a,b,c,d,color){this.tri(a,b,c,color);this.tri(a,c,d,color)}
  put(g,at,size,color,r=null,variation=0){
    const q=r?.isQuaternion?r:rot.setFromEuler(new T.Euler(...(r||[0,0,0])))
    basis.compose(at,q,size);normal.getNormalMatrix(basis)
    const a=g.attributes.position,b=g.attributes.normal,base=tint(color)
    let c=base
    for(let i=0;i<a.count;i++){
      if(variation&&i%3===0)c=base.clone().multiplyScalar(rand(1-variation,1+variation))
      this.vertex(p.fromBufferAttribute(a,i).applyMatrix4(basis),n.fromBufferAttribute(b,i).applyMatrix3(normal).normalize(),c)
    }
  }
  box(at,x,y,z,c,r){this.put(shape('box',()=>new T.BoxGeometry()),at,v(x,y,z),c,r)}
  gem(at,x,y,z,c,r,detail=0,fleck=.09){this.put(shape('gem'+detail,()=>new T.IcosahedronGeometry(1,detail)),at,v(x,y,z),c,r,fleck)}
  ball(at,r,c){this.gem(at,r,r,r,c,null,1,.04)}
  pillar(at,top,base,h,c,sides=10,r){
    const ratio=Math.round(100*top/base)/100
    this.put(shape('p'+ratio+'/'+sides,()=>new T.CylinderGeometry(ratio,1,1,sides)),at,v(base,h,base),c,r,.045)
  }
  rod(a,b,r,c,t=r,sides=7){
    const d=b.clone().sub(a),len=d.length()
    if(len<1e-5)return
    this.pillar(a.clone().lerp(b,.5),t,r,len,c,sides,rot.setFromUnitVectors(up,d.normalize()))
  }
  tube(pts,r,c,sides=7,segments=16){
    const path=new T.CatmullRomCurve3(pts)
    const frames=path.computeFrenetFrames(segments,false)
    let prev
    for(let i=0;i<=segments;i++){
      const at=path.getPointAt(i/segments),ring=[]
      const thick=typeof r==='function'?r(i/segments):r
      for(let j=0;j<sides;j++){
        const a=tau*j/sides
        ring.push(at.clone().addScaledVector(frames.normals[i],cos(a)*thick).addScaledVector(frames.binormals[i],sin(a)*thick))
      }
      if(i)for(let j=0;j<sides;j++){
        let k=(j+1)%sides
        this.quad(prev[j],prev[k],ring[k],ring[j],c)
      }
      prev=ring
    }
  }
  hoop(at,r,t,c,rotation,segments=72){
    this.put(shape('o'+t/r+'x'+segments,()=>new T.TorusGeometry(1,t/r,6,segments)),at,v(r,r,r),c,rotation)
  }
  mesh(parent,mat,cast=true){
    const geo=new T.BufferGeometry()
    for(let [k,attr] of [['position',this.xyz],['normal',this.normals],['color',this.colors]])geo.setAttribute(k,new T.Float32BufferAttribute(attr,3))
    const mesh=new T.Mesh(geo,mat)
    mesh.castShadow=cast;mesh.receiveShadow=true;parent.add(mesh)
    return mesh
  }
}
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}
export function leaf(s,base,tip,width,angle,color){
  const d=tip.clone().sub(base),side=v(cos(angle),0,sin(angle)).multiplyScalar(width)
  const mid=base.clone().lerp(tip,.44),a=mid.clone().add(side),b=mid.clone().sub(side)
  mid.y+=width*.48
  for(const [l,h] of [[a,b],[b,a]]){
    const c=rgb(color,l===a?1:.78)
    s.tri(base,l,mid,rgb(c,.45),c,c)
    s.tri(mid,l,tip,c,c,rgb(c,1.3))
  }
}
export function frond(s,p,angle,height,reach,col){
  const u=v(sin(angle),0,cos(angle))
  const point=t=>p.clone().addScaledVector(u,t*reach).add(v(0,height*(sin(t*2.1)+.15*t),0))
  s.tube([p,point(.36),point(.72),point(1)],t=>.024*(1-.7*t),0x88a626,5,7)
  for(let j=1;j<=9;j++){
    let t=j/10,len=(.07+sin(PI*t)*.27)*height
    for(let k of [-1,1]){
      const end=point(t+.22).addScaledVector(v(u.z,.18,-u.x),k*len)
      leaf(s,point(t),end,len*.27,PI/2-angle,rgb(col,.55+t*.85))
    }
  }
}
export function tree(s,x,y,z,h,warm=0){
  const start=v(x,y,z),elbow=v(x-.08*h,y+h*.31,z),crown=v(x+.06*h,y+h*.65,z)
  const wood=0x653922
  const palette=[[0xff8815,0xffb20d,0xffce22,0xffdf32,0xf49616],[0xc24519,0xf3630c,0xff900d,0xe24616],[0x5f9327,0xa0bf2a,0xbabd20,0x679125]][warm]
  s.tube([start,elbow,crown],t=>h*(.064-.044*t),wood,8,6)
  for(let j=0;j<7;j++){
    const a=2.4*j,rad=j===6?.05:rand(.16,.37)
    const root=elbow.clone().lerp(crown,j*.13)
    const branch=v(x+sin(a)*h*rad,y+h*(.52+.059*j),z+cos(a)*h*rad)
    const bend=root.clone().lerp(branch,.45);bend.y-=.048*h
    s.tube([root,bend,branch],t=>h*(.032-.022*t),wood,5,3)
    for(let k=0;k<4;k++){
      const r=h*rand(.09,.174),at=branch.clone().add(v(rand(-r,r),rand(-r*.3,r*.75),rand(-r,r)))
      s.gem(at,r*1.32,r*.78,r*1.27,rgb(pick(palette),.68+.06*j),[rand(),rand(),0],0,.22)
      for(let i=0;i<82;i++){
        const dir=v(rand(-1,1),rand(-.6,1),rand(-1,1)).normalize()
        const l=at.clone().addScaledVector(dir,r*1.21)
        l.y-=dir.y*r*.42
        const side=v(rand(-.2,.2),rand(.068,.24),rand(-.19,.19)).multiplyScalar(r)
        s.tri(l.clone().add(side),l.clone().sub(side),l.clone().addScaledVector(dir,r*rand(.13,.36)),pick(palette))
      }
    }
  }
}
export function cypress(s,x,y,z,h){
  s.pillar(v(x,y+h*.28,z),.023,.05,h*.63,0x42251a,6)
  for(let j=0;j<4;j++){
    const w=h*(.12-.018*j)
    s.gem(v(x+rand(-w*.15,w*.15),y+h*(.35+.145*j),z),w,h*.26,w,rgb(0x2d693d,.55+.19*j),[.04,rand(),.02],0,.25)
  }
}
