import * as T from 'three'
export const {sin,cos,PI,sqrt,pow}=Math, tau=2*PI
let state=42
export const seed=s=>state=s
export const rand=(a=0,b=1)=>a+(b-a)*((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
export const pick=a=>a[Math.floor(rand(0,a.length))]
// The layout of an island is one long run of these numbers. Something new takes its own run, or gives back
// as many as what it replaces, and everything after it stays where it stood.
export const skip=n=>{while(n-->0)rand()}
export const apart=(n,f)=>{const keep=state;state=Math.imul(n|0,2654435761)>>>0;skip(3);const r=f();state=keep;return r}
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
  constructor(){this.xyz=[];this.normals=[];this.colors=[];this.plants=null}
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
  // rounded earth or leaves: `top` and `low` are the colours of its two sides
  mound(at,x,y,z,top,low,detail=2,bump=.08){
    const a=shape('soft'+detail,()=>new T.IcosahedronGeometry(1,detail)).attributes.position,ph=at.x*12.9+at.z*78.2,c=new T.Color()
    for(let i=0;i<a.count;i++){
      p.fromBufferAttribute(a,i);const k=1+bump*(sin(p.x*3.1+ph)+sin(p.y*4.3+ph*2)+sin(p.z*3.7-ph))*.6,t=Math.max(0,Math.min(1,(p.y+.38)/.95))
      n.set(p.x/x,p.y/y,p.z/z).normalize();c.copy(low).lerp(top,t*t*(3-2*t));this.vertex(p.set(at.x+p.x*x*k,at.y+p.y*y*k,at.z+p.z*z*k),n,c)
    }
  }
  // a branch, a root or a trunk: smooth, with the furrows of its bark
  limb(pts,r,low,high,sides=8,segments=10,ridge=0){
    const path=new T.CatmullRomCurve3(pts),F=path.computeFrenetFrames(segments,false),ph=pts[0].x*7+pts[0].z*13,rings=[]
    for(let i=0;i<=segments;i++){
      const t=i/segments,at=path.getPointAt(t),q=r(t),ring=[];rings.push(ring)
      for(let j=0;j<sides;j++){
        const a=j/sides*tau,f=ridge*(sin(a*3+ph+t*4)*.6+sin(a*5-ph*2+t*9)*.5),d=F.normals[i].clone().multiplyScalar(cos(a)).addScaledVector(F.binormals[i],sin(a))
        ring.push([at.clone().addScaledVector(d,q*(1+f)),d,low.clone().lerp(high,t).multiplyScalar(1+f*1.6)])
      }
    }
    for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){const k=(j+1)%sides,A=rings[i][j],B=rings[i][k],C=rings[i+1][k],D=rings[i+1][j];for(const q of [A,B,C,A,C,D])this.vertex(...q)}
  }
  mesh(parent,mat,cast=true){
    const geo=new T.BufferGeometry()
    for(let [k,attr] of [['position',this.xyz],['normal',this.normals],['color',this.colors]])geo.setAttribute(k,new T.Float32BufferAttribute(attr,3))
    const mesh=new T.Mesh(geo,mat)
    mesh.castShadow=cast;mesh.receiveShadow=true;parent.add(mesh)
    if(this.plants)mat.userData.plant?.(this.plants,parent,cast)
    return mesh
  }
}
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}
