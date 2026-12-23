// Everything that grows. Trees and vines are sprays of real leaves (follaje/hojas.py draws them) laid over
// round clumps and lit as if they were those clumps, so a crown is soft instead of noisy. Grass is one bent
// blade at a time, in tufts that share height, lean and colour. All of it is instanced: a few draws per island.
import * as T from 'three'
import {v,rgb,rand,skip,apart,sin,cos,PI,tau} from './taller.mjs'
const {min,max,abs,round,sqrt,hypot,exp}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const UP=v(0,1,0)
let thick=1                                                     // how dense the grass is: phones get fewer, wider blades
export const lush=q=>{thick=q}

// ---------------------------------------------------------------- the five things a plant is made of
const flat=(xyz,index)=>{const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(xyz),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(xyz.length).map((_,i)=>i%3===2?1:0),3));g.setIndex(index);return g}
const strip=(rows,cols)=>{                                      // x across from -1 to 1, y along from 0 to 1
  const p=[],i=[];rows.forEach(y=>cols.forEach(x=>p.push(x,y,0)))
  for(let r=0;r<rows.length-1;r++)for(let c=0;c<cols.length-1;c++){const a=r*cols.length+c,b=a+cols.length;i.push(a,a+1,b+1,a,b+1,b)}
  return [p,i]
}
const SHAPES={
  spray:()=>flat([-.5,-.5,-.17,.5,-.5,-.17,.5,.5,-.17,-.5,.5,-.17,0,0,.10],[0,1,4,1,2,4,2,3,4,3,0,4]),
  strand:()=>flat(...strip([0,.22,.45,.7,1],[-1,1])),
  blade:()=>flat([-1,0,0,1,0,0,-1,.36,0,1,.36,0,-1,.70,0,1,.70,0,0,1,0],[0,1,3,0,3,2,2,3,5,2,5,4,4,5,6]),
  leaf:()=>flat(...strip([0,.12,.32,.56,.80,1],[-1,0,1])),
  bloom:()=>{const p=[0,0,.30],i=[],n=8,at=(a,r,z)=>p.push(cos(a)*r,sin(a)*r,z)
    for(let k=0;k<n;k++){const a=k/n*tau,o=p.length/3;at(a,.20,.06);at(a-.30,.72,.13);at(a+.30,.72,.13);at(a,1,.05);i.push(o,o+1,o+2,o+1,o+3,o+2)}
    const o=p.length/3;for(let k=0;k<6;k++)at(k/6*tau,.30,.13);for(let k=0;k<6;k++)i.push(0,o+k,o+(k+1)%6)
    return flat(p,i)}
}
// where a plant is, which way it faces, the round shape it belongs to, its colour, and what is particular to its kind
const FIELDS=[['iAt',4,Float32Array,0],['iFace',4,Int8Array,127],['iDome',4,Int8Array,127],['iTint',4,Uint8Array,255],['iKind',4,Int8Array,0]]
const put=(s,kind,at,size,face,spin,dome,sway,tint,shade,a=0,b=0,c=0,d=0)=>{
  const list=((s.plants??={})[kind]??=[])
  list.push(at.x,at.y,at.z,size,face.x,face.y,face.z,spin/PI,dome.x,dome.y,dome.z,sway,sqrt(tint.r),sqrt(tint.g),sqrt(tint.b),shade,a,b,c,d)
}
const wrap=a=>((a+PI)%tau+tau)%tau-PI

