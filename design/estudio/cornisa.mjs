// The ledge at the start, and the small rocks that give the air its depth.
import * as T from 'three'
import {Sculpture,group,v,rand,pick,seed,sin,cos,PI,tau,tree,cypress,rgb,gold} from './taller.mjs'
const rock=[0x34566b,0x2b4a60,0x3f6174,0x4a6470,0x284357],moss=[0x5f8a35,0x6f9a3c,0x587f33,0x7fa544,0x64903a],blade=[0x86ad45,0x9dbf55,0x6a9238,0xb6c95f,0x7a9f3b]

// Height of the turf, so feet, stones and grass agree on where the ground is.
export const turf=(x,z)=>.10*sin(x*1.4+.5)*cos(z*1.7)+.035*sin(x*3.7+z*2.9)-.05*Math.max(0,Math.hypot(x,z/.8)-1.9)**2
export function ledge(parent,materials){
  seed(77)
  const g=group(parent),s=new Sculpture(),N=30,R=[]
  for(let i=0;i<N;i++){const a=i/N*tau;R.push(2.45+.34*sin(a*2.3+.7)+.22*sin(a*5.1)+rand(-.12,.14))}
  const at=(i,k)=>{const j=(i+N)%N,a=j/N*tau,q=R[j]*k;return v(cos(a)*q,0,sin(a)*q*.8)}
  // a smooth crown of turf that rolls over the edge
  const rings=[0,.2,.4,.6,.78,.92,1,1.05],top=rings.map((k,j)=>Array.from({length:N},(_,i)=>{const p=at(i,k);p.y=turf(p.x,p.z)-(j===6?.07:j===7?.24:0);return p}))
  const shade=p=>rgb(0x6f9a3c).lerp(rgb(0x9fbb4c),.5+.5*sin(p.x*2.7+p.z*1.9)).lerp(rgb(0x4f7a34),.35+.35*sin(p.x*5.3-p.z*4.1))
  const soft=(a,b,c)=>{const n=v().subVectors(b,a).cross(v().subVectors(c,a)).normalize();if(n.y<0)n.negate();for(const p of [a,b,c]){const e=.06,m=v(turf(p.x-e,p.z)-turf(p.x+e,p.z),2*e,turf(p.x,p.z-e)-turf(p.x,p.z+e)).normalize();s.vertex(p,Math.hypot(p.x,p.z/.8)>2.2?m.lerp(n,.6).normalize():m,shade(p))}}
  for(let j=1;j<rings.length;j++)for(let i=0;i<N;i++){const n=(i+1)%N;soft(top[j-1][i],top[j][n],top[j][i]);if(j>1)soft(top[j-1][i],top[j-1][n],top[j][n])}
  // hanging columns of rock, like the islands
  for(let ring=0;ring<3;ring++){
    const count=[27,18,9][ring]
    for(let i=0;i<count;i++){
      const a=i/count*tau+ring*.4,q=R[Math.floor(a/tau*N)%N]*[.93,.64,.34][ring],x=cos(a)*q,z=sin(a)*q*.8,w=rand(.24,.42),len=[rand(.7,1.9),rand(1.7,2.9),rand(2.8,4.1)][ring]
      s.rod(v(x*.72,-len-.2,z*.72),v(x,turf(x,z)-.30,z),w*.34,rgb(pick(rock),1.05-ring*.12),w*1.05,6)
      if(ring===0&&i%2===0&&!(z>.9&&x>-.6)){const out=v(cos(a)*q*1.05,-.10,sin(a)*q*.85);for(let k=0;k<4;k++)s.gem(v(out.x+rand(-.24,.24),out.y+rand(-.1,.05),out.z+rand(-.24,.24)),rand(.12,.26),rand(.05,.12),rand(.12,.26),pick(moss),[rand(-.3,.3),rand(0,3),rand(-.3,.3)],0,.2)
        for(let k=1,n=Math.floor(rand(4,11));k<n;k++)s.gem(v(out.x*1.03+.03*sin(k),out.y-k*.12,out.z*1.03),.07*(1-k/n*.6),.1,.07,rgb(pick([0x5b8436,0x7da03d,0x466c30]),rand(.7,1.05)))}
    }
  }
  s.pillar(v(0,-1.3,0),1.9,.5,2.3,0x2c4658,11)
  // grass, thicker towards the edge and parted where the traveller stands
  for(let i=0;i<6200;i++){
    const a=rand(0,tau),q=R[Math.floor(a/tau*N)%N]*1.03*Math.sqrt(rand()),x=cos(a)*q,z=sin(a)*q*.8,near=Math.hypot(x-.05,z+.1)
    if(near<.24)continue
    const h=rand(.06,.19)*(1+.55*sin(x*2.1+z*3))*Math.min(1,near*1.25)*(z<-.4?.62:1),o=rand(0,tau),w=rand(.008,.015),y=turf(x,z)-.015,lean=h*rand(.15,.7),d=o+PI/2+rand(-.4,.4)
    const b0=v(x-w*cos(o),y,z-w*sin(o)),b1=v(x+w*cos(o),y,z+w*sin(o)),mid=.5,m0=v(x-w*.7*cos(o)+lean*.3*cos(d),y+h*.55,z-w*.7*sin(o)+lean*.3*sin(d)),m1=v(x+w*.7*cos(o)+lean*.3*cos(d),y+h*.55,z+w*.7*sin(o)+lean*.3*sin(d)),t=v(x+lean*cos(d),y+h,z+lean*sin(d))
    const c=pick(blade),up=v(cos(d)*.35,1,sin(d)*.35).normalize(),put=(p,k)=>s.vertex(p,up,rgb(c,k))
    for(const [p,k] of [[b0,.5],[b1,.5],[m1,.92],[b0,.5],[m1,.92],[m0,.92],[m0,.92],[m1,.92],[t,1.28]])put(p,k)
  }
  for(let i=0;i<150;i++){
    const a=rand(0,tau),q=2.3*Math.sqrt(rand()),x=cos(a)*q,z=sin(a)*q*.8;if(Math.hypot(x,z)<.4)continue
    const y=turf(x,z)+rand(.09,.21),m=rand(.018,.032),c=pick([0xfffbe8,0xffffff,0xffe27a,0xfff3c4]);s.rod(v(x,y-.14,z),v(x,y,z),.0045,0x5f8a3a,.0045,3)
    for(let k=0;k<5;k++){const o=k/5*tau+i;s.tri(v(x,y,z),v(x+cos(o)*m,y+.012,z+sin(o)*m),v(x+cos(o+1)*m,y+.012,z+sin(o+1)*m),c)}
    s.gem(v(x,y+.008,z),m*.36,m*.3,m*.36,0xf3b02c)
  }
  for(const [x,z,m] of [[1.35,.62,.27],[1.72,.28,.16],[-1.3,-.92,.2],[-1.75,.35,.31],[-1.45,.62,.15],[.62,-1.42,.17]])s.gem(v(x,turf(x,z)+m*.22,z),m,m*.72,m*.86,pick([0x8a9aa0,0x9eaeb2,0x748891]),[rand(-.3,.3),rand(0,3),0],1,.14)
  s.mesh(g,materials.base)
  return g
}
// Rocks far off in the haze. They take the colour of the sky right behind them, so nothing turns into a cut-out.
export function farPaint(sky){
  const m=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:4,specular:0x050505,fog:false}),span={value:new T.Vector2(20,110)}
  m.userData.span=span;m.customProgramCacheKey=()=>'lejos'
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uZenith:sky.uZenith,uHorizon:sky.uHorizon,uHaze:sky.uHaze,uSpan:span})
    s.vertexShader='varying vec3 vFar;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvFar=(modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;')
    s.fragmentShader='varying vec3 vFar;uniform vec3 uZenith,uHorizon,uHaze;uniform vec2 uSpan;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      #include <opaque_fragment>
      float far=length(vFar),up=vFar.y/far;vec3 air=mix(uHorizon,uZenith,1.-exp(-max(0.,up+.015)*3.4));air=mix(air,uHaze,smoothstep(.10,-.05,up));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,air,(.06+.94*smoothstep(uSpan.x,uSpan.y,far))*mix(.30,1.,smoothstep(-.42,-.04,up)));`)
  }
  return m
}
// One merged mesh per band of height, so most of the column is never drawn. `spots` places them by hand instead.
export function islets(parent,material,{top,bottom,count,bands,clear,size=1,spots=null}){
  seed(551)
  if(spots){const s=new Sculpture();for(const [c,k,kind,turn] of spots)rockIsland(s,c,k,kind,turn);const m=s.mesh(parent,material,false);m.receiveShadow=false;return [m]}
  const list=Array.from({length:bands},()=>new Sculpture()),H=(top-bottom)/bands
  for(let i=0;i<count;i++){
    const y=top+(bottom-top)*(i+rand(.1,.9))/count,a=i*2.39996+rand(-.3,.3),far=i%3===0?rand(36,58):rand(58,108),c=v(cos(a)*far,y,sin(a)*far)
    if(clear(c))continue
    const s=list[Math.max(0,Math.min(bands-1,Math.floor((top-y)/H)))];rockIsland(s,c,size*(.55+.0125*far)*rand(.72,1.32),i%5,i*1.7)
  }
  return list.map(s=>{if(!s.xyz.length)return null;const m=s.mesh(parent,material,false);m.receiveShadow=false;return m}).filter(Boolean)
}
function rockIsland(s,c,k,kind,turn){
  const at=(x,y,z)=>v(c.x+k*(x*cos(turn)-z*sin(turn)),c.y+k*y,c.z+k*(x*sin(turn)+z*cos(turn)))
  const wide=[1.9,1.15,1.5,1.25,2.3][kind],deep=[1.5,1.05,1.3,1.1,1.25][kind],root=[1.5,4.2,2.5,3.1,1.7][kind],greens=[0x8ca425,0xb3a02c,0x7d9a34,0xa0ad30,0xc7a13a]
  // broken columns of different lengths, longest off to one side
  const n=17;for(let j=0;j<n;j++){const b=j/n*tau,q=j%3===0?.42:rand(.72,1),x=cos(b)*wide*q,z=sin(b)*deep*q,l=root*(q<.6?1.05:rand(.28,.72))*(1+.35*cos(b-.8))
    s.rod(at(x*.62,-l,z*.62),at(x,rand(-.12,.02),z),k*.09,rgb(pick([0x47606e,0x55686c,0x3c5260,0x5e6c66]),rand(.85,1.1)),k*rand(.42,.62),6)}
  for(let j=0;j<11;j++){const b=j/11*tau,q=j%4===0?.35:rand(.7,1.02);s.gem(at(cos(b)*wide*q,.06,sin(b)*deep*q),k*rand(.44,.72),k*rand(.13,.24),k*rand(.44,.72),pick(greens),[0,rand(0,3),0],0,.14)}
  const cream=0xe6cd9a,pale=0xf1dcb0
  if(kind===0){ // a great broken ring
    for(let j=0;j<19;j++){if(j===4||j===5||j===13)continue;const b=j/19*tau,r=1.55;s.box(at(cos(b)*r,1.62+sin(b)*r,0),k*.34,k*.52,k*.42,j%2?cream:pale,[0,-turn,b])}
    s.box(at(-1.1,.22,0),k*.9,k*.4,k*.8,cream,[0,-turn,0]);s.box(at(1.1,.22,0),k*.9,k*.4,k*.8,cream,[0,-turn,0])
  }else if(kind===1){for(let j=0;j<4;j++)cypress(s,at(rand(-.5,.5),0,rand(-.4,.4)).x,c.y+.05*k,at(0,0,rand(-.5,.5)).z,k*rand(1.1,2.3))}
  else if(kind===2)goldTree(s,at(.1,.1,0),k*1.25)
  else if(kind===3){s.pillar(at(0,1.35,0),k*.52,k*.74,k*2.7,cream,10);s.pillar(at(0,2.72,0),k*.72,k*.72,k*.16,pale,10);s.pillar(at(0,3.4,0),k*.04,k*.86,k*1.25,0x2f7a68,10);for(let j=0;j<3;j++)cypress(s,at(-.9+j*.2,0,.5).x,c.y,at(0,0,.6).z,k*rand(.8,1.3))}
  else{ // two arches left of a longer bridge
    for(let j=0;j<4;j++){s.box(at(-1.8+j*1.2,.62,0),k*.3,k*1.4,k*.5,cream,[0,-turn,0]);if(j<3){s.box(at(-1.2+j*1.2,1.42,0),k*1.5,k*.26,k*.62,pale,[0,-turn,0]);s.box(at(-1.2+j*1.2,1.2,0),k*.5,k*.2,k*.5,cream,[0,-turn,0])}}
    goldTree(s,at(1.7,.1,.5),k*.7)
  }
}
function goldTree(s,c,k){
  s.rod(c,v(c.x+.12*k,c.y+1.2*k,c.z),.17*k,0x653922,.08*k,6);for(const q of [-1,1])s.rod(v(c.x+.06*k,c.y+.7*k,c.z),v(c.x+q*.6*k,c.y+1.5*k,c.z+.2*q*k),.08*k,0x653922,.04*k,5)
  for(let j=0;j<13;j++){const a=j*2.4,q=.18*Math.sqrt(j)*k;s.gem(v(c.x+cos(a)*q*1.35,c.y+(1.42+.36*Math.sqrt(Math.max(0,1-(q/(.72*k))**2)))*k,c.z+sin(a)*q),.36*k,.27*k,.36*k,pick([0xffb20d,0xffce22,0xf49616,0xff8815,0xffdf52]),[rand(0,1),a,0],0,.2)}
}
