import {resident,clearFlight} from './espacio.mjs'
import {keepsakes} from './mesa.mjs'
import {windowScene} from './ventana.mjs'
import * as T from 'three'
import {group,Sculpture,v,rand,pick,seed,sin,cos,PI,tau} from './taller.mjs'
import {build} from './jardines.mjs'
import {centers,chartCenter,chartPose,chartTilt,chartScale,fitChart,floatIsland} from './geografia.mjs'
import {buildMoon,habitats} from './expedicion.mjs'
import {panorama} from './piloto.mjs'
import {controls} from './vuelo.mjs'
import {finishMaterials} from './patinas.mjs'
import {finish} from './acabado.mjs'
import {travelers,guide} from './viajeros.mjs'
import {atmosphere} from './aire.mjs'
const lighting=[
  {zenith:0x1689c7,horizon:0xffefce,cream:0xfffdee,shadow:0x72acd6,glow:0xffe2ad,night:0,
   sun:0xffe0ac,ambient:0xfff4ed,ground:0x829bc8,fog:0xbee4f3,water:0xfffbed,power:3.36,hemi:1.35,back:1.83},
  {zenith:0x674b8b,horizon:0xffb579,sunset:1,cream:0xffdfa2,shadow:0xaf6984,glow:0xff8946,night:0,
   sun:0xff994d,ambient:0xffc8c0,ground:0x807bc9,fog:0xffc5a5,water:0xeaa7ac,power:4.62,hemi:1.05,back:2.57},
  {zenith:0x071227,horizon:0x2d5f90,cream:0x8dc4e4,shadow:0x172953,glow:0x2d59ac,night:1,
   sun:0x6ebcff,ambient:0xc4d4fc,ground:0x5665a5,fog:0x3c6897,water:0x72bff4,power:1.96,hemi:.72,back:2.56}
]
const surface=(opts={})=>new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:6,specular:0x090705,...opts})
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
function fauna(scene){
  seed(242)
  const birds=[]
  const white=new T.MeshBasicMaterial({color:0x304257,side:T.DoubleSide})
  for(let j=0;j<9;j++){
    const body=group(scene),parts=[]
    for(let side of [-1,1]){
      const s=new Sculpture()
      s.quad(v(0,.01,-.13),v(side*.19,.06,-.12),v(side*.21,.05,.038),v(0,.01,.083),0xffffff)
      s.tri(v(side*.19,.06,-.12),v(side*.41,0,.095),v(side*.21,.05,.038),0xffffff)
      parts.push(s.mesh(body,white,false))
    }
    resident(body,'swallow',[[0,.46]])
    birds.push({body,parts})
  }
  const leaves=new T.InstancedMesh(new T.OctahedronGeometry(1),surface({vertexColors:false}),235)
  const parts=[],pivot=new T.Object3D()
  for(let i=0;i<leaves.count;i++){
    leaves.setColorAt(i,new T.Color(pick([0xef8400,0xffce28,0xffffae,0xf99a11])))
    parts.push([rand(0,24),rand(-4,7),rand(-5,5),rand(.016,.072),rand(.63,1.79)])
  }
  leaves.frustumCulled=false;scene.add(leaves)
  return (t,target)=>{
    birds.forEach(({body,parts},j)=>{
      const u=(t*.14+j*.041+.62)%tau
      body.position.set(target.x-9.7+3.12*cos(u)-1.27*j,target.y+4.22+.51*sin(u)+.31*sin(j*1.73+u),target.z-1.06+2.3*sin(u)+.17*j)
      body.rotation.set(.04,-u,.22*cos(u))
      parts[0].rotation.z=.44*sin(5*t+j);parts[1].rotation.z=-parts[0].rotation.z
    })
    parts.forEach(([x,y,z,s,speed],i)=>{
      const a=(x+t*speed)%24
      pivot.position.set(target.x+a-12,target.y+y+sin(a*.79)-a*.095,target.z+z+sin(a*.57))
      pivot.rotation.set(i+t,2*t*speed,i+t*1.36);pivot.scale.set(s,.16*s,.52*s)
      pivot.updateMatrix();leaves.setMatrixAt(i,pivot.matrix)
    })
    leaves.instanceMatrix.needsUpdate=true
  }
}
function palette(){
  const materials={
    base:surface(),silk:surface({vertexColors:false,color:0xff4514}),
    red:surface({vertexColors:false,shininess:22,color:0xe02417,specular:0xa24830}),
    glow:surface({emissive:0xff9a16,emissiveIntensity:.38}),
    brass:surface({shininess:28,specular:0x824c0b}),
    lamp:surface({emissive:0xff9c1d,emissiveIntensity:.5}),
    water:surface({shininess:38,specular:0x308fbd})}
  const breeze={value:0}
  // Keep rock and masonry rigid. Only the thin green and yellow foliage catches the wind.
  materials.base.onBeforeCompile=shader=>{
    shader.uniforms.windTime=breeze
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float plant = step(color.b*4.6,color.g)*step(.02,position.y)*step(color.r*.48,color.g);
      float gust = sin(2.17*windTime+1.6*position.x+1.2*position.z)+.42*sin(4.2*windTime+position.z*3.7);
      transformed.x += plant*gust*.028*clamp(position.y,.26,2.);
      transformed.z += plant*.013*sin(windTime*2.8+position.x*3.);
    `)
  }
  materials.water.onBeforeCompile=shader=>{
    shader.uniforms.windTime=breeze
    shader.vertexShader='varying vec3 poolPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npoolPos=position;')
    shader.fragmentShader='uniform float windTime;varying vec3 poolPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 a=poolPos.xz;
      float circles=sin(21.*length(a-vec2(.21,.67))-windTime*5.+.45*sin(3.*a.y));
      float light=sin(a.x*9.+windTime)+sin(a.y*27.-windTime*4.)+sin(a.y*20.-a.x*1.41-windTime*3.);
      diffuseColor.rgb+=vec3(.24,.39,.37)*smoothstep(1.71,2.6,light);
      diffuseColor.rgb+=vec3(.29)*smoothstep(.93,1.,circles)*smoothstep(.08,.86,sin(a.x*3.+windTime));
    `)
  }
  const tones=finishMaterials(materials,breeze)
  return {materials,breeze,tones}
}
if(document.querySelector('[data-keepsake]')){
  try{keepsakes()}catch{document.querySelector('.collection')?.classList.add('still')}
}
const portraitCanvas=document.querySelector('canvas[data-window]')
if(portraitCanvas){
  try{windowScene(portraitCanvas,palette,lighting)}
  catch(error){console.warn('Island illustration unavailable',error);portraitCanvas.hidden=true}
}
window.islas=function(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,.5,480)
  scene.fog=new T.Fog(0xd2f1ff,24,85)
  const sun=new T.DirectionalLight(),sky=new T.HemisphereLight(),rim=new T.DirectionalLight()
  const light=new T.PointLight(0xff8e2c,10,7)
  scene.add(sun,sky,rim,sun.target,rim.target,light)
  sun.castShadow=true;const shadowSize=innerWidth<820?1024:2048;sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.radius=2.65
  Object.assign(sun.shadow.camera,{left:-7,right:7,bottom:-7,top:7,near:1,far:40})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00024;sun.shadow.normalBias=.028
  const post=finish(renderer,camera),air=atmosphere(renderer);scene.background=air.texture
  const {materials,breeze,tones}=palette()
  const terrain=group(scene)
  const rig=controls(canvas),wildlife=habitats(scene,materials,centers)
  let arrival=0,inspection=-1,inspectYaw=0
  // Retain the actual outgoing pose, including the map pan and zoom. Interpolate
  // the target and the off-centre projection as well as the camera distance.
  let framed=null,departure=null
  function inspect(i){
    if(inspection===i)return
    if(i>=0)model(i)
    departure=framed
    arrival=0;inspectYaw=0;inspection=i
  }
  const navigation=document.querySelector('#places'),labels=[...navigation.querySelectorAll('button')]
  const explorer=panorama(canvas,centers,labels)
  let flying=false
  for(const b of labels)b.hidden=true
  let labelSizes=[]
  const visitors=travelers(scene,materials.base),route=guide(scene)
  let map=false,wide=0,focus=-1,downX=0,downY=0
  const islands=[]
  const hover=i=>{
    focus=i
    canvas.dispatchEvent(new Event('orbit'))
  }
  for(let [i,b] of labels.entries()){
    for(let event of ['pointerenter','focus'])b.addEventListener(event,()=>hover(i))
    for(let event of ['pointerleave','blur'])b.addEventListener(event,()=>hover(-1))
  }
  function locate(e){
    const bounds=canvas.getBoundingClientRect()
    const x=(e.clientX-bounds.left)/bounds.width,y=(e.clientY-bounds.top)/bounds.height
    let best=-1,min=1
    islands.forEach(([sx,sy,rx,ry,active],i)=>{
      if(!active)return
      const q=((sx-x)/rx)**2+((sy-y)/ry)**2
      if(q>=1)return
      const score=flying?islands[i][5]+q:q
      if(best<0||score<min){min=score;best=i}
    })
    return best
  }
  canvas.addEventListener('pointermove',e=>{
    if(rig.dragging||explorer.dragging)return
    const i=locate(e)
    canvas.style.cursor=i===-1?'grab':'pointer'
    if(i!==focus)hover(i)
  })
  canvas.addEventListener('click',e=>{
    const i=locate(e)
    if((flying?explorer.moved:rig.moved)||Math.hypot(e.clientX-downX,e.clientY-downY)>5)return
    if(i===end&&!map&&!flying)document.querySelector("#words .jump")?.click()
    else if(i!==-1)labels[i].click()
  })
  const setMap=(on,returning=false)=>{map=on;rig.enter(on,returning);focus=-1;pitch=yaw=0;zoom=1}
  function setFlight(on,from,resume){
    if(flying!==on){departure=framed;arrival=0}
    flying=on;focus=-1
    explorer.start(on,from,resume)
    if(on)model(from)
  }
  const objects=[]
  const model=i=>{
    if(!objects[i]){
      const item=i<7?build(terrain,i,materials):buildMoon(terrain,i-7,materials)
      item.g.position.copy(centers[i]);objects[i]=item
    }
    return objects[i]
  }
  model(0)
  const complete=()=>centers.every((_,i)=>objects[i])
  function lazyBuild(){
    const i=centers.findIndex((_,i)=>!objects[i])
    if(i<0)return
    model(i)
    lastShadow=-1
    canvas.dispatchEvent(new Event('orbit'))
    scheduleBuild()
  }
  function scheduleBuild(){
    if(complete())return
    if(map||flying)setTimeout(lazyBuild,8)
    else if(window.requestIdleCallback)requestIdleCallback(lazyBuild,{timeout:140})
    else setTimeout(lazyBuild,72)
  }
  setTimeout(scheduleBuild,84)
  const life=fauna(scene)
  let lastShadow=-1,lastLight=-1,lastCloud=-1,lastSway=-10,lastShift=-10
  let W,H,yaw=0,pitch=0,press,zoom=1
  function orbit(delta){yaw+=delta}
  canvas.addEventListener('pointerdown',e=>{
    downX=e.clientX;downY=e.clientY
    if(flying)hover(-1)
    if(e.button!==0||map||flying)return
    press={x:e.clientX,y:e.clientY,yaw,pitch}
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!press)return
    yaw=press.yaw-(e.clientX-press.x)*5/Math.min(W,H)
    if(e.pointerType!=='touch')pitch=clamp(press.pitch+(e.clientY-press.y)*2/H,-.35,.72)
    canvas.dispatchEvent(new Event('orbit'))
  })
  for(let type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>press=null)
  const caption=document.querySelector('#words')
  let startingScales=[]
  let base=0,end=0,from=v(),target=v(),startYaw=0,startPitch=0,progress=1
  let nextIsland=2
  function go(i,next=2){
    nextIsland=next
    if(i===end)return
    model(i)
    startingScales=framed?.scales??[]
    // If the visitor changes destination mid-flight, resume from the current view.
    if(framed&&(progress<1||zoom!==1)){departure=framed;arrival=0}
    from.copy(target);base=end;end=i;progress=0;startYaw=yaw;startPitch=pitch
    yaw=0;pitch=0;zoom=1
  }
  const tint=new T.Color()
  function draw(t,mx,my,variant,dt,skip){
    tones(variant);breeze.value=t
    const style=lighting[variant]
    if(W!==canvas.clientWidth||H!==canvas.clientHeight){
      W=canvas.clientWidth;H=canvas.clientHeight
      // Measure once per layout, including the shorter mobile captions.
      for(const b of labels)b.hidden=false
      labelSizes=labels.map(b=>[b.offsetWidth,b.offsetHeight])
      for(const b of labels)b.hidden=true
      renderer.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(2180000/(W*H))))
      renderer.setSize(W,H,false)
      air.resize(W,H);post.resize();lastCloud=lastShadow=-1
    }
    const portrait=innerWidth/innerHeight<.99,aspect=W/H,detail=inspection>=0
    arrival=skip?1:Math.min(1,arrival+dt*1.32)
    const ease=departure?0:(1-arrival)**3
    const flyingNow=flying&&!detail
    const inMotion=explorer.update(dt,skip,!detail,aspect)
    const visibleMap=(map||flying)&&!detail
    const {range:mapSize,yaw:orientation,tilt:chartPitch}=chartPose(portrait,aspect)
    const nav=rig.update(dt,skip,mapSize,chartPitch,orientation)
    const chartAngle=nav.angle+orientation,mapTilt=chartTilt(chartAngle,chartPitch)
    const range=fitChart(chartAngle,mapTilt,mapSize,aspect,H)
    progress=skip?1:Math.min(1,progress+dt*1.03)
    const u=progress*progress*(3-2*progress),arc=sin(PI*u)
    target.lerpVectors(from,centers[end],u)
    wide=skip?Number(map):wide+clamp(Number(map)-wide,-dt*.93,dt*.93)
    const overview=detail?0:wide*wide*(3-2*wide)
    // Let the outgoing silhouette cross the page before revealing the next title.
    const reveal=T.MathUtils.smoothstep(Math.min(progress,1-wide,departure?arrival:1),.20,.55)
    const opacity=reveal===1?'':String(reveal)
    if(caption.style.opacity!==opacity)caption.style.opacity=opacity
    caption.inert=reveal===0
    const mix=(a,b)=>a+(b-a)*overview
    const phoneCenters=[.56,.46,.55,.54,.55,.47,.5]
    const bearing=[-.219,.11,.39,-.31,.08,-.35,.24]
    const direction=bearing[base]*(1-u)+bearing[end]*u
    let angle=detail?inspectYaw-.14+.21*sin(.34*t)-ease*.67:mix(direction+yaw+startYaw*(1-u)+.052*sin(.26*t)+mx*.063-.09*arc,chartAngle)
    let tilt=detail?.225+ease*.24:mix(.247+pitch+startPitch*(1-u)-.034*my+.21*arc,mapTilt)
    let centerX=detail?(portrait?.5:Math.max(.23,(W-Math.min(W*.49,760))/(2*W))):mix(portrait?T.MathUtils.lerp(phoneCenters[base],phoneCenters[end],u):Math.min(.765,.724+.04/aspect),.5)
    let centerY=detail?(portrait?.185:.495):mix(portrait?.653:.507,.45)
    const extent=portrait?Math.max(25.8,14.5/aspect):Math.max(16.35,25/aspect)
    let span=detail?(1+ease*.53)*(inspection>6?.61:1)*(portrait?39:Math.max(17.2,25.5/aspect)):mix(extent*zoom+arc*(16+Math.abs(base-end)*1.75),range*nav.scale)
    const look=detail?centers[inspection].clone().add(v(0,.53,0)):target.clone().add(v(0,.49+arc*1.6,0)).lerp(chartCenter.clone().add(nav.pan),overview)
    let fov=37
    if(flyingNow){
      if(inMotion)focus=-1
      // Frame the orbit target a little above centre to leave room for the name.
      fov=explorer.lens
      look.copy(explorer.pos)
      span=explorer.distance*2*Math.tan(fov*PI/360)
      centerX=.5;centerY=.482;angle=explorer.heading;tilt=explorer.pitch
    }
    const fly=arrival*arrival*(3-2*arrival)
    if(departure&&arrival<1){
      const last=departure
      const blend=(a,b)=>a+(b-a)*fly
      const delta=angle-last.angle
      angle=last.angle+Math.atan2(sin(delta),cos(delta))*fly
      centerX=blend(last.centerX,centerX);centerY=blend(last.centerY,centerY)
      tilt=blend(last.tilt,tilt);fov=blend(last.fov,fov)
      span=blend(last.span,span)+Math.min(12,look.distanceTo(last.look)*.36)*sin(PI*fly)
      look.lerp(last.look,1-fly)
    }else departure=null
    camera.fov=fov
    framed={look:look.clone(),span,tilt,angle,centerX,centerY,fov,scales:[]}
    const distance=span/(2*Math.tan(camera.fov*PI/360))
    camera.setViewOffset(W,H,W*(.5-centerX),H*(.5-centerY),W,H)
    camera.position.set(sin(angle)*cos(tilt),sin(tilt),cos(angle)*cos(tilt)).multiplyScalar(distance).add(look)
    camera.lookAt(look)
    camera.updateMatrixWorld()

    const farView=overview>.85||flyingNow
    const used=[], protectedUI=[]
    objects.forEach((o,i)=>{
      const selected=i===(detail?inspection:end)
      const center=o.g.position
      floatIsland(o.g,i,t)
      o.g.scale.setScalar(1)
      const local=center.clone().applyMatrix4(camera.matrixWorldInverse)

      const normalized=center.clone().project(camera)
      const screenX=(normalized.x*.5+.5),screenY=(.5-normalized.y*.5)
      const localSpan=Math.max(.001,span*(-local.z)/distance)
      const collision=portrait?screenY<.42:screenX<.49&&screenY>.18&&screenY<.7
      const textMargin=portrait?screenY-.43:Math.max((screenX-.51)*aspect,.19-screenY,screenY-.79)
      const visibility=clamp(textMargin*10+.12,0,1)*clamp((screenY-.072)*6.24,0,1)
      const nearFade=clamp((-local.z-distance+8)/6,0,1)
      const full=(end===6&&i===4?0:1)*nearFade*visibility*clamp((-local.z-8)/6,0,1)*clamp((1-screenX)*11,0,1)*clamp(screenX*11,0,1)*(i>=7?0:.72)
      let scale=selected?1:full
      if(!detail&&progress<1){
        if(selected)scale=T.MathUtils.lerp(startingScales[i]??0,1,T.MathUtils.smoothstep(progress,0,.48))
        else if(i===base)scale=T.MathUtils.lerp(startingScales[i]??1,full,T.MathUtils.smoothstep(progress,.45,.88))
      }
      const destinationScale=detail?Number(selected):flyingNow?1:mix(scale,chartScale(nav.scale))
      const factor=departure?T.MathUtils.lerp(departure.scales[i]??0,destinationScale,fly):destinationScale
      framed.scales[i]=factor
      o.g.visible=factor>.015
      o.g.scale.setScalar(factor)
      if(o.g.visible)o.update(t,tint.set(style.water),variant)
      const b=labels[i]
      const moon=i>=7
      let labelY=screenY+factor*(moon?2.45:3.72)/localSpan
      const inFrame=local.z<-.5&&screenX>.038&&screenX<.962&&labelY>.102&&labelY<.906
      const [bw,bh]=labelSizes[i]
      let labelX=clamp(screenX*W,bw/2+5,W-bw/2-5)
      const top=()=>clamp(labelY,.14,.875-(bh+48)/H)*H
      const collides=()=>used.some(([x,y,w,h])=>Math.abs(x-labelX)<(w+bw)*.5+3&&Math.abs(y-top())<(h+bh)*.5+3)
      if(inFrame&&farView&&collides()&&!flyingNow){
        // On narrow maps, keep labels beside their island if both rows are taken.
        const below=labelY
        labelY=screenY-factor*(moon?3.1:4.8)/localSpan-bh/H
        if(labelY<.12||collides()){
          labelY=below
          for(const side of [1,-1]){
            labelX=clamp(screenX*W+side*(bw*.5+8),bw/2+5,W-bw/2-5)
            if(!collides())break
          }
        }
      }
      const blocked=()=>flyingNow&&(top()>H*.775||top()<H*(portrait?.18:.12))
      if(inFrame&&blocked())labelY=screenY-factor*4.2/localSpan-16/H
      const allowLabel=inFrame&&labelY>.09&&!blocked()&&!collides()
      if(allowLabel&&(!flyingNow||i===focus))used.push([labelX,top(),bw,bh])
      const nearby=!selected&&!collision&&factor>.45&&screenX>.08&&screenX<.945&&labelY>.115&&labelY<.776&&!(screenX<.48&&labelY>.216&&labelY<.694)&&Math.hypot((screenX-centerX)*aspect,screenY-centerY)>.33
      const show=detail?false:visibleMap?farView&&!departure&&allowLabel&&(!flyingNow||i===focus):(nearby&&!portrait&&progress===1&&wide===0&&i===focus)
      const selectable=visibleMap?farView&&local.z<-(flyingNow?4:.5):progress===1&&factor>.31&&wide===0
      islands[i]=[screenX,screenY,(moon?2.66:selected&&!map?3.16:4.3)*factor/localSpan/aspect,(moon?2.8:selected&&!map?3.67:4.6)*factor/localSpan,selectable,-local.z]
      b.hidden=!show
      if(show){
        protectedUI.push([labelX-bw*.52,top()-bh*.23,labelX+bw*.52,top()+bh])
        const left=Math.round(labelX)+'px'
        const y=Math.round(top())+'px'
        if(b.style.left!==left)b.style.left=left
        if(b.style.top!==y)b.style.top=y
      }
    })
    const guideIndex=focus===-1?nextIsland:focus
    route(map&&farView?objects[end]?.g.position:null,objects[guideIndex]?.g.position,t,end===0&&guideIndex===2?7.9:2.1)
    scene.fog.color.set(style.fog);scene.fog.near=distance+(flyingNow?3:mix(4,14));scene.fog.far=distance+(flyingNow?41:mix(48,61))
    const bound=flyingNow?21:mix(7.3,34)
    Object.assign(sun.shadow.camera,{left:-bound,right:bound,bottom:-bound,top:bound,far:flyingNow?91:mix(40,122)})
    sun.shadow.camera.updateProjectionMatrix()
    sun.target.position.copy(look);sun.position.copy(look).addScaledVector(v(-9,variant===1?6:12,7),flyingNow?2.3:1+overview*2.51)
    sun.color.set(style.sun);sun.intensity=style.power
    rim.target.position.copy(look);rim.position.copy(look).add(v(4,6,-10))
    rim.color.set(style.glow);rim.intensity=style.back
    sky.color.set(style.ambient);sky.groundColor.set(style.ground);sky.intensity=style.hemi
    light.position.copy(look).add(v(-.35,1.45,2.65));light.intensity=[1.51,4.4,16.4][variant]*(1-overview)
    life(t,centers[3])
    visitors(t,T.MathUtils.smoothstep(framed.scales[0],.72,.98))
    wildlife(t,flyingNow?1:overview)
    // The clouds and the shadow atlas can be reused while the camera rests.
    const sway=flyingNow?angle:-angle*.24-look.x*.008,shift=flyingNow?-.013:tilt*.14+look.z*.002
    const change=variant!==lastLight||departure||progress<1||wide!==Number(map)||inMotion||nav.busy
    if(change||t-lastCloud>.079||Math.abs(lastSway-sway)>.0018||Math.abs(lastShift-shift)>.001){
      air.draw(t,sway,shift,style)
      lastCloud=t;lastSway=sway;lastShift=shift
    }
    if(change||skip||t-lastShadow>.052){
      renderer.shadowMap.needsUpdate=true
      lastShadow=t
    }
    lastLight=variant
    if(!detail){
      protectedUI.push([0,0,W,H*.095],[0,H*.887,W,H])
      if(flyingNow)protectedUI.push([0,0,W,H*(portrait?.18:.1)],[0,H*.825,W,H])
      if(!map&&!flyingNow&&reveal>.18){
        if(portrait)protectedUI.push([0,0,W,H*.381])
        else protectedUI.push([W*.04,H*.235,W*.456,H*.505],[W*.04,H*.49,W*.354,H*.635],[W*.04,H*.635,W*.245,H*.738])
      }
    }
    clearFlight(scene,camera,W,H,protectedUI,framed.scales)
    post.render(scene,style.night)
    return inMotion||progress<1||wide!==Number(map)||nav.busy||!!departure||(detail&&arrival<1)
  }
  return {go,draw,orbit,complete,setMap,setFlight,stopFlight:explorer.release,hover,inspect,turnPage(d){inspectYaw+=d},reset(){yaw=pitch=0;zoom=1},magnify(){zoom=zoom===1?.69:1;return zoom<1}}
}