// ---------------------------------------------------------------- how they are drawn
const vertexHead=kind=>`
  attribute vec4 iAt,iFace,iDome,iTint,iKind;uniform float windTime;uniform vec4 uFeet;
  varying vec4 vTint;varying vec4 vPlant;varying vec3 vAcross,vAlong;
  mat3 stand(vec3 n,float spin){vec3 a=normalize(abs(n.y)<.95?cross(vec3(0.,1.,0.),n):vec3(1.,0.,0.)),b=cross(n,a);float c=cos(spin),s=sin(spin);return mat3(a*c+b*s,b*c-a*s,n);}
  float gustAt(vec3 p){return sin(1.7*windTime-1.1*p.x-.7*p.z)+.5*sin(3.1*windTime-2.3*p.z+1.7*p.x+p.y);}
  void sprout(out vec3 p,out vec3 n){
    vTint=vec4(iTint.rgb*iTint.rgb,iTint.a);vec3 q=position;float gust=gustAt(iAt.xyz);
    ${{
    spray:`mat3 m=stand(normalize(iFace.xyz),iFace.w*3.141593+.09*iDome.w*sin(windTime*2.7+iAt.x*9.+iAt.y*7.));
      p=iAt.xyz+m*q*iAt.w;p+=iDome.w*vec3(.034*gust,.010*sin(windTime*2.1+iAt.x*5.),.018*gust);
      n=normalize(iDome.xyz);vAcross=m[0];vAlong=m[1];vPlant=vec4(q.xy+.5,iKind.x,1.);`,
    strand:`mat3 m=stand(normalize(iFace.xyz),iFace.w*3.141593);float a=iKind.z*.025,y=q.y,l=abs(a)<.02?y:sin(a*y)/a,o=abs(a)<.02?0.:(1.-cos(a*y))/a;
      p=iAt.xyz+iAt.w*(m[1]*l+m[2]*(o-.05*abs(q.x))+m[0]*q.x*iKind.y*.005);
      p+=y*y*iDome.w*iAt.w*(m[0]*.10*gust+m[2]*.05*sin(windTime*1.9+iAt.x*4.));
      n=normalize(iDome.xyz);vAcross=m[0];vAlong=m[1];vPlant=vec4(q.x*.5+.5,iKind.w>0.?1.-y:y,iKind.x,1.);`,
    blade:`float t=q.y,h=iAt.w,lean=length(iFace.xz);vec3 f=vec3(iFace.x,0.,iFace.z)/max(lean,.001),side=vec3(f.z,0.,-f.x),g=normalize(iDome.xyz);
      float push=.5+.5*gust,bend=lean*1.1+iDome.w*(.13*gust+.10*sin(windTime*5.3+iAt.x*17.+iAt.z*13.));
      vec3 away=vec3(iAt.x-uFeet.x,0.,iAt.z-uFeet.z);float near=1.-smoothstep(.10,.42,length(away));
      vec3 tip=f*bend+vec3(.16*iDome.w*gust,-1.3*iFace.y,.09*iDome.w*gust)+normalize(away+1e-4)*near*uFeet.w;
      p=iAt.xyz+h*(g*(t-.34*dot(tip,tip)*t*t)+tip*t*t);
      float wide=iKind.y*.0008*(iKind.x>.5?1.:1.-t*t*(.55+.45*t));
      vec3 eye=(modelMatrix*vec4(p,1.)).xyz-cameraPosition;float far=length(eye);
      side=normalize(mix(side,normalize(cross(eye,g)+1e-4)*sign(dot(cross(eye,g),side)+1e-4),.55));   // no blade is seen edge on
      p+=side*q.x*max(wide,(1.-t)*far*.00062);
      n=normalize(g*1.1+f*.34*(1.-t)+side*q.x*.42);vPlant=vec4(t,q.x,push,iKind.x);vAcross=side;vAlong=g;`,
    leaf:`mat3 m=stand(normalize(iFace.xyz),iFace.w*3.141593);float t=q.y,a=iKind.z*.025,l=abs(a)<.02?t:sin(a*t)/a,o=abs(a)<.02?0.:(1.-cos(a*t))/a;
      float wide=iKind.y*.005*1.9*pow(t+.02,.55)*pow(1.-t,.70);
      p=iAt.xyz+iAt.w*(m[1]*l-m[2]*(o-.42*abs(q.x)*wide)+m[0]*q.x*wide);p+=t*t*iDome.w*iAt.w*(m[0]*.09*gust+m[2]*.07*sin(windTime*2.3+iAt.x*6.));
      vec3 back=m[2]*cos(a*t)+m[1]*sin(a*t);n=normalize(back-m[0]*q.x*.45);vPlant=vec4(t,q.x,iKind.x,1.);vAcross=m[0];vAlong=m[1];`,
    bloom:`mat3 m=stand(normalize(iFace.xyz),iFace.w*3.141593);vec3 w=vec3(.16,0.,.09)*iDome.w*gust*iKind.z*.01;
      p=iAt.xyz+m*q*iAt.w+w;n=normalize(m[2]+m*vec3(q.xy,0.)*.35);vPlant=vec4(length(q.xy),0.,iKind.x,1.);vAcross=m[0];vAlong=m[1];`
    }[kind]}
  }
`
const sheetAt=`uniform sampler2D sheet;
  vec2 cellAt(vec2 p,float cell){cell=floor(cell+.5);return (vec2(mod(cell,4.),floor(cell*.25))+vec2(p.x,1.-p.y)*.984+.008)*.25;}
  float coverAt(vec2 p,float cell){return texture2D(sheet,cellAt(p,cell)+vec2(0.,.5)).r;}
`
const textured=k=>k==='spray'||k==='strand'
// soft light on the clump, then what comes through the leaves when you look towards the sun
const leafLight=T.ShaderChunk.lights_lambert_pars_fragment.replace(/float dotNL[^;]*;/,`
    float raw=dot(geometryNormal,directLight.direction);
    float dotNL=.72*smoothstep(-.42,.88,raw)+.28*smoothstep(.02,.42,raw);
    float through=pow(saturate(dot(geometryViewDir,-directLight.direction)*.62+.38),3.)*(1.-.45*saturate(raw));
    reflectedLight.directDiffuse+=directLight.color*BRDF_Lambert(material.diffuseColor*mix(vec3(1.25,1.12,.42),vec3(1.),.30))*through*THIN*vTint.a;`)
