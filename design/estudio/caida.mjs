// One fall over Santiago: from a ledge at noon, past every project, to the workshop at sunrise.
// `s` counts stops. 0 is the ledge, 6 the workshop, and everything in between is a function of it.
import * as T from 'three'
import {build,useHeart} from './jardines.mjs'
import {buildMoon} from './expedicion.mjs'
import {palette} from './paleta.mjs'
import {finish} from './acabado.mjs'
import {heavens,compass} from './cielo.mjs'
import {ledge,islets,farPaint,turf} from './cornisa.mjs'
import {traveller} from './viajero.mjs'
import {sheet,lush} from './follaje.mjs'
const {sin,cos,PI,abs,min,max,exp,sqrt,floor,hypot}=Math,DEG=PI/180
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const SIZE=.6                                                  // the traveller, against doors that are 1.8 high

// ---------------------------------------------------------------- the route. The camera turns once around the compass on the way down.
// az: where the camera looks. side: which half of the picture the island takes. The rest is right, up, forward from the traveller.
export const STOPS=[
  {id:0,az:4,   y:0,   at:[10.2,-3.1,13],yaw:-16},
  {id:2,az:-30, y:-30, at:[8.9,-1.1,15.6], yaw:-18},
  {id:1,az:-62, y:-59, at:[-8.7,-1.6,15],yaw:16},
  {id:5,az:-95, y:-88, at:[9.5,-2.1,17],yaw:-16},
  {id:4,az:-149,y:-117,at:[-7.6,-1.3,13.4],yaw:14},
  {id:3,az:-203,y:-146,at:[8.8,-1.4,15],yaw:-16},
  {id:6,az:-266,y:-184,at:[3.4,-1,9.4],   yaw:22}]
const frame=az=>({f:v(sin(az*DEG),0,-cos(az*DEG)),r:v(cos(az*DEG),0,sin(az*DEG))})
const local=(az,[r,u,f],o=v())=>{const b=frame(az);return v(o.x+b.r.x*r+b.f.x*f,o.y+u,o.z+b.r.z*r+b.f.z*f)}
export const places=STOPS.map(k=>local(k.az,k.at,v(0,k.y,0)))
const FEET_UP=.55
const START=[-1.5,0,-3.5]                                      // on the ledge, behind the drop

// Tracks through the keys, monotone so nothing swings past an island.
function track(keys){
  const n=keys.length,S=keys.map(k=>k[0]),V=keys.map(k=>k[1]),slope=[],tan=[]
  for(let i=0;i<n-1;i++)slope.push((V[i+1]-V[i])/(S[i+1]-S[i]))
  for(let i=0;i<n;i++)tan.push(i===0||i===n-1?0:slope[i-1]*slope[i]<=0?0:2*slope[i-1]*slope[i]/(slope[i-1]+slope[i]))
  return s=>{let i=0;while(i<n-2&&s>S[i+1])i++;const h=S[i+1]-S[i],t=clamp((s-S[i])/h),t2=t*t,t3=t2*t
    return (2*t3-3*t2+1)*V[i]+(t3-2*t2+t)*h*tan[i]+(-2*t3+3*t2)*V[i+1]+(t3-t2)*h*tan[i+1]}
}
const keys=(...a)=>track(a)
const y=STOPS.map(k=>k.y),between=f=>[1,2,3,4,5].flatMap(f)
const HEIGHT=keys([0,0],[.06,0],[.11,.62],[.16,.5],[.24,-2.2],[.5,-14],[.84,y[1]+3.6],[1,y[1]],
  ...between(k=>k<5?[[k+.12,y[k]-.8],[k+.26,y[k]-4.4],[k+.5,mix(y[k],y[k+1],.48)],[k+.84,y[k+1]+3.4],[k+1,y[k+1]]]:[[5.12,y[5]-.8],[5.28,y[5]-5],[5.5,mix(y[5],y[6],.46)],[5.72,y[6]+9.5],[5.86,y[6]+3.6],[5.965,y[6]+.35],[6,y[6]]]))
