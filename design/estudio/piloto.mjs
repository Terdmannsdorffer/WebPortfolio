import {v,PI,sin,cos} from './taller.mjs'
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))

// A floating point of interest, independent of the guided tour. The camera
// can orbit it, change distance or slide it through the archipelago.
export function panorama(canvas,centers,labels){
  const el=id=>document.getElementById(id)
  const pointers=new Map(),keys=new Set(),dialog=document.querySelector('dialog')
  const wake=()=>canvas.dispatchEvent(new Event('orbit'))
  const target=v(),pos=v()
  const names=['Observatory','RouteGraph','Carbopol','Turbo Files','Heart pump control','Wind lab','My workshop',
    'PINN Playground','Fluid Playground','Ask the papers','Optimizer Race','Operator vs. solver','Ridge Route','Signal Flight']
  // A circuit of the outer islands, then the smaller islands of the lab.
  const stops=[0,4,6,2,1,5,3,9,7,10,13,11,12,8]
  const angles=[.21,-.55,.59,.25,.24,-.24,.7,-.46,.62,-.45,-.15,.04,.23,-.3]
  const heights=[6.4,8,5.9,6.3,7.1,6.1,7.4]
  const peaks=centers.map((p,i)=>[p.x,p.z,p.y+(heights[i]??4.6),i<7?4.6:2.92,i])
  ;[[-5.25,-3.9,8.6],[4.95,-3.6,8.3],[-5.8,-2.9,9.1],[-5.12,-3.7,7],[-5.8,-3.4,7.65],[5.5,-3.15,6.4]].forEach(([x,z,h],i)=>{
    peaks.push([centers[i].x+x,centers[i].z+z,centers[i].y+h,2.67,i])
  })
  const rose=el('rose'),dock=el('dock')
  let active=false,moved=false,tracking=0,selected=-1,launch=0
  let yaw=0,turn=0,pitch=.28,tilt=.28,range=1,zoom=1,raise=0,lens=52,distance=22
  const enabled=()=>active&&!dialog.open
  const shortest=a=>Math.atan2(sin(a),cos(a))
  function select(i){
    if(selected===i)return
    selected=i
    dock.querySelector('span').textContent=names[i]
    dock.querySelector('small').textContent=i>=7?'Experiment':i===0?'Home':i===5?'Lab':i===6?'About':'Project'
    dock.setAttribute('aria-label','Open '+names[i])
  }
  function reset(i,instant=false){
    tracking=i
    select(i)
    target.copy(centers[i])
    target.y+=i>=7?.7:.82
    turn=yaw+shortest(angles[i]-yaw)
    tilt=i===0?.287:.273
    zoom=i>=7?.59:i===0?1.06:.91
    if(instant){pos.copy(target);yaw=turn;pitch=tilt;range=zoom;raise=0}
    wake()
  }
  function step(by){
    reset(stops[(stops.indexOf(selected)+by+stops.length)%stops.length])
  }
  dock.onclick=()=>labels[selected]?.click()
  el('west').onclick=()=>step(-1)
  el('east').onclick=()=>step(1)
  el('orient').onclick=()=>reset(launch)
  el('nearer').onclick=()=>magnify(.8)
  el('farther').onclick=()=>magnify(1.25)
  function magnify(factor){zoom=clamp(zoom*factor,.37,1.82);wake()}
  function pan(right,back){
    tracking=-1
    target.x=clamp(target.x+cos(yaw)*right+sin(yaw)*back,-34,31)
    target.z=clamp(target.z-sin(yaw)*right+cos(yaw)*back,-30,10)
    let best=Infinity,id=0
    centers.forEach((p,i)=>{
      const d=Math.hypot(p.x-target.x,p.z-target.z)
      if(d<best){best=d;id=i}
    })
    target.y+=(centers[id].y+.8-target.y)*.17
    select(id)
    wake()
  }
  function release(){keys.clear();pointers.clear()}
  function start(on,i,resume){
    active=on;release();moved=false
    if(on&&!resume){launch=i;reset(i,true)}
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!enabled())return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.shiftKey||e.button!==0})
    moved=pointers.size>1
  })
  canvas.addEventListener('contextmenu',e=>{if(enabled())e.preventDefault()})
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>pointers.delete(e.pointerId))
  canvas.addEventListener('pointermove',e=>{
    const a=pointers.get(e.pointerId)
    if(!a||!enabled())return
    const x=e.clientX,y=e.clientY,dx=x-a.x,dy=y-a.y
    if(!moved&&Math.hypot(dx,dy)<4)return
    moved=true
    const h=canvas.clientHeight,span=2*distance*Math.tan(lens*PI/360)/h
    if(pointers.size>1){
      const b=[...pointers.values()].find(other=>a!==other)
      const old=Math.hypot(a.x-b.x,a.y-b.y),now=Math.hypot(x-b.x,y-b.y)
      if(old>9&&now>9)magnify(old/now)
      pan(-dx*span*.5,-dy*span)
    }else if(a.pan||e.shiftKey)pan(-dx*span,-dy*span*2)
    else{
      turn-=dx*4.2/Math.min(h,canvas.clientWidth)
      tilt=clamp(tilt+dy*1.05/h,.055,.52)
    }
    a.x=x;a.y=y
    wake()
  })
  canvas.addEventListener('wheel',e=>{
    if(!enabled()||e.ctrlKey||e.metaKey)return
    e.preventDefault()
    magnify(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1)*.00165,-.39,.39)))
  },{passive:false})
  document.addEventListener('keydown',e=>{
    if(!enabled()||e.ctrlKey||e.metaKey||e.altKey)return
    if(e.code==='Enter'&&e.target===document.body){dock.click();return}
    if(e.code==='Home'){reset(launch);e.preventDefault();return}
    if(['PageDown','PageUp'].includes(e.code)){step(e.code==='PageDown'?1:-1);e.preventDefault();return}
    if(!['KeyA','KeyD','KeyW','KeyS','KeyQ','KeyE','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Equal','Minus'].includes(e.code))return
    keys.add(e.code);e.preventDefault();wake()
  })
  document.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',release)
  document.addEventListener('visibilitychange',release)
  function update(dt,skip,show,aspect){
    if(!active||!show)return false
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
    const x=axis('KeyD','KeyA'),z=axis('KeyS','KeyW')
    if(x||z)pan(x*dt*14,z*dt*14)
    turn+=(axis('ArrowRight','ArrowLeft')+axis('KeyE','KeyQ'))*dt*1.31
    const dz=axis('ArrowDown','ArrowUp')+axis('Minus','Equal')
    if(dz)magnify(Math.exp(dt*dz))
    const gain=skip?1:1-Math.exp(-dt*(pointers.size?19:6.8))
    const travel=skip?1:1-Math.exp(-dt*(tracking===-1?11:4.65))
    pos.lerp(target,travel)
    yaw+=(turn-yaw)*gain;pitch+=(tilt-pitch)*gain;range+=(zoom-range)*gain
    // Allow aerial silhouettes to pass below the camera, including the outlying
    // towers. Keep the horizon level. A soft margin starts the ascent early.
    lens=aspect<1?63:48
    const span=range*Math.max(21,14/aspect)
    distance=span/(2*Math.tan(PI*lens/360))
    const len=distance*cos(pitch),eyeX=pos.x+sin(yaw)*len,eyeZ=pos.z+cos(yaw)*len
    let high=0
    for(const [x,z,h,r,id] of peaks){
      if(id===tracking&&len>10)continue
      const offset=Math.max(0,Math.hypot(eyeX-x,eyeZ-z)-r)
      if(offset<8){
        const k=1-offset/8
        high=Math.max(high,(h+1.25-pos.y-distance*sin(pitch))*k*k*(3-2*k))
      }
      // If a nearby tower moves between the observer and the subject, rise
      // progressively before it obscures the middle of the frame.
      const dx=x-pos.x,dz=z-pos.z,along=dx*sin(yaw)+dz*cos(yaw)
      if(along<6||along>len+1)continue
      const side=Math.abs(dx*cos(yaw)-dz*sin(yaw))
      const k=clamp((r+4-side)/6,0,1)
      const clear=Math.min(.605*len,(h+.5-pos.y)*len/along)
      high=Math.max(high,(clear-distance*sin(pitch))*k*k*(3-2*k))
    }
    raise=skip?high:Math.max(high,raise+(high-raise)*gain)
    const y=distance*sin(pitch)+raise
    distance=Math.hypot(y,len)
    const rotation=Math.round(-yaw*180/PI*10)/10
    if(rose.dataset.angle!==String(rotation)){rose.dataset.angle=rotation;rose.style.transform='rotate('+rotation+'deg)'}
    elevation=Math.atan2(y,len)
    return pointers.size>0||keys.size>0||pos.distanceToSquared(target)>.00001||Math.abs(turn-yaw)+Math.abs(tilt-pitch)+Math.abs(range-zoom)+Math.abs(high-raise)>.0001
  }
  let elevation=0
  return {start,update,release,pos,get heading(){return yaw},get pitch(){return elevation},get distance(){return distance},get lens(){return lens},get moved(){return moved},get dragging(){return pointers.size>0}}
}