const THIN={spray:'.62',strand:'.30',blade:'.42',leaf:'.45',bloom:'.35'}
const surfaces={
  spray:`vec4 f=texture2D(sheet,cellAt(vPlant.xy,vPlant.z),-.7),e=texture2D(sheet,cellAt(vPlant.xy,vPlant.z)+vec2(0.,.5),-.7);
    float px=length(fwidth(vPlant.xy))*256.,thin=clamp((px-1.5)*.016,0.,.11),w=clamp(fwidth(e.r)*.72,.004,.13),cover=smoothstep(.5-w,.5+w,e.r+thin);
    if(cover<.05)discard;diffuseColor.a=cover;
    diffuseColor.rgb=vTint.rgb*(.40+1.02*f.b)*mix(vec3(1.13,1.03,.84),vec3(.86,.97,1.12),e.b);
    float occ=vTint.a*mix(.62,1.,e.g);`,
  blade:`float t=vPlant.x;diffuseColor.rgb=vTint.rgb*mix(.40,1.16,smoothstep(0.,.92,t))*(1.-.10*abs(vPlant.y));
    diffuseColor.rgb+=vTint.rgb*vec3(.55,.42,.05)*t*t*(.14+.34*vPlant.z*vPlant.z);float occ=vTint.a*mix(.42,1.,smoothstep(0.,.6,t));`,
  leaf:`float t=vPlant.x,rib=exp(-pow(vPlant.y*7.,2.))*(1.-t);diffuseColor.rgb=vTint.rgb*(.74+.36*t)*(1.-.13*abs(vPlant.y))*(1.+.35*rib);float occ=vTint.a*mix(.62,1.,smoothstep(0.,.4,t));`,
  bloom:`float r=vPlant.x,heart=1.-smoothstep(.27,.34,r);diffuseColor.rgb=mix(vTint.rgb*mix(.78,1.05,smoothstep(.2,.95,r)),vPlant.z>.5?vec3(.13,.045,.02):vec3(.93,.47,.035),heart);float occ=vTint.a*mix(.75,1.,r)*(dot(normalize(vNormal),vViewPosition)<0.?.86:1.);`
}
surfaces.strand=surfaces.spray
const facing=k=>textured(k)?`
    vec3 round_=normalize(vNormal),leafN=vec3(f.rg*2.-1.,0.);leafN.z=sqrt(max(.04,1.-dot(leafN.xy,leafN.xy)));
    vec3 a=normalize(vAcross),b=normalize(vAlong),c=normalize(cross(a,b));
    vec3 normal=normalize(mix(round_,normalize(a*leafN.x+b*leafN.y+c*leafN.z*sign(dot(c,round_)+.001)),.46*(1.-smoothstep(3.,14.,px))));vec3 nonPerturbedNormal=normal;`
  :k==='blade'||k==='bloom'?'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;':'vec3 normal=normalize(vNormal);if(dot(normal,vViewPosition)<0.)normal=-normal;vec3 nonPerturbedNormal=normal;'

