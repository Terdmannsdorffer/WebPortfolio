import * as T from 'three'

// Local flight lanes control the paths. This extra screen-space pass prevents a
// distant animal from appearing to fly through a foreground tower when orbiting.
export function resident(body,species,parts){
  let root=body
  while(root.parent)root=root.parent
  const materials=new Map()
  body.traverse(o=>{
    if(!o.isMesh)return
    const old=o.material
    if(!materials.has(old)){
      const copy=old.clone()
      copy.transparent=true
      materials.set(old,copy)
    }
    o.material=materials.get(old)
  })
  body.userData.flight=true
  const list=root.userData.residents??=[]
  const home={manta:0,koi:2,swallow:3,butterfly:4}[species]
  list.push({body,species,parts,home,materials:[...materials.values()]})
}

const boxes=new WeakMap()
// Reduce each mesh to occupied cells once. The cells stay local, so even the
// vanes, cable cars and bell are reprojected at their actual angles each frame.
function envelope(geometry){
  if(boxes.has(geometry))return boxes.get(geometry)
  const pos=geometry.attributes.position
  const cells=new Map()
  if(pos)for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const key=pos.count<360?0:Math.floor(x/1.65)+128*Math.floor(y/1.65)+16384*Math.floor(z/2.2)
    let b=cells.get(key)
    if(!b)cells.set(key,b=[x,y,z,x,y,z])
    else{
      b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.min(b[2],z)
      b[3]=Math.max(b[3],x);b[4]=Math.max(b[4],y);b[5]=Math.max(b[5],z)
    }
  }
  const result=[]
  for(const [x,y,z,a,b,c] of cells.values()){
    const pad=.075
    result.push([(x+a)*.5,(y+b)*.5,(z+c)*.5,(a-x)*.5+pad,(b-y)*.5+pad,(c-z)*.5+pad])
  }
  boxes.set(geometry,result)
  return result
}

const vp=new T.Matrix4(), matrix=new T.Matrix4()
const barriers=[]
let count=0
function block(left,top,right,bottom){
  const box=barriers[count]??=[0,0,0,0]
  box[0]=left;box[1]=top;box[2]=right;box[3]=bottom
  count++
}
// The two extreme projective quotients of a box on each axis. Keeping both
// denominators also handles off-centre views on phones and in the case panels.
function project(m,cell,w,h){
  const x=cell[0],y=cell[1],z=cell[2],a=cell[3],b=cell[4],c=cell[5]
  const d=m[3]*x+m[7]*y+m[11]*z+m[15],dd=Math.abs(m[3])*a+Math.abs(m[7])*b+Math.abs(m[11])*c
  if(d+dd<.25)return
  const px=m[0]*x+m[4]*y+m[8]*z+m[12],dx=Math.abs(m[0])*a+Math.abs(m[4])*b+Math.abs(m[8])*c
  const py=m[1]*x+m[5]*y+m[9]*z+m[13],dy=Math.abs(m[1])*a+Math.abs(m[5])*b+Math.abs(m[9])*c
  if(Math.abs(px)>d+dd+dx+.1||Math.abs(py)>d+dd+dy+.1)return
  const near=1/Math.max(.1,d-dd),far=1/(d+dd)
  block(w*(1+(px-dx)*(px<dx?near:far)),h*(1-(py+dy)*(py>-dy?near:far)),
    w*(1+(px+dx)*(px>-dx?near:far)),h*(1-(py-dy)*(py<dy?near:far)))
}
function collect(obj,w,h){
  if(!obj.visible||obj.userData.flight)return
  if(obj.isMesh&&!obj.isInstancedMesh){
    const m=matrix.multiplyMatrices(vp,obj.matrixWorld).elements
    for(const cell of envelope(obj.geometry))project(m,cell,w,h)
  }
  for(const child of obj.children)collect(child,w,h)
}

export function clearFlight(scene,camera,width,height,ui=[],scaleByIsland=null){
  const residents=scene.userData.residents
  if(!residents?.length)return
  scene.updateMatrixWorld()
  camera.updateMatrixWorld()
  const w=width*.5,h=height*.5
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  count=0
  collect(scene,w,h)
  for(const b of ui)block(b[0],b[1],b[2],b[3])
  const f=h*camera.projectionMatrix.elements[5]
  const air=[]
  // Larger, slower animals have priority at a crossing. Each wing and tail
  // shares its body's visibility. No per-frame nudges to world coordinates.
  for(const bird of residents){
    const {body,parts,materials}=bird
    const proximity=scaleByIsland&&bird.home!==undefined?T.MathUtils.smoothstep(scaleByIsland[bird.home]??0,.725,.93):1
    let active=proximity>.01
    for(let p=body.parent;p;p=p.parent)if(!p.visible)active=false
    if(!active){body.visible=false;continue}
    const m=matrix.multiplyMatrices(vp,body.matrixWorld).elements
    const world=body.matrixWorld.elements
    const scale=Math.hypot(world[0],world[1],world[2])
    const bubbles=[]
    let opacity=scale>.01?proximity:0
    for(const [z,r] of parts){
      const d=m[11]*z+m[15]
      if(d<.8+scale*r){opacity=0;break}
      const x=w*(1+(m[8]*z+m[12])/d),y=h*(1-(m[9]*z+m[13])/d)
      const radius=r*scale*f/(d-scale*r)*1.1+1.3
      if(x<-radius||x>width+radius||y<-radius||y>height+radius)continue
      const margin=Math.max(4,Math.min(20,radius*.55))
      let clearance=radius+margin
      for(let i=0;i<count;i++){
        const box=barriers[i]
        const dx=Math.max(0,box[0]-x,x-box[2])
        if(dx>=clearance)continue
        const dy=Math.max(0,box[1]-y,y-box[3])
        if(dy>=clearance)continue
        clearance=Math.min(clearance,Math.sqrt(dx*dx+dy*dy))
        if(clearance<=radius)break
      }
      for(const [a,b,size] of air)clearance=Math.min(clearance,Math.hypot(x-a,y-b)-size)
      opacity=Math.min(opacity,T.MathUtils.smoothstep(clearance-radius,0,margin))
      if(opacity===0)break
      bubbles.push([x,y,radius])
    }
    body.visible=opacity>.015&&bubbles.length>0
    if(body.visible){
      air.push(...bubbles)
      for(const mat of materials)mat.opacity=opacity
    }
  }
}