// camera: azimuth, height above the traveller in degrees, distance, lens, and where the traveller sits in the picture
const AZ=keys(...STOPS.flatMap((k,i)=>i?[[i-.1,k.az+3],[i,k.az],[i+.1,k.az-3]].filter(q=>q[0]<=6):[[0,k.az],[.08,k.az-1]]))
const wave=(at,dive,edge=[.17,.83],enter=at)=>{const o=[];for(let k=0;k<7;k++){o.push([k,at[k]]);if(k<6){const d=dive[k]??dive.at(-1);o.push([k+edge[0],mix(at[k],d,.34)],[k+.42,d],[k+.6,d],[k+edge[1],mix(at[k+1],d,.30)])}}return track(o)}
const TILT=wave([6.5,8,9,6,7,2.5,4],[60,58,60,54,60,46]),DIST=wave([5.6,5.6,5.6,5.8,5.6,5.8,3.85],[5.6,5.9]),LENS=wave([45,46,46,47,46,47,51],[58,58])
const SX=wave([.29,.455,.545,.455,.53,.455,.74],[.5]),SY=wave([.69,.67,.67,.67,.67,.69,.71],[.46])
// an upright frame steps back, turns towards the island and leaves the lower half to the words
const TALL={x:[.16,.33,.67,.33,.67,.33,.5],y:[.71,.50,.50,.45,.50,.50,.51],turn:[9,14,14,14,14,14,4],lens:16,far:[1.02,1.24]}
// The picture at a stop, in a frame 1.6 wide or in an upright one: where a point lands in it, and the point that lands somewhere.
const shot=(i,tall=false)=>{
  const k=STOPS[i],b=frame(k.az+(tall?Math.sign(k.at[0])*TALL.turn[i]:0)),a=(TILT(i)+(tall?2:0))*DEG,wide=tall?.46:1.6,sx=tall?TALL.x[i]:SX(i),sy=tall?TALL.y[i]:SY(i),dist=DIST(i)*(tall?TALL.far[+(i>0)]:1)
  const u=2*Math.tan((LENS(i)+(tall?TALL.lens:0))*DEG/2),f=b.f.clone().multiplyScalar(cos(a)).setY(-sin(a)),up=b.f.clone().multiplyScalar(sin(a)).setY(cos(a))
  const o=(i===0?local(k.az,START).setY(.58):i===6?v(.12,.8,4.45).applyAxisAngle(v(0,1,0),-(k.az+k.yaw)*DEG).add(places[6]):v(0,k.y+.08,0)).addScaledVector(f,-dist)
  return {put:(x,y,d)=>o.clone().addScaledVector(b.r,(x-sx)*wide*u*d).addScaledVector(up,(sy-y)*u*d).addScaledVector(f,d),
    see(p){const q=p.clone().sub(o),d=q.dot(f);return [sx+q.dot(b.r)/(d*wide*u),sy-q.dot(up)/(d*u),d]}}
}
const FAR=keys([0,128],[.2,190],[.42,260],[.6,260],[.86,170],[1,130],[1.2,170],[1.42,250],[1.6,250],[1.86,160],[2,124],[2.2,160],[2.42,230],[2.6,230],[2.86,140],[3,116],[3.2,150],[3.42,200],[3.6,200],[3.86,130],[4,104],[4.2,130],[4.42,190],[4.6,190],[4.86,130],[5,108],[5.18,110],[5.36,44],[5.46,25],[5.54,27],[5.61,110],[5.74,150],[6,170])
const NEAR=keys([0,26],[.42,46],[.6,46],[1,24],[1.42,44],[1.6,44],[2,22],[2.42,38],[2.6,38],[3,19],[3.42,32],[3.6,32],[4,18],[4.42,30],[4.6,30],[5,19],[5.2,16],[5.36,6],[5.54,5],[5.61,22],[5.74,30],[6,34])
const INSIDE=keys([5.2,0],[5.4,1],[5.54,1],[5.64,0])                   // how deep in the cloud
const CLOUD=keys([0,4.3],[.12,4.8],[.45,8.6],[1,8.3],[2,8.2],[3,7.9],[4,7.8],[5,7.6],[5.2,6.9],[5.4,4.6],[5.58,1.5],[5.72,-1.5],[6,-3.4])
const HOLES=keys([0,.10],[.14,.22],[.42,.60],[1,.46],[1.5,.66],[2,.48],[3,.34],[3.5,.62],[4,.74],[4.6,.80],[5,.62],[5.34,0],[5.62,0],[5.76,.3],[6,.60])
const CLEAR=keys([0,17],[.12,14],[.42,0],[5,0],[6,0])
const COVER=keys([0,.075],[.3,.03],[3,.05],[5,.0],[5.34,.20],[5.5,.26],[5.62,.16],[5.74,.02],[6,.0])
// one day: noon, sunset, night, sunrise
const DAY=[[0,1,0,0,0],[1,1,0,0,0],[1.55,.86,.14,0,0],[2,.52,.48,0,0],[2.55,.10,.90,0,0],[3,0,1,0,0],[3.3,0,.72,.28,0],[3.7,0,.12,.88,0],[4,0,0,1,0],[5.12,0,0,1,0],[5.3,0,0,.66,.34],[5.46,0,0,.16,.84],[5.6,0,0,0,1],[6,0,0,0,1]]
const dayAt=[1,2,3,4].map(j=>track(DAY.map(k=>[k[0],k[j]])))
const SUN_AZ=keys([0,14],[1,-26],[2,-74],[3,-95],[4,-122],[5,-150],[5.3,-240],[6,-268]),SUN_UP=keys([0,60],[1,52],[2,25],[3,9],[3.4,14],[4,38],[5,40],[5.5,16],[6,11])
const DISC_UP=keys([0,44],[2,27],[2.6,10],[3,5.2],[3.45,-3.5],[4,-20]),DAWN_UP=keys([5,-18],[5.5,-5],[5.8,3.4],[6,5.4])