/** Returns the function a Sculpture calls to plant what was put in it. `far` takes the haze of the distant rocks. */
export function garden({wind,sheet,far=null}){
  const feet={value:new T.Vector4(0,-99,0,0)},made={},grass=[];let share=1
  const uniforms={windTime:wind,sheet:{value:sheet},uFeet:feet}
  function material(kind){
    if(made[kind])return made[kind]
    const m=new T.MeshLambertMaterial({side:T.DoubleSide,fog:!far});m.alphaToCoverage=textured(kind);m.forceSinglePass=true
    m.customProgramCacheKey=()=>'planta-'+kind+(far?'-lejos':'')
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms,far?.uniforms)
      s.vertexShader=vertexHead(kind)+s.vertexShader
        .replace('#include <beginnormal_vertex>','vec3 grown,objectNormal;sprout(grown,objectNormal);vAcross=normalize(normalMatrix*vAcross);vAlong=normalize(normalMatrix*vAlong);')
        .replace('#include <begin_vertex>','vec3 transformed=grown;'+(far?'vFar=(modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;':''))
        // shadows are looked up a little towards the open, so a clump is darkened by its neighbours and not by its own leaves
        .replace('#include <shadowmap_vertex>',`#ifdef USE_SHADOWMAP\nworldPosition.xyz+=normalize(mat3(modelMatrix)*objectNormal)*${textured(kind)?'.16':kind==='blade'?'.05':'.03'};\n#endif\n#include <shadowmap_vertex>`)
      s.fragmentShader='varying vec4 vTint,vPlant;varying vec3 vAcross,vAlong;\n'+(textured(kind)?sheetAt:'')+s.fragmentShader
        .replace('#include <lights_lambert_pars_fragment>',leafLight.replace('THIN',THIN[kind]))
        .replace('#include <color_fragment>',surfaces[kind]).replace('#include <normal_fragment_begin>',facing(kind))
        .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=mix(.34,1.12,occ);reflectedLight.directDiffuse*=mix(.40,1.06,occ);')
      if(far){
        s.vertexShader='varying vec3 vFar;\n'+s.vertexShader
        s.fragmentShader=far.head+s.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n'+far.haze)
      }
    }
    let depth=null
    if(kind!=='blade'&&kind!=='bloom'){
      depth=new T.MeshDepthMaterial({side:T.DoubleSide});depth.customProgramCacheKey=()=>'sombra-'+kind
      depth.onBeforeCompile=s=>{
        Object.assign(s.uniforms,uniforms)
        s.vertexShader=vertexHead(kind)+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed,unused;sprout(transformed,unused);')
        if(textured(kind))s.fragmentShader='varying vec4 vPlant;\n'+sheetAt+s.fragmentShader.replace('#include <map_fragment>','if(coverAt(vPlant.xy,vPlant.z)<.47)discard;')
      }
    }
    return made[kind]={m,depth}
  }
  const plant=(plants,parent,cast=true)=>{
    for(const kind in plants){
      const list=plants[kind],n=list.length/20,g=SHAPES[kind](),{m,depth}=material(kind)
      let o=0,reach=0;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
      for(const [name,size,Kind,unit] of FIELDS){
        const a=new Kind(n*size);for(let i=0;i<n;i++)for(let k=0;k<size;k++){const x=list[i*20+o+k];a[i*size+k]=unit?round(clamp(x,Kind===Uint8Array?0:-1,1)*unit):x}
        g.setAttribute(name,new T.InstancedBufferAttribute(a,size,!!unit));o+=size
      }
      for(let i=0;i<n;i++){for(let k=0;k<3;k++){const x=list[i*20+k];lo[k]=min(lo[k],x);hi[k]=max(hi[k],x)}reach=max(reach,list[i*20+3])}
      const c=v(...lo).lerp(v(...hi),.5);g.boundingSphere=new T.Sphere(c,c.distanceTo(v(...hi))+reach);g.instanceCount=n
      if(kind==='blade'){grass.push([g,n]);g.instanceCount=round(n*share)}
      const mesh=new T.Mesh(g,m);mesh.receiveShadow=!far;mesh.castShadow=cast&&!far&&!!depth;if(depth)mesh.customDepthMaterial=depth
      parent.add(mesh)
    }
  }
  plant.feet=feet.value
  plant.thin=q=>{share=q;for(const [g,n] of grass)g.instanceCount=round(n*q)}   // blades lie in no order: any share of them is still a meadow
  return plant
}
/** A picture for the scene, for a page or a worker: the leaves, what the traveller wears. */
export function sheet(url,srgb=false){
  const t=new T.Texture();t.anisotropy=4;t.flipY=false;t.minFilter=T.LinearMipmapLinearFilter;if(srgb)t.colorSpace=T.SRGBColorSpace
  t.userData.ready=fetch(url).then(r=>{if(!r.ok)throw new Error(url+' '+r.status);return r.blob()}).then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'})).then(i=>{t.image=i;t.needsUpdate=true})
  return t
}

// ---------------------------------------------------------------- growing things
const ramp=(stops,t)=>{const x=clamp(t)*(stops.length-1),i=min(stops.length-2,Math.floor(x));return rgb(stops[i]).lerp(rgb(stops[i+1]),x-i)}
const fib=(i,n,turn=0)=>{const y=1-2*(i+.5)/n,r=sqrt(max(0,1-y*y)),a=i*2.399963+turn;return v(cos(a)*r,y,sin(a)*r)}
export const near=(x,z)=>.5+.5*sin(x*1.9+1.3*sin(z*1.3))*cos(z*2.1+.8*sin(x*1.7))   // patches of colour a step or two wide

