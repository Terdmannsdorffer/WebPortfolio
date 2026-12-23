// The ledge at the start, and the small rocks that give the air its depth.
import * as T from 'three'
import {Sculpture,group,v,rand,pick,seed,skip,apart,sin,cos,PI,tau,rgb} from './taller.mjs'
import {tree,cypress,cushion,shrub,vine,meadow,flower,blade,ramp,near,garden} from './follaje.mjs'
const mix=(a,b,t)=>a+(b-a)*Math.max(0,Math.min(1,t))
const rock=[0x34566b,0x2b4a60,0x3f6174,0x4a6470,0x284357],moss=[0x6f9a3c,0x7fa544,0x8aa93f,0x64903a],GRASS=[0x2d5f2f,0x568c39,0x86ad43,0xb7c65a]

const ROCKS=[[1.35,.62,.25],[1.70,.30,.15],[-1.3,-.92,.2],[-1.75,.35,.28],[-1.45,.64,.13],[.62,-1.42,.17]]
// Height of the turf, so feet, stones and grass agree on where the ground is.
export const turf=(x,z)=>.10*sin(x*1.4+.5)*cos(z*1.7)+.035*sin(x*3.7+z*2.9)-.05*Math.max(0,Math.hypot(x,z/.8)-1.9)**2
export function ledge(parent,materials){
  seed(77)
  const g=group(parent),s=new Sculpture(),N=30,R=[]
  for(let i=0;i<N;i++){const a=i/N*tau;R.push(2.45+.34*sin(a*2.3+.7)+.22*sin(a*5.1)+rand(-.12,.14))}
  const at=(i,k)=>{const j=(i+N)%N,a=j/N*tau,q=R[j]*k;return v(cos(a)*q,0,sin(a)*q*.8)}
  // a smooth crown of turf that rolls over the edge
  const rings=[0,.2,.4,.6,.78,.92,1,1.05],top=rings.map((k,j)=>Array.from({length:N},(_,i)=>{const p=at(i,k);p.y=turf(p.x,p.z)-(j===6?.07:j===7?.24:0);return p}))
  const shade=p=>rgb(0x6f9a3c).lerp(rgb(0x86a640),.5+.5*sin(p.x*2.7+p.z*1.9)).lerp(rgb(0x3f7030),.45+.35*sin(p.x*5.3-p.z*4.1))
  const soft=(a,b,c)=>{const n=v().subVectors(b,a).cross(v().subVectors(c,a)).normalize();if(n.y<0)n.negate();for(const p of [a,b,c]){const e=.06,m=v(turf(p.x-e,p.z)-turf(p.x+e,p.z),2*e,turf(p.x,p.z-e)-turf(p.x,p.z+e)).normalize();s.vertex(p,Math.hypot(p.x,p.z/.8)>2.2?m.lerp(n,.6).normalize():m,shade(p))}}
  for(let j=1;j<rings.length;j++)for(let i=0;i<N;i++){const n=(i+1)%N;soft(top[j-1][i],top[j][n],top[j][i]);if(j>1)soft(top[j-1][i],top[j-1][n],top[j][n])}
  // hanging columns of rock, like the islands
  for(let ring=0;ring<3;ring++){
    const count=[27,18,9][ring]
    for(let i=0;i<count;i++){
      const a=i/count*tau+ring*.4,q=R[Math.floor(a/tau*N)%N]*[.93,.64,.34][ring],x=cos(a)*q,z=sin(a)*q*.8,w=rand(.24,.42),len=[rand(.7,1.9),rand(1.7,2.9),rand(2.8,4.1)][ring]
      s.rod(v(x*.72,-len-.2,z*.72),v(x,turf(x,z)-.30,z),w*.34,rgb(pick(rock),1.05-ring*.12),w*1.05,6)
      if(ring===0&&!(z>.9&&x>-.6)){
        const out=v(cos(a)*q*1.05,-.12,sin(a)*q*.85),d=v(cos(a),0,sin(a))
        cushion(s,out,rand(.24,.36),rand(.10,.15),pick(moss),{dense:1.5})
        if(i%2===0){vine(s,out.clone().addScaledVector(d,.20).setY(-.10),d,rand(.5,1.5));if(i%4===0)shrub(s,out.clone().addScaledVector(d,.10).setY(-.04),rand(.13,.20),pick(moss))}
      }
    }
  }
  s.pillar(v(0,-1.3,0),1.9,.5,2.3,0x2c4658,11)
  // grass, parted where the traveller stands and kept low on the side the picture is taken from
  const inside=()=>{const i=Math.floor(rand(0,N)),p=at(i,1.03).lerp(at(i+1,1.03),rand()).multiplyScalar(Math.sqrt(rand()));return [p.x,p.z]}
  meadow(s,26000,()=>{const [x,z]=inside(),off=Math.hypot(x-.05,z+.1);return off<.13||ROCKS.some(([a,b,m])=>Math.hypot(x-a,z-b)<m*.92)?null:[x,z,Math.min(1,.42+off*.80)*(1+.30*sin(x*2.1+z*3))*(z>.95?.80:1)]},turf,{colors:GRASS,tall:.150,wide:.0104,cell:.155})
  for(let i=0;i<4600;i++){                                      // and hanging over the rim
    const j=Math.floor(rand(0,N)),k=1.055-.17*rand()**1.5,p=at(j,k).lerp(at(j+1,k),rand()),o=v(p.x,0,p.z/.64).normalize(),low=k<1?0:(k-1)*4.4+.03
    blade(s,v(p.x,turf(p.x,p.z)-.04-low,p.z),rand(.10,.25),Math.atan2(o.z,o.x)+rand(-1.1,1.1),rand(.25,.75),.0155,ramp(GRASS,.10+.50*near(p.x*1.1,p.z*1.1)+rand(-.12,.30)),v(o.x*.8,.62-low,o.z*.8).normalize(),.7,mix(1,.66,low*3),0,rand(.35,.75))
  }
  for(let i=0;i<230;i++){                                       // flowers keep to their own patches
    const [x,z]=inside();if(Math.hypot(x,z)<.42||sin(x*2.3+1)*cos(z*2.9)+rand(-.5,.7)<0)continue
    const kind=sin(x*1.3-z*1.9)>.25?1:0
    flower(s,v(x,turf(x,z),z),rand(.13,.25),rand(.024,.036),kind?pick([0xffe27a,0xffd24a]):pick([0xffffff,0xfffbe8,0xfff6e0]),{dark:kind})
  }
  for(const [x,z,m] of ROCKS){boulder(s,v(x,turf(x,z)+m*.20,z),m);for(let k=0;k<26;k++){const a=rand(0,tau),r=m*rand(.92,1.25);blade(s,v(x+cos(a)*r,turf(x,z)-.02,z+sin(a)*r),rand(.09,.17),a+rand(-.6,.6),rand(.15,.5),.012,rgb(0x6c9a37,rand(.7,1.3)))}}
  s.mesh(g,materials.base)
  return g
}
// A boulder split along flat faces: worn edges, a few cracks, lichen, moss where it catches the rain.
function boulder(s,at,r){
  const g=new T.IcosahedronGeometry(1,r>.22?13:7).attributes.position,turn=rand(0,9),cuts=Array.from({length:13},(_,i)=>[v(rand(-1,1),i<3?rand(.5,1):rand(-.4,.7),rand(-1,1)).normalize(),rand(.60,.86)])
  const wave=(p,k)=>sin(p.x*k+turn+1.3*sin(p.y*k*.7))*sin(p.y*k*.9-turn+sin(p.z*k*.8))*cos(p.z*k+turn*2)
  const bump=d=>{const p=d.clone().multiplyScalar(1+.05*wave(d,2.6));for(const [n,o] of cuts){const e=p.dot(n)-o;if(e>0)p.addScaledVector(n,-e*.95)}
    const crack=Math.max(0,1-Math.abs(p.x*.8+p.y*.5-p.z*.4+.10*sin(p.y*7+turn)-.12)*26);return p.multiplyScalar(1+.012*wave(d,9)-.045*crack).multiply(SQUAT).multiplyScalar(r)}
  const a=v(),x=v(),z=v()
  for(let i=0;i<g.count;i++){
    a.fromBufferAttribute(g,i).normalize();x.set(a.z,0,-a.x);if(x.lengthSq()<1e-4)x.set(1,0,0);x.normalize();z.crossVectors(a,x)
    const face=e=>{const p=bump(a),n=bump(a.clone().addScaledVector(z,e).normalize()).sub(p).cross(bump(a.clone().addScaledVector(x,e).normalize()).sub(p)).normalize();return n.dot(a)<0?n.negate():n}
    const p=bump(a),n=face(.018),wide=face(.14),edge=mix(0,1,(n.dot(a)-wide.dot(a))*5),dent=mix(0,1,(wide.dot(a)-n.dot(a))*5),spots=mix(0,1,(wave(a,11)-.42)*6),wet=mix(0,1,(n.y-.62)*3+.9*wave(a,4)+.1)
    const c=rgb(0x8d9aa0).lerp(rgb(0x51636f),mix(0,.85,.55-.8*n.y)).multiplyScalar(1+.16*wave(a,17)+.10*wave(a,6)).lerp(rgb(0xc9cfc6),spots*.45).lerp(rgb(0x739338),wet*.75).lerp(rgb(0xe6e8dc),edge*.55).multiplyScalar(1-.45*dent)
    s.vertex(p.add(at),n,c)
  }
}
const SQUAT=v(1.08,.80,1)
// Rocks far off in the haze. They take the colour of the sky right behind them, so nothing turns into a cut-out.
export function farPaint(sky,wind,sheet){
  const m=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:4,specular:0x050505,fog:false}),span={value:new T.Vector2(20,110)}
  m.userData.span=span;m.customProgramCacheKey=()=>'lejos'
  const uniforms={uZenith:sky.uZenith,uHorizon:sky.uHorizon,uHaze:sky.uHaze,uSpan:span},head='varying vec3 vFar;uniform vec3 uZenith,uHorizon,uHaze;uniform vec2 uSpan;\n'
  const haze=`
      float far=length(vFar),up=vFar.y/far;vec3 air=mix(uHorizon,uZenith,1.-exp(-max(0.,up+.015)*3.4));air=mix(air,uHaze,smoothstep(.10,-.05,up));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,air,(.06+.94*smoothstep(uSpan.x,uSpan.y,far))*mix(.30,1.,smoothstep(-.42,-.04,up)));`
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader='varying vec3 vFar;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvFar=(modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;')
    s.fragmentShader=head+s.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n'+haze)
  }
  m.userData.plant=garden({wind,sheet,far:{uniforms,head,haze}})
  return m
}
// One merged mesh per band of height, so most of the column is never drawn. `spots` places them by hand instead.
export function islets(parent,material,{top,bottom,count,bands,clear,size=1,spots=null}){
  seed(551);const plot=s=>{const g=group(parent);s.mesh(g,material,false).receiveShadow=false;return g}
  if(spots){const s=new Sculpture();for(const [c,k,kind,turn] of spots)rockIsland(s,c,k,kind,turn);return [plot(s)]}
  const list=Array.from({length:bands},()=>new Sculpture()),H=(top-bottom)/bands
  for(let i=0;i<count;i++){
    const y=top+(bottom-top)*(i+rand(.1,.9))/count,a=i*2.39996+rand(-.3,.3),far=i%3===0?rand(36,58):rand(58,108),c=v(cos(a)*far,y,sin(a)*far)
    if(clear(c))continue
    const s=list[Math.max(0,Math.min(bands-1,Math.floor((top-y)/H)))];rockIsland(s,c,size*(.55+.0125*far)*rand(.72,1.32),i%5,i*1.7)
  }
  return list.filter(s=>s.xyz.length).map(plot)
}
const SPENT=[781,1245,1131,1240,1131]                         // what each kind has always used of the shared run
function rockIsland(s,c,k,kind,turn){skip(SPENT[kind]);apart(Math.round(c.x*7+c.y*13+c.z*17),()=>island(s,c,k,kind,turn))}
function island(s,c,k,kind,turn){
  const at=(x,y,z)=>v(c.x+k*(x*cos(turn)-z*sin(turn)),c.y+k*y,c.z+k*(x*sin(turn)+z*cos(turn)))
  const wide=[1.9,1.15,1.5,1.25,2.3][kind],deep=[1.5,1.05,1.3,1.1,1.25][kind],root=[1.5,4.2,2.5,3.1,1.7][kind],greens=[0x8ca425,0xb3a02c,0x7d9a34,0xa0ad30,0xc7a13a]
  // broken columns of different lengths, longest off to one side
  const n=17;for(let j=0;j<n;j++){const b=j/n*tau,q=j%3===0?.42:rand(.72,1),x=cos(b)*wide*q,z=sin(b)*deep*q,l=root*(q<.6?1.05:rand(.28,.72))*(1+.35*cos(b-.8))
    s.rod(at(x*.62,-l,z*.62),at(x,rand(-.12,.02),z),k*.09,rgb(pick([0x47606e,0x55686c,0x3c5260,0x5e6c66]),rand(.85,1.1)),k*rand(.42,.62),6)}
  for(let j=0;j<11;j++){const b=j/11*tau,q=j%4===0?.35:rand(.7,1.02);const hue=pick(greens),w=k*rand(.46,.70),p=at(cos(b)*wide*q,.06,sin(b)*deep*q);s.mound(p,w,k*rand(.15,.24),w,rgb(hue),rgb(hue,.34),1,.10);if(j%4)shrub(s,p.setY(p.y+k*.10),k*rand(.20,.30),hue)}
  const cream=0xe6cd9a,pale=0xf1dcb0
  if(kind===0){ // a great broken ring
    for(let j=0;j<19;j++){if(j===4||j===5||j===13)continue;const b=j/19*tau,r=1.55;s.box(at(cos(b)*r,1.62+sin(b)*r,0),k*.34,k*.52,k*.42,j%2?cream:pale,[0,-turn,b])}
    s.box(at(-1.1,.22,0),k*.9,k*.4,k*.8,cream,[0,-turn,0]);s.box(at(1.1,.22,0),k*.9,k*.4,k*.8,cream,[0,-turn,0])
  }else if(kind===1){for(let j=0;j<4;j++)cypress(s,at(rand(-.5,.5),0,rand(-.4,.4)).x,c.y+.05*k,at(0,0,rand(-.5,.5)).z,k*rand(1.1,2.3),true)}
  else if(kind===2)tree(s,...at(.1,.08,0),k*2.35,kind===2&&turn%2<1?0:1,true)
  else if(kind===3){s.pillar(at(0,1.35,0),k*.52,k*.74,k*2.7,cream,10);s.pillar(at(0,2.72,0),k*.72,k*.72,k*.16,pale,10);s.pillar(at(0,3.4,0),k*.04,k*.86,k*1.25,0x2f7a68,10);for(let j=0;j<3;j++)cypress(s,at(-.9+j*.2,0,.5).x,c.y,at(0,0,.6).z,k*rand(.8,1.3),true)}
  else{ // two arches left of a longer bridge
    for(let j=0;j<4;j++){s.box(at(-1.8+j*1.2,.62,0),k*.3,k*1.4,k*.5,cream,[0,-turn,0]);if(j<3){s.box(at(-1.2+j*1.2,1.42,0),k*1.5,k*.26,k*.62,pale,[0,-turn,0]);s.box(at(-1.2+j*1.2,1.2,0),k*.5,k*.2,k*.5,cream,[0,-turn,0])}}
    tree(s,...at(1.7,.08,.5),k*1.45,0,true)
  }
}
