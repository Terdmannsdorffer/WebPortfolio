import {clearFlight} from './espacio.mjs'
import * as T from 'three'
import {build} from './jardines.mjs'
import {buildMoon} from './expedicion.mjs'
import {atmosphere} from './aire.mjs'
import {v,sin,cos} from './taller.mjs'

// Render just the chosen island. No second copy of the map or its input handlers.
export function windowScene(canvas,palette,lighting){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
  const id=Number(canvas.dataset.window),moon=id>=7
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.25,130)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const sun=new T.DirectionalLight(0xffedd4,3.18)
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.2,far:51})
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.025
  sun.position.set(-7,12,9)
  const rim=new T.DirectionalLight(0xffc064,2)
  rim.position.set(5,6,-8)
  scene.add(sun,rim,new T.HemisphereLight(0xfffae0,0x8cace3,1.6))
  const {materials,breeze,tones}=palette()
  const item=moon?buildMoon(scene,id-7,materials):build(scene,id,materials)
  const sky=atmosphere(renderer)
  const skyTint=[0x5fbbd2,0x6dc4e5,0x48a4c4,0x6296c6,0xf7ac69,0x739acb,0x57a3c4,0x4a9fca,0x259aca,0x76acae,0xea986f,0x4c94c0,0x79b4ad,0x327997]
  const style={...lighting[0],zenith:skyTint[id],horizon:0xffedc4}
  if(id===3||id===10){style.shadow=0xbd8888;style.cream=0xffebca}
  const setMotion=matchMedia('(prefers-reduced-motion: reduce)')
  const button=canvas.parentElement.querySelector('.sky-motion')
  let paused=setMotion.matches,visible=false,dirty=true,time=0,prev=0,lastSky=-99,spin=0,drag=null,raf=0
  const water=new T.Color(style.water)
  function draw(now){
    raf=0
    if(!visible||document.hidden)return
    if(dirty || (!paused&&now-prev>42)){
      const w=canvas.clientWidth,h=canvas.clientHeight
      if(!w||!h)return
      if(dirty){
        renderer.setPixelRatio(Math.min(1.7,devicePixelRatio,Math.sqrt(1350000/(w*h))))
        renderer.setSize(w,h,false)
        sky.resize(w,h)
      }
      if(!paused)time+=Math.min(.085,(now-prev)*.001)
      prev=now
      const small=w<720,workshop=id===6
      const range=small&&id===0?Math.max(24,17.4*h/w):workshop?(small?Math.max(14.4*h/w,16.4*h/350):Math.max(14.84,29*h/w)):(moon?(id===9?9.1:8.18):16.38)*(small?Math.max(moon?1.64:1.91,(moon?1.66:1.98)*h/w):1)
      const angle=spin+.13*sin(time*.47)+(moon?.51:id===2?.31:workshop?.24:-.22)
      const d=range/(2*Math.tan(cam.fov*Math.PI/360))
      const tilt=moon?.315:.22
      const target=v(0,moon?.66:.8,0)
      cam.aspect=w/h
      if(workshop)cam.setViewOffset(w,h,small?0:-w*.235,small?-(h*.5-Math.min(w*.38+20,203)):0,w,h)
      else cam.setViewOffset(w,h,w*(.5-(small?(id===0?.537:id===1?.702:moon?.755:.787):.757)),h*(.5-(small?(id===0?.635:.69):.49)),w,h)
      cam.position.set(d*sin(angle)*cos(tilt),d*sin(tilt),d*cos(angle)*cos(tilt)).add(target)
      cam.lookAt(target)
      if(dirty||time-lastSky>.11){
        sky.draw(time,-.091*angle,.026,style)
        scene.background=sky.texture
        lastSky=time
      }
      tones(0);breeze.value=time
      item.g.position.y=.088*sin(time*1.3);item.g.rotation.z=.014*sin(time*.81)
      item.update(time,water,0)
      renderer.setRenderTarget(null)
      clearFlight(scene,cam,w,h,[[0,0,w*(small?.49:.57),h]])
      renderer.render(scene,cam)
      dirty=false
    }
    if(!paused)queue()
  }
  function queue(){if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(draw)}
  const invalidate=()=>{dirty=true;queue()}
  function motion(value){
    paused=value;button.hidden=false;button.textContent=paused?'▶':'Ⅱ'
    button.setAttribute('aria-label',paused?'Play island animation':'Pause island animation')
    queue()
  }
  motion(paused)
  button.onclick=()=>motion(!paused)
  setMotion.addEventListener('change',()=>motion(setMotion.matches))
  new ResizeObserver(invalidate).observe(canvas)
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;queue()}).observe(canvas)
  document.addEventListener('visibilitychange',queue)
  canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,spin];canvas.setPointerCapture(e.pointerId)})
  canvas.addEventListener('pointermove',e=>{if(drag){spin=drag[1]-(e.clientX-drag[0])*.009;invalidate()}})
  canvas.addEventListener('lostpointercapture',()=>drag=null)
}