/** A crown: `clumps` are [centre, radius]. Leaves lie on them, darker where two of them meet and underneath. */
function crown(s,clumps,colors,{size,dense=1,cells=[0,1,2],core=true,sway=1,squash=.80}){
  let lo=1e9,hi=-1e9;const mid=v();for(const [c,r] of clumps){lo=min(lo,c.y-r*squash);hi=max(hi,c.y+r*squash);mid.addScaledVector(c,1/clumps.length)}
  mid.y=mix(lo,hi,.34)
  clumps.forEach(([c,r],j)=>{
    if(core)s.mound(c,r*.76,r*.76*squash,r*.76,ramp(colors,.22).multiplyScalar(.62),ramp(colors,0).multiplyScalar(.34),1,.05)
    const n=round(4*PI*r*r*3.5*dense/(size*size)),turn=rand(0,tau)
    for(let i=0;i<n;i++){
      const d=fib(i,n,turn);d.x+=rand(-.16,.16);d.y+=rand(-.16,.16);d.z+=rand(-.16,.16);d.normalize()
      if(d.y<-.72&&rand()<.55)continue
      const loose=i%6===0,k=r*(loose?rand(1.06,1.22):rand(.78,1.05)),p=v(c.x+d.x*k,c.y+d.y*k*squash,c.z+d.z*k)
      let open=1;for(let m=0;m<clumps.length;m++)if(m!==j){const [o,q]=clumps[m],a=hypot((p.x-o.x)/q,(p.y-o.y)/q/squash,(p.z-o.z)/q);open*=mix(.30,1,smooth(.70,1.30,a));if(a<.74)open=0}
      if(open<.05)continue
      const out=p.clone().sub(mid).normalize(),face=v(d.x+rand(-.42,.42),d.y+rand(-.30,.50),d.z+rand(-.42,.42)).normalize(),dome=d.clone().multiplyScalar(.66).addScaledVector(out,.44).addScaledVector(UP,.06).normalize()
      const high=(p.y-lo)/(hi-lo),lit=.52+.48*smooth(-.85,.45,d.y)
      put(s,'spray',p,size*(loose?rand(.62,.86):rand(.80,1.22)),face,rand(-PI,PI),dome,sway*(.35+.65*high),ramp(colors,.10+.62*high+.18*d.y+rand(-.17,.17)),open*lit*(.80+.20*high),cells[Math.floor(rand(0,cells.length))])
    }
  })
}
const AUTUMN=[[0x9c3a0c,0xe06f12,0xfa9d1c,0xffc62e,0xffe05a],[0x6e130c,0xb92f12,0xe4521a,0xf97e24,0xffa63c],[0x24582c,0x3f7f2d,0x6fa32f,0xa6c239,0xd3d95c]]
/** A broad tree `h` high. `kind`: 0 gold, 1 red, 2 green. */
export function tree(s,x,y,z,h,kind=0,far=false){
  if(!far)skip(19130)                                           // what comes after it on the island stays where it was
  apart(round(abs(x)*977+abs(z)*3571+h*131)+kind,()=>{
    const colors=AUTUMN[kind],turn=rand(0,tau),bow=rand(.05,.11)*h,root=v(x,y-.05*h*.4,z),fork=v(x+bow*cos(turn),y+h*.36,z+bow*sin(turn))
    const clumps=[[v(x+rand(-.04,.04)*h,y+h*.80,z+rand(-.04,.04)*h),h*.215]],n=far?4:5
    for(let i=0;i<n;i++){const a=turn+(i+rand(-.16,.16))/n*tau,q=h*rand(.265,.325);clumps.push([v(x+cos(a)*q,y+h*rand(.60,.70),z+sin(a)*q),h*rand(.165,.205)])}
    if(!far)for(let i=0;i<4;i++){const a=turn+.6+(i+rand(-.25,.25))/4*tau,q=h*rand(.33,.41);clumps.push([v(x+cos(a)*q,y+h*rand(.475,.555),z+sin(a)*q),h*rand(.090,.140)])}
    if(!far)for(let i=0;i<3;i++){const a=turn+1.1+(i+rand(-.3,.3))/3*tau,q=h*rand(.14,.24);clumps.push([v(x+cos(a)*q,y+h*rand(.80,.90),z+sin(a)*q),h*rand(.085,.125)])}
    const wood=rgb(0x5d3a26),pale=rgb(0x84583a)
    s.limb([root,v(x-bow*.35*cos(turn),y+h*.17,z-bow*.35*sin(turn)),fork,clumps[0][0]],t=>h*(.048*(1-t)**.8+.010+.050*exp(-t*17)),wood,pale,far?6:11,far?5:14,far?0:.13)
    if(!far)for(let i=0;i<4;i++){const a=turn+i*tau/4+rand(-.4,.4),r=h*rand(.09,.13);s.limb([v(x+cos(a)*r*.12,y+h*.055,z+sin(a)*r*.12),v(x+cos(a)*r*.6,y+h*.014,z+sin(a)*r*.6),v(x+cos(a)*r,y-.035*h,z+sin(a)*r)],t=>h*(.024-.015*t),wood,wood,6,4)}
    clumps.slice(1,n+5).forEach(([c,r],i)=>{const t=i<n?rand(.62,.86):rand(.50,.64),a=root.clone().lerp(fork,t/.86);a.y=y+h*(.13+.27*t);const m=a.clone().lerp(c,.52);m.y-=h*.035;s.limb([a,m,c],q=>h*((i<n?.026:.018)-.016*q),wood,pale,far?4:7,far?2:5)})
    crown(s,clumps,colors,{size:far?h*.33:.24+.085*h,dense:far?.62:1,core:true})
  })
}
/** An Italian cypress: sprays that all climb, laid like feathers round a spindle. */
export function cypress(s,x,y,z,h,far=false){
  if(!far)skip(112)
  apart(round(abs(x)*877+abs(z)*2711+h*173),()=>{
    const wide=t=>h*.098*Math.pow(sin(PI*clamp(.10+t*.90)),.62)*(1-.30*t),lean=rand(-.02,.02)*h,mid=t=>lean*t*t
    s.limb([v(x,y-.04,z),v(x,y+h*.10,z)],()=>h*.016,rgb(0x4a2d1e),rgb(0x4a2d1e),6,1)
    const low=rgb(0x1c4632),high=rgb(0x356f3d),rows=far?5:9
    s.limb(Array.from({length:rows},(_,i)=>v(x+mid(i/(rows-1)),y+h*(.05+.90*i/(rows-1)),z)),t=>max(.004,wide(t)*.70),low,high,far?6:9,rows-1)
    const n=round(far?12:max(22,20*h**.7))
    for(let i=0;i<n;i++){
      const t=((i+.5)/n)**.92*.90,a=i*2.399963+rand(-.3,.3),o=v(cos(a),0,sin(a)),r=wide(t)*rand(.62,.84),L=h*mix(.35,.24,t)*rand(.88,1.14)+(far?0:.05)
      const face=v(o.x,-mix(.20,-.12,t)+rand(-.06,.08),o.z).normalize(),dome=v(o.x,.20+.6*t*t,o.z).normalize()
      put(s,'strand',v(x+mid(t)+o.x*r,y+h*(.01+.76*t),z+o.z*r),L,face,rand(-.13,.13),dome,.10+.35*t,ramp([0x2a5f3d,0x3d7d44,0x5f9a49,0x97bb5a],.12+.46*t+rand(-.1,.30)),mix(.62,1,smooth(.0,.35,t))*rand(.86,1),4,round(mix(62,46,t)),round(mix(3,-9,t)))
    }
  })
}
/** Ivy hanging from `p`. `out` is the way the wall faces. */
export function vine(s,p,out,length,colors=IVY){
  const o=v(out.x,0,out.z).normalize(),side=v(-o.z,0,o.x),n=length>.5?3:2
  for(let j=0;j<n;j++){
    let at=p.clone().addScaledVector(side,(j-(n-1)/2)*rand(.13,.21)).addScaledVector(o,rand(-.03,.03)),left=length*[1,.62,.40][j]*rand(.85,1.1),k=0;const size=rand(.46,.62)
    while(left>.05&&k<8){
      const L=min(size,left+.18)*(1-.04*k),face=v(o.x+rand(-.45,.45),rand(-.05,.25),o.z+rand(-.45,.45)).normalize()
      put(s,'strand',at,L*1.16,face,PI+rand(-.16,.16),v(o.x,.30,o.z).normalize(),.16+.14*k,ramp(colors,.46-.05*k+rand(-.26,.26)),clamp(.95-.05*k)*rand(.82,1),6,52,round(rand(-8,10)),1)
      at=v(at.x+o.x*rand(-.02,.03),at.y-L*.88,at.z+o.z*rand(-.02,.03));left-=L*.88;k++
    }
  }
}
const IVY=[0x1f4f33,0x35703a,0x5b8f3a,0x9ab84a]
/** Grass from the side, for what is too far away to draw blade by blade. */
export const tuft=(s,p,h,dir,normal,color,sway=.8,shade=1,bend=0)=>put(s,'strand',p,h,v(cos(dir),bend?.12:.0,sin(dir)).normalize(),rand(-.12,.12),normal,sway,color,shade,5,rand(48,62),round(bend/.025))
/** A fern: fronds that arch out of one point. */
export function frond(s,p,angle,height,reach,col){
  const u=v(sin(angle),0,cos(angle)),L=hypot(height,reach)*1.12,rise=Math.atan2(height,reach),c=rgb(col),a=1.15
  // the strand starts steep and bends over: its face is the upper side of the frond
  const up=rise+.52,face=v(-u.x*sin(up),cos(up),-u.z*sin(up))
  const spin=(()=>{const n=face.clone().normalize(),x=(abs(n.y)<.95?UP.clone().cross(n):v(1,0,0)).normalize(),y=n.clone().cross(x),want=v(u.x*cos(up),sin(up),u.z*cos(up));return Math.atan2(-want.dot(x),want.dot(y))})()
  put(s,'strand',p,L,face,wrap(spin),v(u.x*.5,.9,u.z*.5).normalize(),.30,c.multiplyScalar(.92),.92,7,56,round(-a/.025))
}
/** One leaf from `base` to `tip`, as wide as you say, bent back at the end. */
export function leaf(s,base,tip,width,angle,color){
  const d=tip.clone().sub(base),L=d.length();if(L<1e-4)return
  d.divideScalar(L);const side=v(cos(angle),0,sin(angle));side.addScaledVector(d,-side.dot(d)).normalize()
  const n=side.clone().cross(d).normalize();if(n.y<0)n.negate()
  const x=(abs(n.y)<.95?UP.clone().cross(n):v(1,0,0)).normalize(),y=n.clone().cross(x)
  put(s,'leaf',base,L*1.05,n,wrap(Math.atan2(-d.dot(x),d.dot(y))),n,.35,rgb(color),1,0,clamp(width/L*100*1.05,4,120),round(.5/.025))
}
/** One blade of grass. */
const blade=(s,p,h,dir,lean,wide,tint,normal=UP,sway=1,shade=1,stiff=0,droop=0)=>put(s,'blade',p,h,v(cos(dir)*lean,droop,sin(dir)*lean),0,normal,sway,tint,shade,stiff,clamp(wide/.0008,1,127))
/** Grass over a piece of ground. `spot` gives a place [x,z,how tall] or nothing, `ground` its height. Tufts agree
    on their lean, height and colour, and neighbouring blades fan out from the middle of the tuft. */