const P=[
  {power:3.3,hemi:1.42,back:1.9,night:0,landSun:1.42,landSky:.50,veil:.00095,shadows:1,zenith:0x0d5fae,horizon:0xb9dcf4,haze:0xa9cfee,cream:0xffffff,mid:0xc3daf1,shadow:0x6f9fd4,glow:0x6f6a5c,fog:0x9fc8e6,veiled:0x688cba,sun:0xfff0d2,key:0xffe4b4,sky:0xa9cdf5,ambient:0xfff4ed,ground:0x829bc8,water:0xfffbed,rim:0xa9cdf2},
  {power:4.5,hemi:1.05,back:2.6,night:0,landSun:1.30,landSky:.42,veil:.0012,shadows:.7,zenith:0x51509a,horizon:0xffb173,haze:0xeaa58f,cream:0xffe2ae,mid:0xf0a78c,shadow:0x9c6592,glow:0xff8440,fog:0xe5a08f,veiled:0x957a90,sun:0xff9c5c,key:0xff994d,sky:0xc79ac0,ambient:0xffc8c0,ground:0x807bc9,water:0xeaa7ac,rim:0xff9a5c},
  {power:2.7,hemi:1.05,back:3.1,night:1,landSun:.17,landSky:.12,veil:.0008,shadows:0,zenith:0x050d24,horizon:0x24507f,haze:0x1d4570,cream:0x86b8dc,mid:0x3f6b9c,shadow:0x142a50,glow:0x24488f,fog:0x2c537f,veiled:0xa8b4c8,sun:0x8fb6ff,key:0x6ebcff,sky:0x5f86c8,ambient:0xc4d4fc,ground:0x5665a5,water:0x72bff4,rim:0x5f9be0},
  {power:4.3,hemi:1.18,back:2.5,night:0,landSun:1.22,landSky:.46,veil:.00092,shadows:.4,zenith:0x3a73ba,horizon:0xffdcae,haze:0xf0c3ae,cream:0xfff0d4,mid:0xf6bfa6,shadow:0xb0839f,glow:0xffa75e,fog:0xefc4ae,veiled:0x7c698a,sun:0xffc88c,key:0xffc27a,sky:0xb9bfe6,ambient:0xe9dcff,ground:0xb58f9e,water:0xfff0dc,rim:0xffb887}]
const COLORS=['zenith','horizon','haze','cream','mid','shadow','glow','fog','veiled','sun','key','sky','ambient','ground','water','rim'],NUMBERS=['power','hemi','back','night','landSun','landSky','veil','shadows']
const paints=P.map(p=>Object.fromEntries(COLORS.map(k=>[k,new T.Color(p[k])])))

