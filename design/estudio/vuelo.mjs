import {v,sin,cos} from './taller.mjs'
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
// Pan in the ground plane, with a damped release. All input controls the same rig.
export function controls(canvas){
  let active=false,px=0,pz=0,x=0,z=0,angle=0,turn=0,q=1,scale=1,span=46,tilt=.65,heading=0,moved=false
  const drag=new Map(),keys=new Set()
  const invalidate=()=>canvas.dispatchEvent(new Event('orbit'))
  function reset(){px=pz=turn=0;q=1;invalidate()}
  function zoom(d){q=clamp(q*d,.188,1.49);invalidate()}
  function pan(dx,dy){
    px=clamp(px+dx*cos(heading)+dy*sin(heading),-39,34)
    pz=clamp(pz-dx*sin(heading)+dy*cos(heading),-41,18)
    invalidate()
  }
  function distance(){
    const [a,b]=drag.values()
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!active)return
    canvas.setPointerCapture(e.pointerId)
    drag.set(e.pointerId,{x:e.clientX,y:e.clientY})
    moved=drag.size>1
  })
  canvas.addEventListener('pointermove',e=>{
    if(!active||!drag.has(e.pointerId))return
    const point=drag.get(e.pointerId),dx=e.clientX-point.x,dy=e.clientY-point.y
    const old=drag.size===2?distance():0
    point.x=e.clientX;point.y=e.clientY
    if(old>0)zoom(old/Math.max(1,distance()))
    else if(e.shiftKey||e.buttons===2){turn+=dx*.006;invalidate()}
    else pan(-dx*span/canvas.clientHeight,-dy*span/(canvas.clientHeight*sin(tilt)))
    if(Math.abs(dx)+Math.abs(dy)>2)moved=true
  })
  for(let type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>drag.delete(e.pointerId))
  canvas.addEventListener('contextmenu',e=>{if(active)e.preventDefault()})
  canvas.addEventListener('wheel',e=>{
    if(!active)return
    e.preventDefault();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1)*.0016,-.26,.26)))
  },{passive:false})
  const keyList=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
  window.addEventListener('keydown',e=>{
    if(!active||document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey)return
    if(keyList.includes(e.code)){keys.add(e.code);e.preventDefault();invalidate()}
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>{keys.clear();drag.clear()})
  document.querySelector('#chart').onclick=e=>{
    const action=e.target.closest('button')?.dataset.action
    if(action==='home')reset()
    if(action==='out')zoom(1.33)
    if(action==='in')zoom(.75)
    if(action==='spin'){turn+=Math.PI/6;invalidate()}
  }
  return {
    enter(on,returning=false){active=on;drag.clear();keys.clear();if(on&&!returning)reset()},
    get dragging(){return drag.size>0}, get moved(){return active&&moved},
    update(dt,skip,range,down,bearing){
      heading=angle+bearing
      span=range*scale;tilt=down
      if(active&&keys.size){
        const key=k=>Number(keys.has(k))
        pan((key('KeyD')+key('ArrowRight')-key('KeyA')-key('ArrowLeft'))*span*dt*.47,(key('KeyS')+key('ArrowDown')-key('KeyW')-key('ArrowUp'))*span*dt*.47)
        turn+=(key('KeyE')-key('KeyQ'))*dt
      }
      const k=skip?1:1-Math.exp(-dt*10)
      x+=(px-x)*k;z+=(pz-z)*k;scale+=(q-scale)*k;angle+=(turn-angle)*k
      return {pan:v(x,0,z),scale,angle,busy:keys.size>0||Math.abs(px-x)+Math.abs(pz-z)+Math.abs(turn-angle)+Math.abs(q-scale)>.001}
    }
  }
}