export function meadow(s,count,spot,ground,{colors,tall=.14,wide=.011,cell=.17,sway=1}){
  const n=round(count*thick),fat=1/sqrt(max(.35,thick)),group=(i,j)=>{const h=(a,b)=>{const q=sin(i*127.1*a+j*311.7*b)*43758.5453;return q-Math.floor(q)};return [i+.15+.7*h(1,1),j+.15+.7*h(1.3,.7),h(.6,1.9),h(2.1,.4)]}
  for(let k=0;k<n;k++){
    const q=spot();if(!q)continue
    let [x,z,high]=q,best=9,o=null
    const ci=Math.floor(x/cell),cj=Math.floor(z/cell)
    for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++){const t=group(i,j),d=hypot(t[0]*cell-x,t[1]*cell-z);if(d<best){best=d;o=t}}
    const dx=x-o[0]*cell,dz=z-o[1]*cell,fan=Math.atan2(dz,dx),own=o[2]*tau
    const pull=.18;x-=dx*pull;z-=dz*pull
    const patch=near(x*1.1,z*1.1),h=tall*high*mix(.62,1.38,o[3])*rand(.72,1.22),dir=Math.atan2(sin(fan)*.8+sin(own)*.55,cos(fan)*.8+cos(own)*.55)+rand(-.5,.5)
    const e=.05,g=v(ground(x-e,z)-ground(x+e,z),2*e,ground(x,z-e)-ground(x,z+e)).normalize()
    const c=ramp(colors,.12+.48*patch+.30*o[2]+rand(-.14,.14))
    blade(s,v(x,ground(x,z)-.012,z),h,dir,rand(.18,.62),wide*fat*rand(.75,1.25),c,g,sway,mix(.72,1,smooth(0,.5,high)))
  }
}
/** The same field from further off, a tuft at a time. */
export function sward(s,count,spot,ground,{colors,tall=.3}){
  for(let k=0,n=round(count*mix(.65,1,thick));k<n;k++){
    const q=spot();if(!q)continue
    const [x,z,high]=q,e=.05,g=v(ground(x-e,z)-ground(x+e,z),2*e,ground(x,z-e)-ground(x,z+e)).normalize(),patch=near(x*1.1,z*1.1)
    tuft(s,v(x,ground(x,z)-.03,z),tall*high*rand(.75,1.25)*mix(.85,1.15,patch),rand(-PI,PI),g,ramp(colors,.14+.46*patch+rand(-.16,.30)),.8,rand(.86,1))
  }
}
/** A flower on its stem. */
export function flower(s,p,h,size,color,{stem=0x5b8a34,dark=0,lean=.12}={}){
  const a=rand(0,tau),k=rand(.3,1)*lean,top=v(p.x+cos(a)*k*h*1.1,p.y+h*(1-.34*k*k),p.z+sin(a)*k*h*1.1)
  blade(s,p,h,a,k,.006,rgb(stem),UP,.45,.9,1)
  put(s,'bloom',top,size,v(cos(a)*.5+rand(-.25,.25),1,sin(a)*.5+rand(-.25,.25)).normalize(),rand(-PI,PI),UP,.45,rgb(color,rand(.92,1.04)),1,dark,0,clamp(h*100,1,127))
}
/** A cushion of turf on a rock: rounded earth under tufts of grass that hang over its rim. */
export function cushion(s,c,wide,high,color,{dense=1}={}){
  const top=rgb(color).lerp(rgb(0x6f9a34),color>0xc00000?0:.30),low=top.clone().multiplyScalar(.30).lerp(rgb(0x33362c),.4),colors=[top.clone().multiplyScalar(.52),top.clone().multiplyScalar(.90),top.clone().lerp(rgb(0xdfe37c),.38)]
  s.mound(v(c.x,c.y-high*.12,c.z),wide*.86,high*.86,wide*.86,top.clone().multiplyScalar(.40),low,2,.14)
  const n=round((80*wide*wide+12)*dense*mix(.7,1,thick)),turn=rand(0,tau)
  for(let i=0;i<n;i++){
    const r=sqrt((i+.5)/n)*1.02,a=i*2.399963+turn,x=cos(a)*r,z=sin(a)*r,y=sqrt(max(0,1-min(1,r*r)))*high,edge=smooth(.60,1,r)
    const face=a+(edge>.3?0:rand(-1.6,1.6)),t=.16+.50*near((c.x+x*wide)*1.3,(c.z+z*wide)*1.3)+rand(-.12,.34)
    tuft(s,v(c.x+x*wide*.95,c.y+y*.86-.05-.02*edge,c.z+z*wide*.95),rand(.27,.40),face,v(x*.55,1-.35*edge,z*.55).normalize(),mixed(colors,t),.6,mix(1,.88,edge),edge>.3?1.25*edge+rand(-.2,.35):0)
  }
}
const mixed=(colors,t)=>{const x=clamp(t)*(colors.length-1),i=min(colors.length-2,Math.floor(x));return colors[i].clone().lerp(colors[i+1],x-i)}
/** A low bush of small round leaves. */
export function shrub(s,p,r,color){
  const c=rgb(color).lerp(rgb(0x5f8f35),color>0xc00000?0:.38),hex=k=>c.clone().multiplyScalar(k).getHex(T.LinearSRGBColorSpace)
  const colors=[hex(.30),hex(.62),hex(1),c.clone().lerp(rgb(0xe3e66a),.35).getHex(T.LinearSRGBColorSpace)].map(x=>new T.Color().setHex(x,T.LinearSRGBColorSpace))
  s.mound(p,r*.78,r*.55,r*.78,colors[1].clone().multiplyScalar(.6),colors[0].clone().multiplyScalar(.6),1,.08)
  const size=.13+r*.62,n=max(7,round(4*PI*r*r*2.9/(size*size))),turn=rand(0,tau)
  for(let i=0;i<n;i++){
    const d=fib(i,n,turn);if(d.y<-.55)continue
    const q=v(p.x+d.x*r*1.02,p.y+d.y*r*.66,p.z+d.z*r*1.02),face=v(d.x+rand(-.3,.3),d.y+rand(-.1,.5),d.z+rand(-.3,.3)).normalize()
    put(s,'spray',q,size*rand(.85,1.2),face,rand(-PI,PI),v(d.x,d.y+.18,d.z).normalize(),.22,mixed(colors,.30+.34*d.y+rand(-.12,.30)),.55+.45*smooth(-.6,.4,d.y),3)
  }
}
export {blade,ramp}