// `moon` puts one of the lab's small islands where the lab would be, for the pages of the experiments.
export function fall(canvas,files,{phone=false,heart,moon=null,budget=phone?1500000:3400000}={}){
  if(heart)useHeart(heart)
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance',stencil:false,failIfMajorPerformanceCaveat:true})
  renderer.debug.checkShaderErrors=false                        // asking after each program holds everything up
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.4,2600);scene.fog=new T.Fog(0xffffff,20,120)
  const post=finish(renderer,camera,{type:renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')?T.HalfFloatType:T.UnsignedByteType}),sky=heavens(renderer,scene,{files,phone})
  sky.land.position.set(-95,-276,16)
  lush(phone?.62:1);const leaves=sheet(files.leaves),dress=sheet(files.dress,true),folds=sheet(files.folds),{materials,breeze,tones}=palette(leaves)
  const sun=new T.DirectionalLight(),hemi=new T.HemisphereLight(),rim=new T.DirectionalLight(),lamp=new T.PointLight(0xff8e2c,0,9);scene.add(sun,sun.target,hemi,rim,rim.target,lamp)
  sun.castShadow=true;sun.shadow.mapSize.setScalar(phone?1024:2048);sun.shadow.radius=1.8;sun.shadow.bias=-.0005;sun.shadow.normalBias=.045
  Object.assign(sun.shadow.camera,{left:-12.5,right:12.5,bottom:-12.5,top:12.5,near:1,far:62});sun.shadow.camera.updateProjectionMatrix()

  // the ledge, the islands and what floats around them
  const startAt=local(STOPS[0].az,START),shelf=ledge(scene,materials);shelf.position.copy(local(STOPS[0].az,[-.55,-turf(.0,-.62)*1.02,-.62],startAt));shelf.rotation.y=-STOPS[0].az*DEG
  // no rock floats behind the words of a stop, or across the moon
  const shots=STOPS.map((_,i)=>shot(i)),upright=STOPS.map((_,i)=>shot(i,true)),words=c=>upright.some((q,i)=>{const [x,y,d]=q.see(c),m=2.4/d;return i>0&&i<6&&d>3&&d<FAR(i)*1.2&&x>-m&&x<1+m&&y>.55-m&&y<1+m})||shots.some((q,i)=>{const [x,y,d]=q.see(c),m=3.4/d;if(d<3||d>FAR(i)*1.3)return false
    return i===0?x>-.05-m&&x<.54+m&&y>.10-m&&y<.56+m:i===3?x>-.1&&x<1.1&&y>-.1&&y<1.1:STOPS[i].at[0]>0?x>-.05-m&&x<.40+m&&y>.27-m&&y<.72+m:x>.58-m&&x<1.05+m&&y>(i===4?0:.27)-m&&y<.72+m})
  const far=farPaint(sky.uniforms,breeze,leaves),loose=islets(scene,far,{top:-12,bottom:y[6]-18,count:74,bands:8,clear:c=>places.some(p=>hypot(p.x-c.x,(p.y-c.y)*.8,p.z-c.z)<24)||words(c)})
  // the opening is a composed shot: [across, down, how far, size, kind, turn]
  const near_=islets(scene,far,{spots:[[.60,.215,104,2.2,3,.4],[.735,.12,72,1.5,2,2],[.905,.215,50,1.25,0,.5],[.955,.53,40,.95,4,-.5],[.79,.40,128,2.3,1,1],[.845,.335,92,1.5,4,.9],[.055,.655,100,1.9,3,2],[.155,.70,74,1.2,2,.3],[.505,.42,132,2,0,.2]].map(([x,y,d,k,kind,turn])=>[shots[0].put(x,y,d),k,kind,turn])})
  const world=new T.Group();scene.add(world)
  const objects=[],lab=STOPS.findIndex(k=>k.id===5)
  // seven small islands circle the lab, one for each experiment
  const around=i=>shots[lab].put(...[[.45,.305,38],[.35,.80,34],[.55,.18,42],[.675,.15,40],[.805,.18,42],[.55,.885,33],[.93,.30,39]][i])
  const homes=[...STOPS.map(k=>({kind:0,id:k.id,at:places[STOPS.indexOf(k)],yaw:-(k.az+k.yaw)*DEG})),...Array.from({length:7},(_,i)=>({kind:1,id:i,at:i===moon?local(STOPS[lab].az,[4.5,-1.15,8],v(0,STOPS[lab].y,0)):around(i),yaw:i}))]
  const make=(i,on=true)=>{                                     // `on` can wait until its programs are ready
    if(objects[i])return objects[i]
    const h=homes[i],o=h.kind?buildMoon(world,h.id,materials):build(world,h.id,materials);o.home=h;o.on=on;o.g.visible=on;o.g.position.copy(h.at);o.g.rotation.y=h.yaw;o.g.traverse(m=>{if(m.isMesh&&m.material.transparent&&!m.material.uniforms)m.material.transparent=false})
    // the graphics card keeps the big meshes; the copy here can go
    o.g.traverse(m=>{const a=m.geometry?.attributes;if(a?.position.count>6000)for(const k in a)a[k].onUpload(function(){if(!this.version)this.array=null})})
    objects[i]=o;if(i===6)landAt();return o
  }
  // Every drawing program goes to the graphics driver at once, and it prepares them side by side. Asked for one by one,
  // as each thing is first drawn, they cost a first visit seconds and a stutter at every new island.
  const warm=(what=scene)=>Promise.all([post.warm(scene,what),what===scene&&sky.warm()])

  // wind, drawn as dust that only shows when you move through it
  const DUST=phone?90:170,dust=new T.LineSegments(new T.BufferGeometry(),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uCam:{value:v()},uStretch:{value:0},uTint:{value:new T.Color(1,1,1)}},
    vertexShader:`attribute vec4 seed;varying float vA;uniform vec3 uCam;uniform float uStretch;const vec3 B=vec3(17.,26.,17.);
      void main(){vec3 p=mod(seed.xyz*B-uCam,B)-.5*B;float r=length(p.xz);p.y+=seed.w*uStretch;vA=smoothstep(8.5,6.,r)*smoothstep(1.1,2.6,r)*(1.-abs(p.y)/14.)*(1.-abs(seed.w))*min(1.,abs(uStretch)*.8);gl_Position=projectionMatrix*viewMatrix*vec4(p+uCam,1.);}`,
    fragmentShader:'varying float vA;uniform vec3 uTint;void main(){gl_FragColor=vec4(uTint,vA*.62);}'}))
  {let r=7;const rnd=()=>(r=r*16807%2147483647)/2147483647,s=[];for(let i=0;i<DUST;i++){const q=[rnd(),rnd(),rnd()];s.push(...q,-1,...q,0,...q,0,...q,1)}dust.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(DUST*12),3));dust.geometry.setAttribute('seed',new T.BufferAttribute(new Float32Array(s),4));dust.frustumCulled=false;scene.add(dust)}

  let hero=null,ground=null
  const enter=buffer=>{hero=traveller(scene,buffer,dress,folds);hero.state.scale=SIZE}
  // the last few steps are on real ground, found once the workshop exists
  const down=new T.Raycaster(),landAt=()=>{
    if(ground)return ground;const o=objects[6];if(!o)return null
    o.g.position.copy(o.home.at);o.g.rotation.set(0,o.home.yaw,0);o.g.updateMatrixWorld(true)
    const p=v(.12,0,4.45).applyMatrix4(o.g.matrixWorld);down.set(v(p.x,p.y+3,p.z),v(0,-1,0));const hit=down.intersectObject(o.g,true).find(h=>h.point.y<p.y+1.2)
    return ground=v(p.x,hit?hit.point.y:p.y+.2,p.z)
  }
  const at=v(),aim=v(),here=v(),back=v(),speed=v(),last=v(),tmp=v(),look={},weights={stand:1},view=new T.Matrix4()
  const tintA=new T.Color(),tintB=new T.Color()
  for(const k of COLORS)look[k]=new T.Color()
  let W=1,H=1,scale=1,cloudScale=1,t=0,sNow=0,vel=0,sail=0,arrived=0,first=true,stretch=0,waveFor=0,turnOf=false
  const pointer={x:0,y:0,sx:0,sy:0}
  let density=1
  function resize(w=W,h=H,d=density){
    W=max(1,w);H=max(1,h);density=d
    const dpr=min(phone?1.6:2,density,sqrt(budget/(W*H)))*scale
    renderer.setPixelRatio(dpr);renderer.setSize(W,H,false);post.resize();sky.resize(W,H,dpr,cloudScale)
  }
  function pathAt(s,out){
    out.set(0,HEIGHT(s),0)
    const w=1-smooth(.04,.26,s);if(w>0){const a=smooth(.06,.24,s),p=local(STOPS[0].az,[mix(START[0],0,a),0,mix(START[2],0,a)]);out.x=p.x;out.z=p.z;if(s<.06)out.y=startAt.y}
    out.x+=1.1*sin(s*PI*2)*(s>.3&&s<5.6?1:0)*smooth(.3,.5,s)*(1-smooth(5.4,5.6,s))
    const g=smooth(5.62,5.97,s);if(g>0&&landAt()){out.x=mix(out.x,ground.x,g);out.z=mix(out.z,ground.z,g);const l=smooth(5.72,5.968,s);out.y=mix(out.y,ground.y+(1-smooth(5.93,5.972,s))*mix(8,.7,smooth(5.72,5.93,s))+FEET_UP*(1-smooth(5.94,5.975,s)),l)}
    return out
  }
  // what the traveller is doing at this point of the fall, and how fast it is being scrolled through
  function acting(s,rate,dt,still){
    const w={},near=max(0,...[1,2,3,4,5].map(k=>1-smooth(.12,.26,abs(s-k)))),rush=smooth(.35,1.5,rate),rise=smooth(-.12,-.6,rate)
    let open=0,flutter=0
    if(s<.24){
      const c=smooth(.028,.062,s)*(1-smooth(.066,.095,s)),l=smooth(.066,.10,s)*(1-smooth(.15,.24,s)),a=smooth(.15,.24,s)
      w.stand=1-smooth(.028,.062,s);w.crouch=c;w.leap=l;w.spread=a;flutter=a
    }else if(s<5.72){
      open=max(near*(1-rush),rise);const free=1-open,d=free*smooth(.5,1.6,rate)
      w.hang=open;w.dive=d;w.spread=free-d;flutter=free*(1-.4*d)
    }else{
      open=(1-smooth(5.90,5.95,s))*max(smooth(5.72,5.80,s)*(1-rush*.5),rise);const td=smooth(5.945,5.972,s),up=smooth(5.978,5.998,s)
      w.hang=(1-td)*open;w.spread=(1-td)*(1-open);w.land=td*(1-up);w.stand=up
    }
    if(s>5.992&&rate<.3){arrived+=dt}else arrived=max(0,min(arrived,.6)-dt*2)
    if(arrived>.7||still&&s>5.99){const h=still?1:smooth(.7,1.3,arrived)*(1-smooth(6.5,7.4,arrived%19));w.hello=(w.stand||0)*h;w.stand=(w.stand||0)*(1-h);waveFor=h*(1-smooth(4.6,5.4,arrived%19))}else waveFor=0
    const ease=still?1:1-exp(-dt*(s<.24||s>5.9?16:6.5))
    for(const k of ['stand','crouch','leap','spread','dive','hang','land','hello'])weights[k]=mix(weights[k]||0,w[k]||0,ease)
    sail=still?open:sail+clamp(open-sail,-dt*3.4,dt*2.3)
    return {flutter,near,open}
  }
  function light(s){
    const w=dayAt.map(f=>max(0,f(s))),sum=w[0]+w[1]+w[2]+w[3]
    for(const k of COLORS){const c=look[k];c.setRGB(0,0,0);w.forEach((x,i)=>{const p=paints[i][k];c.r+=p.r*x/sum;c.g+=p.g*x/sum;c.b+=p.b*x/sum})}
    for(const k of NUMBERS)look[k]=P.reduce((q,p,i)=>q+p[k]*w[i]/sum,0)
    look.sunAt=compass(SUN_AZ(s),SUN_UP(s));const dawn=s>4.5
    look.disc=dawn?compass(-283,DAWN_UP(s)):compass(-88.2,DISC_UP(s));look.discOn=dawn?smooth(5.45,5.7,s):smooth(1.6,2.3,s)*(1-smooth(3.5,3.9,s));look.moon=smooth(3.5,3.95,s)*(1-smooth(4.6,5,s))
    look.lights=v(w[0]+w[2]*.8,w[1],w[3]+w[2]*.0).multiplyScalar(1/sum);look.mood=w[1]+w[2]*2+w[3]*.7
    return w
  }
  // past the last stop the camera stays and the picture slides up, by that share of its height
  function render(s,dt,{still=false,settle=false,past=0}={}){
    dt=min(.05,dt);t+=still?0:dt
    const rate=still||first?0:clamp((s-sNow)/max(dt,.004),-6,6);sNow=s;vel=still?0:mix(vel,rate,1-exp(-dt*9))
    const portrait=clamp((1.02-W/H)/.4),a=acting(s,vel,dt,still)
    breeze.value=t;light(s);tones(look.mood)
    // where
    pathAt(s,at);const drift=a.near*(still?0:1)*(s>.5?1:0),az=AZ(s),b=frame(az)
    at.addScaledVector(b.r,drift*.34*sin(t*.53)).addScaledVector(b.f,drift*.3*sin(t*.41+1));at.y+=drift*.13*sin(t*.83)+(s>.24&&s<5.72?(1-drift)*.06*sin(t*2.1):0)
    const standing=(weights.stand||0)+(weights.crouch||0)+(weights.land||0)+(weights.hello||0)
    // camera
    pointer.sx=mix(pointer.sx,pointer.x,1-exp(-dt*2.6));pointer.sy=mix(pointer.sy,pointer.y,1-exp(-dt*2.6))
    const stop=min(6,max(0,Math.round(s))),near=1-smooth(.1,.42,abs(s-stop)),toward=Math.sign(STOPS[stop].at[0])
    const camAz=az+pointer.sx*2.4*(still?0:1)+portrait*near*toward*TALL.turn[stop],tilt=TILT(s)+pointer.sy*1.4+portrait*near*2,dist=DIST(s)*mix(1,stop===0?mix(TALL.far[1],TALL.far[0],near):TALL.far[1],portrait),fov=LENS(s)+portrait*TALL.lens
    const sx=mix(SX(s),mix(.5,TALL.x[stop],near),portrait),sy=mix(SY(s),mix(.46,TALL.y[stop],near),portrait)
    aim.copy(at);aim.y+=.50*clamp(standing)+.08;const c=frame(camAz),ct=cos(tilt*DEG)
    camera.position.copy(aim).addScaledVector(c.f,-ct*dist);camera.position.y+=sin(tilt*DEG)*dist
    // very wide frames crop the top and bottom instead of stretching the sides; squarer ones keep the sides
    const fit=W/H>1.9?1.9/(W/H):W/H>1.02?1.6/clamp(W/H,1.2,1.6):1;camera.fov=2*Math.atan(Math.tan(fov*DEG/2)*fit)/DEG;camera.aspect=W/H;camera.setViewOffset(W,H,W*(.5-sx),H*(.5-sy+past),W,H);camera.lookAt(aim);camera.updateMatrixWorld()
    // islands
    const fogFar=FAR(s),fogNear=NEAR(s);const inside=s>5.2&&s<5.72?INSIDE(s):0;scene.fog.color.copy(look.fog);if(inside>0){look.shadow.lerp(look.mid,.75*inside);look.mid.lerp(look.cream,.62*inside);scene.fog.color.lerp(tintA.copy(look.mid).lerp(look.cream,.3),inside)}scene.fog.near=fogNear;scene.fog.far=fogFar;post.fade(mix(fogNear,fogFar,.12),mix(fogNear,fogFar,.42));if(s>1.6)sky.streets()
    objects.forEach((o,i)=>{
      if(!o?.on)return;const h=o.home,d=camera.position.distanceTo(h.at);o.g.visible=d<min(150,fogFar+(inside>.5?-1:9))&&!(i===6&&s<5.5)
      if(!o.g.visible)return
      o.g.position.copy(h.at);o.g.position.y+=.17*sin(t*.79+i*4)+.04*cos(1.28*t+i);o.g.rotation.set(.012*cos(t*.61+i*2),h.yaw+.03*cos(t*.37+i),.015*sin(t*.52+i))
      if(d<62||first)o.update(t,look.water,look.mood)
    })
    if(ground&&objects[6]&&s>5.9){at.y+=.17*sin(t*.79+24)+.04*cos(1.28*t+6)}
    shelf.visible=s<.62;for(const m of near_)m.visible=s<.8;far.userData.span.value.set(fogNear*1.3,fogFar*mix(1.12,.8,inside))
    const step=materials.base.userData.plant.feet;if(shelf.visible&&hero){tmp.copy(startAt);shelf.worldToLocal(tmp);step.set(tmp.x,0,tmp.z,1.1*clamp(standing)*(1-smooth(.08,.14,s)))}else step.w=0   // grass gives way to boots
    // light
    const key=compass(camAz+232,mix(46,28,clamp(look.mood))),mid=stop===0?places[0]:places[stop];tmp.copy(aim).lerp(mid,.40*near)
    sun.target.position.copy(tmp);sun.position.copy(tmp).addScaledVector(key,30);sun.color.copy(look.key);sun.intensity=look.power
    const behind=compass(camAz+22,29);rim.target.position.copy(tmp);rim.position.copy(tmp).addScaledVector(behind,12);rim.color.copy(look.glow);rim.intensity=look.back
    hemi.color.copy(look.ambient);hemi.groundColor.copy(look.ground);hemi.intensity=look.hemi
    const lit=stop===4?1:stop===5?.9:stop===6?.7:0;lamp.intensity=(3+13*look.night)*near*lit;if(lit)lamp.position.copy(local(STOPS[stop].az,[stop===4?2.7:0,stop===4?1.5:2.1,stop===4?-3.6:-3.1],places[stop]))
    // the traveller
    speed.subVectors(at,last).divideScalar(max(dt,.004));last.copy(at);if(first||still)speed.set(0,0,0)
    if(hero){
      const st=hero.state,air=1-clamp(standing);st.weights=weights;st.at.copy(at);st.sail=sail;st.flutter=still?0:a.flutter;st.gust=mix(.34,1.15,air*(1-sail*.55));st.wave=waveFor
      const facing=s<.4?mix(STOPS[0].az+22,az,smooth(.1,.4,s)):s>5.7?mix(az+6,STOPS[6].az+30,smooth(5.8,5.96,s)):az+toward*near*24
      const turnBack=(weights.hello||0)*172
      st.yaw=PI-(facing+turnBack)*DEG+(still?0:.10*air*sin(t*.7));st.roll=air*(5*sin(t*1.1)-pointer.sx*7*(1-near)-clamp(speed.dot(b.r)*.8,-16,16));st.pitch=air*sail*4*sin(t*.83)
      // under the sail he looks at the island beside him, so his face shows and points at what the words are about
      const glance=near*(weights.hang||0),turn=still||first?1:1-exp(-dt*3.7)
      st.look[0]=mix(st.look[0],(s<.05?26:0)+pointer.sx*18*(1-air)-toward*glance*62,turn);st.look[1]=mix(st.look[1],pointer.sy*8*(1-air)+glance*4,turn)
      const breezeAt=frame(camAz-62);back.copy(breezeAt.f).multiplyScalar(-1.5).setY(.15).multiplyScalar(1-air*.4);back.y+=air*mix(5.2,2.0,sail);back.addScaledVector(speed,-.55/SIZE);if(back.length()>12)back.setLength(12);st.wind.copy(back)
      view.copy(camera.matrixWorldInverse);const inView=p=>p.clone().transformDirection(view)
      hero.light({rim:rimTint(look),rimDir:inView(behind),fill:mix(.07,.10,look.night),sunView:inView(key),sunTint:keyTint(look),pixel:2*Math.tan(camera.fov*DEG/2)*dist/(H*renderer.getPixelRatio()*SIZE)})
      hero.update(dt,still||settle||first)
    }
    stretch=mix(stretch,clamp(speed.y*.045,-1.6,1.6),1-exp(-dt*8));dust.material.uniforms.uCam.value.copy(camera.position);dust.material.uniforms.uStretch.value=stretch;dust.visible=abs(stretch)>.05;dust.material.uniforms.uTint.value.copy(look.cream)
    // sky, shadows, picture
    sky.draw(camera,t,look,{x:camera.position.x/15+7.3,z:camera.position.z/15+3.1,y:CLOUD(s),holes:HOLES(s),cover:COVER(s),clear:CLEAR(s)})
    const k=stop===0?1-smooth(.06,.3,s):1-smooth(.14,.34,abs(s-stop)),tall=portrait>.5,dim=look.veiled
    post.veil(tall?.5:stop===0?.20:toward>0?.13:.87,tall?(stop===0?.80:.14)+past:stop===0?.72:.52,tall?1.5:stop===0?.62:.45,tall?(stop===0?.36:.57):stop===0?.56:.86,dim,k,tall?1:.25)
    renderer.shadowMap.needsUpdate=!phone||first||near>0&&(turnOf=!turnOf);post.render(scene,look.night);first=false   // phones: every other picture, and none in mid-air
  }
  const rimTint=l=>tintA.copy(l.rim).multiplyScalar(mix(.46,.60,clamp(l.mood))),keyTint=l=>tintB.copy(l.key).multiplyScalar(l.power*.32)
  return {render,resize,make,warm,enter,homes,objects,useHeart,bake:sky.bake,ready:Promise.all([sky.ready,...[leaves,dress,folds].map(t=>t.userData.ready)]),renderer,camera,scene,pointer,sky,
    places,count:homes.length,reset(){hero?.reset();first=true},
    quality(q,c){scale=q;cloudScale=c;materials.base.userData.plant.thin(Math.min(1,.25+q*.8));resize()},
    // where the traveller and the islands are on screen, for hit areas and tests
    spot(i){const p=homes[i].at.clone(),d=p.distanceTo(camera.position);p.project(camera);return [(p.x*.5+.5)*W,(.5-p.y*.5)*H,H*.5/(d*Math.tan(camera.fov*DEG/2)),p.z<1&&!!objects[i]?.on]},hero:()=>hero,
    dispose(){renderer.dispose()}}
}
