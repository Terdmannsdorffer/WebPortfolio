// The traveller: a skinned figure sculpted by viajero/esculpir.py, posed in code.
// Limbs aim at directions, hair and coat hang from springs, the scarf is a small cloth simulation.
import * as T from 'three'
import names from './viajero/huesos.json'
const {sin,cos,PI,abs,hypot,sqrt,exp}=Math
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const UNIT=1.8,DEG=PI/180

// viajero/pintar.py writes it: numbers as the step from the one before, low bytes first and then the high ones, which zips to a third
function read(buffer){
  const [nv,nt,nb,alone,lone]=new Uint32Array(buffer,0,5),dv=new DataView(buffer),raw=new Uint8Array(buffer),bones=[]
  let o=20
  for(let i=0;i<nb;i++,o+=10)bones.push([dv.getInt16(o,true),...[2,4,6].map(k=>dv.getInt16(o+k,true)/32767*UNIT)])
  const words=n=>{const a=o,b=o+n;o+=2*n;return i=>raw[a+i]|raw[b+i]<<8}
  const steps=()=>{const w=words(nv),out=new Int32Array(nv);let x=0;for(let i=0;i<nv;i++){const z=w(i);out[i]=x+=z>>>1^-(z&1)}return out}
  // boots, gloves and coat tails are stored for one side and drawn on both
  const twin=names.map((n,i)=>{const j=names.indexOf(n.replace(/[LR]$/,c=>c==='L'?'R':'L'));return j<0?i:j}),N=nv*2-alone,M=nt*2-lone
  const index=new Uint16Array(M*3),code=words(nt*3);let high=0
  for(let i=0;i<nt*3;i++){const c=code(i);index[i]=high-c;if(!c)high++}
  for(let i=lone*3,k=nt*3;i<nt*3;i+=3,k+=3){const a=nv-alone;index[k]=index[i]+a;index[k+1]=index[i+2]+a;index[k+2]=index[i+1]+a}
  const [x,y,z,s,t,a,b]=Array.from({length:7},steps),kinds=o,at=o+nv,heavy=at+4*nv
  const position=new Float32Array(N*3),normal=new Float32Array(N*3),uv=new Float32Array(N*2),shade=new Float32Array(N*2),joints=new Uint16Array(N*4),weights=new Float32Array(N*4)
  for(let k=0;k<N;k++){
    const i=k<nv?k:k-nv+alone,side=k<nv?1:-1;let nx=a[i]/511,ny=b[i]/511,left=1
    const nz=1-abs(nx)-abs(ny),f=Math.max(-nz,0);nx+=nx>=0?-f:f;ny+=ny>=0?-f:f;const l=1/hypot(nx,ny,nz)
    position.set([side*x[i]/4096,y[i]/4096,z[i]/4096],k*3);normal.set([side*nx*l,ny*l,nz*l],k*3);uv.set([s[i]/4096,t[i]/4096],k*2);const kind=raw[kinds+i];shade.set([1,kind===7?4:kind===8?0:kind],k*2)
    for(let j=0;j<4;j++){const q=raw[at+j*nv+i],w=j<3?raw[heavy+j*nv+i]/255:left;joints[k*4+j]=side>0?q:twin[q];weights[k*4+j]=w;left-=w}
  }
  const g=new T.BufferGeometry()
  for(const [k,v,n] of [['position',position,3],['normal',normal,3],['uv',uv,2],['shade',shade,2],['skinIndex',joints,4],['skinWeight',weights,4]])g.setAttribute(k,new T.BufferAttribute(v,n))
  g.setIndex(new T.BufferAttribute(index,1));g.computeTangents()
  const across=g.attributes.tangent.array                      // plain things (rims, pencils) lie on a single spot of the sheet: any direction will do
  for(let i=0;i<N;i++)if(!(hypot(across[i*4],across[i*4+1],across[i*4+2])>.5)){const e=v(normal[i*3],normal[i*3+1],normal[i*3+2]),u=v(abs(e.y)<.8?0:1,abs(e.y)<.8?1:0,0).cross(e).normalize();across.set([u.x,u.y,u.z,1],i*4)}
  const solid=[],fine=[],lines=new T.BufferGeometry()             // the glasses and the lashes are drawn apart: too thin to throw a decent shadow
  for(let i=0;i<M*3;i+=3){const a=index[i],k=a<nv?a:a-nv+alone;(raw[kinds+k]>6?fine:solid).push(a,index[i+1],index[i+2])}
  for(const k in g.attributes)lines.setAttribute(k,g.attributes[k])
  g.setIndex(new T.BufferAttribute(new Uint16Array(solid),1));lines.setIndex(new T.BufferAttribute(new Uint16Array(fine),1))
  return {g,lines,bones}
}

// ---------------------------------------------------------------- light: two painted steps, a warm edge to the
// shadow, a rim from the sky behind. Kinds follow esqueleto.py: cloth, skin, hair, leather, metal, silk, eye.
// `folds` is a sheet with the slope of the cloth (red, green) and how open to the sky it is (blue).
// An eye brings places on its iris instead of places on the sheet: the middle at .5, its edge a sixth away. The iris lies
// a little behind the surface, so it slides under it when he looks aside, and two lights sit on top.
const EYE=`
          vec2 at=vec2(vMapUv.x-.5,.5-vMapUv.y)*6.;vec3 toMe=normalize(vViewPosition);
          vec2 lean=vec2(dot(toMe,normalize(vTangent)),-dot(toMe,normalize(vBitangent)))/max(.4,dot(toMe,normalize(vNormal))),within=at-lean*.20,glint=at+lean*.10;
          float far=length(within),turn=atan(within.y,within.x),soft=clamp(.36*length(vec4(dFdx(at),dFdy(at))),.015,.45),ray=.5+.5*sin(turn*19.+2.*sin(turn*5.));
          vec3 iris=mix(vec3(.075,.026,.010),vec3(.46,.155,.034),smoothstep(-.25,1.05,-within.y)*(.70+.30*ray)*smoothstep(.30,.75,far));
          iris=mix(iris,vec3(.012,.0045,.0025),smoothstep(.70,.98,far));iris=mix(iris,vec3(.0035,.0018,.0014),1.-smoothstep(.50-soft,.54+soft,far));
          vec3 white=mix(vec3(.90,.855,.82),vec3(.78,.50,.44),.55*smoothstep(1.05,1.75,abs(at.x)));
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(white,iris,1.-smoothstep(1.-soft,1.+soft,far))*(1.-.50*smoothstep(.35,1.15,at.y)),kEye);
          shine=kEye*max(1.-smoothstep(.27-soft,.27+soft,length(glint-vec2(-.34,.42))),.75-.75*smoothstep(.11-soft,.11+soft,length(glint-vec2(.36,-.42))));`
export function figurePaint({map=null,folds=null,thin=0,knit=false,side=T.FrontSide}={}){
  const u={rim:{value:new T.Color(.4,.55,.8)},rimDir:{value:v(0,.4,-1)},fill:{value:.05},thin:{value:thin},sunView:{value:v(0,1,0)},sunTint:{value:new T.Color(1,1,1)},wire:{value:0}}
  const m=new T.MeshPhongMaterial({vertexColors:!folds,side,map,normalMap:folds,shininess:12,specular:0xffffff})
  m.customProgramCacheKey=()=>'viajero'+(map?1:0)+(thin?1:0)+(folds?1:0)+(knit?1:0)
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uRim:u.rim,uRimDir:u.rimDir,uFill:u.fill,uThin:u.thin,uSunView:u.sunView,uSunTint:u.sunTint,uWire:u.wire})
    s.vertexShader=`attribute vec2 shade;uniform float uWire;varying vec2 vShade;varying vec3 vRaw;${knit?'attribute vec2 weave;varying vec2 vWeave;':''}\n`+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\nvShade=shade;vRaw=position;transformed+=normal*uWire*(1.-step(.5,abs(shade.y-4.)));${knit?'vWeave=weave;':''}`)
    s.fragmentShader=(knit?'varying vec2 vWeave;':'')+'varying vec2 vShade;varying vec3 vRaw;uniform vec3 uRim,uRimDir,uSunView,uSunTint;uniform float uFill,uThin;float kSkin,kMetal,kHair,kEye,kFlesh,shine;\n'+s.fragmentShader
      .replace('#include <lights_phong_pars_fragment>',T.ShaderChunk.lights_phong_pars_fragment
        .replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',`
          float raw=dot(geometryNormal,directLight.direction);
          float dotNL=mix(.58*smoothstep(-.03,.15,raw)+.42*smoothstep(.26,.84,raw),smoothstep(-.30,.95,raw),kFlesh);      // cloth in two steps, skin without any
          float edgeBand=smoothstep(-.22-.20*kFlesh,.02,raw)*(1.-smoothstep(.03,.30+.25*kFlesh,raw));
          reflectedLight.directDiffuse+=edgeBand*directLight.color*BRDF_Lambert(material.diffuseColor)*mix(vec3(.10,.06,.05),vec3(.36,.10,.05),kSkin);`))
      .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace('directionalLightShadow.shadowIntensity','directionalLightShadow.shadowIntensity*(1.-.55*kFlesh)'))
      .replace('#include <color_fragment>',`#include <color_fragment>
          float kind=vShade.y;
          kSkin=1.-step(.5,abs(kind-1.));kHair=1.-step(.5,abs(kind-2.));kMetal=1.-step(.5,abs(kind-4.));kEye=step(5.5,kind);kFlesh=max(kSkin,kEye);shine=0.;
          float grain=sin(vRaw.x*61.+2.*sin(vRaw.y*47.))*sin(vRaw.y*83.+1.7*sin(vRaw.z*59.))+.6*sin(vRaw.z*131.+vRaw.x*97.+3.*sin(vRaw.y*31.));
          float broad=sin(vRaw.x*17.+vRaw.y*11.)*sin(vRaw.z*19.-vRaw.y*13.),occ=vShade.x;
          ${folds?EYE:knit?`vec2 st=vec2(vWeave.x/.0105,vWeave.y/.0085);st.y+=abs(fract(st.x)-.5)*1.1;float seen=1.-smoothstep(.22,.60,max(fwidth(st.x),fwidth(st.y)));      // rows of stitches, gone before they are too small to draw
          diffuseColor.rgb*=1.-.26*seen*(1.-smoothstep(.0,.42,.5-abs(fract(st.x)-.5)))-.13*seen*(.5+.5*cos(6.2832*st.y));`:'diffuseColor.rgb*=1.+(1.-kSkin)*(1.-kMetal)*(.045*grain+.06*broad);'}`)
      .replace('#include <normal_fragment_maps>',folds?`
          vec3 cloth=texture2D(normalMap,vNormalMapUv).xyz;vec2 slope=(cloth.xy*2.-1.)*normalScale*(1.-kEye);occ=mix(cloth.z,1.,kEye);
          normal=normalize(tbn*vec3(slope,sqrt(max(.04,1.-dot(slope,slope)))));`:'')
      .replace('#include <lights_phong_fragment>',`#include <lights_phong_fragment>
          float gloss=kind<.5?.012:kind<1.5?.04:kind<2.5?.035:kind<3.5?.085:kind<4.5?.9:kind<5.5?.05:.04;
          material.specularColor=mix(vec3(gloss),diffuseColor.rgb*1.6+.15,kMetal);
          material.specularShininess=kind<1.5?9.:kind<2.5?20.:kind<3.5?14.:kind<4.5?46.:kind<5.5?10.:70.;`)
      .replace('#include <aomap_fragment>',`
          reflectedLight.indirectDiffuse*=mix(.46,1.,occ)*1.18*mix(vec3(1.),vec3(1.16,.93,.82),kSkin);      // blood warms the shade
          reflectedLight.directDiffuse*=mix(.70,1.,occ);`)
      .replace('#include <opaque_fragment>',`
          vec3 look=normalize(vViewPosition);
          float facing=clamp(dot(normal,look),0.,1.),edge=pow(1.-facing,2.4);
          float behind=smoothstep(-.35,.75,dot(normal,normalize(uRimDir)));
          outgoingLight+=edge*uRim*(.22+.78*behind)*mix(.35,1.,occ)*(1.-.55*kMetal)*(1.-.45*kHair);
          outgoingLight+=kHair*(uRim*.4+vec3(.10,.055,.03))*.55*pow(clamp(1.-abs(dot(normal,normalize(look+vec3(0.,.9,0.)))-.86)*7.,0.,1.),2.)*occ;
          outgoingLight+=diffuseColor.rgb*(uFill*mix(.5,1.,occ)+.10*kEye)+shine;
          outgoingLight+=uThin*diffuseColor.rgb*uSunTint*(.10+.62*pow(clamp(dot(-normal,uSunView)*.6+.42,0.,1.),1.6));
          #include <opaque_fragment>`)
  }
  m.userData.u=u
  return m
}

// ---------------------------------------------------------------- poses. Limb entries are directions [out, up, front]
// in the chest or hip frame. Angles in degrees. `pitch` tips the whole body forward from standing.
const both=(a,b=a)=>[a,b]
const POSES={
  stand:{pitch:0,ground:1,hips:[0,0,-2.5],spine:[-2,0,2],chest:[-3,4,2],neck:[4,0,0],head:[-4,0,0],
    arm:both([.30,-.94,-.06],[.27,-.95,.05]),fore:both([.20,-.93,.28],[.10,-.90,.40]),palm:both([-.95,-.1,.1]),curl:both(26,34),
    leg:both([.10,-.99,.03],[.17,-.98,-.02]),shin:both([.05,-.99,-.09],[.06,-.99,-.12]),foot:both([.18,-.02,.98],[.34,-.02,.94]),clav:both([0,0])},
  crouch:{pitch:10,ground:1,hips:[16,0,0],spine:[16,0,0],chest:[12,0,0],neck:[-14,0,0],head:[-22,0,0],
    arm:both([.42,-.60,-.68]),fore:both([.24,-.62,-.74]),palm:both([-.8,-.2,-.5]),curl:both(38),
    leg:both([.24,-.56,.80],[.26,-.62,.74]),shin:both([.02,-.80,-.60],[.04,-.76,-.65]),foot:both([.24,-.10,.97]),clav:both([-6,-14])},
  leap:{pitch:34,ground:0,hips:[-6,0,0],spine:[-10,4,0],chest:[-12,6,0],neck:[-10,0,0],head:[-16,0,0],
    arm:both([.66,.60,.46],[.76,.30,.58]),fore:both([.40,.86,.32],[.52,.62,.58]),palm:both([.1,-.3,.95]),curl:both(8),
    leg:both([.14,-.72,.68],[.12,-.96,-.26]),shin:both([.04,-.86,-.50],[.06,-.66,-.75]),foot:both([.12,-.72,.68],[.1,-.98,-.16]),clav:both([14,6])},
  spread:{pitch:76,ground:0,hips:[-8,0,0],spine:[-9,0,0],chest:[-13,0,0],neck:[-16,0,0],head:[-22,0,0],
    arm:both([.88,.22,-.42],[.86,.30,-.40]),fore:both([.58,.72,-.38],[.66,.66,-.36]),palm:both([.15,-.25,.95]),curl:both(10,14),
    leg:both([.36,-.88,-.30],[.30,-.92,-.24]),shin:both([.16,-.62,-.77],[.12,-.52,-.85]),foot:both([.10,-.62,-.78]),clav:both([4,-10])},
  dive:{pitch:128,ground:0,hips:[-3,0,0],spine:[-4,0,0],chest:[-7,0,0],neck:[-16,0,0],head:[-24,0,0],
    arm:both([.46,-.84,-.30],[.42,-.87,-.26]),fore:both([.30,-.92,-.26],[.26,-.94,-.22]),palm:both([-.35,.1,-.93]),curl:both(6),
    leg:both([.07,-.99,-.10],[.05,-.99,-.03]),shin:both([.03,-.96,-.28],[.02,-.98,-.18]),foot:both([.04,-.96,-.26]),clav:both([-6,-14])},
  hang:{pitch:7,ground:0,hips:[7,0,0],spine:[-4,0,0],chest:[-6,0,0],neck:[4,0,0],head:[6,0,0],
    arm:both([.55,.84,.05]),fore:both([.25,.96,.13]),palm:both([.05,-.1,.99]),curl:both(84),
    leg:both([.12,-.93,.34],[.10,-.98,.12]),shin:both([.05,-.93,-.36],[.04,-.86,-.50]),foot:both([.10,-.70,.70]),clav:both([20,0])},
  land:{pitch:4,ground:1,hips:[12,0,0],spine:[10,0,0],chest:[6,0,0],neck:[-8,0,0],head:[-14,0,0],
    arm:both([.84,-.36,.22],[.88,-.24,.10]),fore:both([.72,-.18,.62],[.80,.10,.50]),palm:both([-.1,-.98,.1]),curl:both(12),
    leg:both([.28,-.66,.70],[.30,-.74,.58]),shin:both([.02,-.86,-.50],[.04,-.82,-.57]),foot:both([.26,-.06,.97]),clav:both([6,0])},
  // turns round, looks at whoever is watching and lifts a hand
  hello:{pitch:0,ground:1,hips:[0,0,3],spine:[-3,2,-3],chest:[-4,4,-3],neck:[2,7,3],head:[-5,11,5],
    arm:both([.26,-.95,.02],[.74,.52,.30]),fore:both([.16,-.93,.30],[.26,.93,.22]),palm:both([-.95,-.1,.1],[0,.05,1]),curl:both(28,4),
    leg:both([.15,-.98,.02],[.10,-.99,.03]),shin:both([.05,-.99,-.10],[.05,-.99,-.09]),foot:both([.34,-.02,.94],[.18,-.02,.98]),clav:both([0,0],[12,0])}
}
const Q=()=>new T.Quaternion(), eul=(a,b=0,c=0)=>new T.Quaternion().setFromEuler(new T.Euler(a*DEG,b*DEG,c*DEG,'YXZ'))
function basis(dir,n,q){
  const y=dir.clone().normalize(),z=n.clone().addScaledVector(y,-n.dot(y)).normalize(),x=y.clone().cross(z)
  return q.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}
function solve(P,bones,id){
  const out=bones.map(()=>Q()),at=n=>v(...bones[id[n]].slice(1)),inv=Q(),d=v()
  for(const n of ['hips','spine','chest','neck','head'])out[id[n]].copy(eul(...P[n]))
  for(const [i,k] of [[0,'L'],[1,'R']]){
    const s=i?-1:1,dir=([a,b,c])=>v(a*s,b,c).normalize()
    const [lift,fwd]=P.clav[i],cl=eul(0,-s*fwd,s*lift);out[id['clav'+k]].copy(cl)
    const chain=(names,dirs,rest,parent)=>{                      // each bone takes the shortest turn from its parent
      const acc=parent.clone()
      names.forEach((n,j)=>{
        const local=out[id[n]].setFromUnitVectors(rest[j],d.copy(dirs[j]).applyQuaternion(inv.copy(acc).invert()).normalize())
        acc.multiply(local)
      })
      return acc
    }
    const sho=at('arm'+k),elb=at('fore'+k),wri=at('hand'+k),fin=at('fing'+k)
    const r1=elb.clone().sub(sho).normalize(),r2=wri.clone().sub(elb).normalize(),r3=fin.clone().sub(wri).normalize()
    const acc=chain(['arm'+k,'fore'+k],[dir(P.arm[i]),dir(P.fore[i])],[r1,r2],cl)
    const palmRest=v(-.62*s,-.72,-.02),hand=basis(dir(P.fore[i]),dir(P.palm[i]),Q()).multiply(basis(r3,palmRest,Q()).invert())
    // keep the wrist close to what a forearm can do: most of the twist, not all of it
    out[id['hand'+k]].copy(inv.copy(acc).invert().multiply(hand));if(out[id['hand'+k]].w<0)out[id['hand'+k]].set(-out[id['hand'+k]].x,-out[id['hand'+k]].y,-out[id['hand'+k]].z,-out[id['hand'+k]].w)
    out[id['hand'+k]].slerp(Q(),.28)
    const knuckle=r3.clone().cross(palmRest).normalize();out[id['fing'+k]].setFromAxisAngle(knuckle,P.curl[i]*.62*DEG);out[id['tip'+k]].setFromAxisAngle(knuckle,P.curl[i]*.9*DEG)
    const hip=at('leg'+k),kn=at('shin'+k),an=at('foot'+k)
    chain(['leg'+k,'shin'+k,'foot'+k],[dir(P.leg[i]),dir(P.shin[i]),dir(P.foot[i])],[kn.clone().sub(hip).normalize(),an.clone().sub(kn).normalize(),v(.17*s,-.02,.98).normalize()],Q())
  }
  return out
}

// ---------------------------------------------------------------- one strip of cloth, simulated in metres around the figure
class Strip{
  constructor(length,width,rows,seed){
    this.n=rows;this.len=length;this.w=width;this.seg=length/(rows-1);this.seed=seed
    const c=rows*3;this.p=new Float32Array(c*3);this.q=new Float32Array(c*3);this.f=new Float32Array(3);this.ready=false
    this.widths=Array.from({length:rows},(_,i)=>width*mix(.36,1,smooth(0,.22,i/(rows-1))))
  }
  pin(a,side,dir){                                   // the first row stays in the knot
    const p=this.p,w=this.widths[0]*.5
    for(let j=0;j<3;j++){const k=j*3,s=(j-1)*w;p[k]=a.x+side.x*s;p[k+1]=a.y+side.y*s;p[k+2]=a.z+side.z*s}
    if(!this.ready){
      for(let i=1;i<this.n;i++)for(let j=0;j<3;j++){const k=(i*3+j)*3,s=(j-1)*this.widths[i]*.5,l=i*this.seg;p[k]=a.x+side.x*s+dir.x*l;p[k+1]=a.y+side.y*s+dir.y*l;p[k+2]=a.z+side.z*s+dir.z*l}
      this.q.set(p);this.ready=true
    }
    this.dir=dir
  }
  step(dt,wind,gust,t,balls){
    const {p,q,n}=this,g=9.8*dt*dt,ph=this.seed
    for(let i=1;i<n;i++){
      const u=i/(n-1)
      for(let j=0;j<3;j++){
        const k=(i*3+j)*3,up=k-9,dn=i<n-1?k+9:k,lf=(i*3)*3,rt=lf+6
        const ax=p[dn]-p[up],ay=p[dn+1]-p[up+1],az=p[dn+2]-p[up+2],bx=p[rt]-p[lf],by=p[rt+1]-p[lf+1],bz=p[rt+2]-p[lf+2]
        let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const l=1/(hypot(nx,ny,nz)+1e-6);nx*=l;ny*=l;nz*=l
        const vx=p[k]-q[k],vy=p[k+1]-q[k+1],vz=p[k+2]-q[k+2]
        // a gust that travels down the cloth, plus a little disorder
        const w1=sin(t*9.1-u*7.4+ph),w2=sin(t*13.7-u*12.1+ph*2.3+j),w3=sin(t*5.3-u*4.2+ph*1.7)
        const s=gust*(.35+.65*u)
        const rx=wind.x+s*(w1*1.05+w2*.42)-vx/dt,ry=wind.y+s*(w3*.45+w2*.25)-vy/dt,rz=wind.z+s*(w1*.55-w3*.95)-vz/dt
        const push=(rx*nx+ry*ny+rz*nz)*1.05*dt,drag=.17*dt
        const damp=.985
        q[k]=p[k];q[k+1]=p[k+1];q[k+2]=p[k+2]
        p[k]+=vx*damp+(push*nx+drag*rx)*dt*5.2;p[k+1]+=vy*damp+(push*ny+drag*ry)*dt*5.2-g*.62;p[k+2]+=vz*damp+(push*nz+drag*rz)*dt*5.2
      }
    }
    const pull=(a,b,rest,fa,fb)=>{
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],l=sqrt(x*x+y*y+z*z)+1e-9,d=(l-rest)/l
      p[a]+=x*d*fa;p[a+1]+=y*d*fa;p[a+2]+=z*d*fa;p[b]-=x*d*fb;p[b+1]-=y*d*fb;p[b+2]-=z*d*fb
    }
    for(let it=0;it<6;it++){
      for(let i=1;i<n;i++){
        const a=(i-1)*9,b=i*9,w=this.widths[i]*.5,fa=i===1?0:.5,fb=i===1?1:.5,diag=hypot(this.seg,w)
        for(let j=0;j<3;j++)pull(a+j*3,b+j*3,this.seg,fa,fb)
        pull(b,b+3,w,.5,.5);pull(b+3,b+6,w,.5,.5);pull(b,b+6,w*1.96,.35,.35)
        pull(a,b+3,diag,fa*.6,fb*.6);pull(a+6,b+3,diag,fa*.6,fb*.6)
        if(i>1){const c=(i-2)*9;for(let j=0;j<3;j++){const x=p[b+j*3]-p[c+j*3],y=p[b+j*3+1]-p[c+j*3+1],z=p[b+j*3+2]-p[c+j*3+2],l=hypot(x,y,z);if(l<this.seg*1.72)pull(c+j*3,b+j*3,this.seg*1.72,i===2?0:.22,.22)}}
      }
      for(let i=1;i<n;i++)for(let j=0;j<3;j++){
        const k=(i*3+j)*3
        for(const b of balls){const x=p[k]-b.x,y=p[k+1]-b.y,z=p[k+2]-b.z,l=x*x+y*y+z*z;if(l<b.w*b.w){const m=b.w/(sqrt(l)+1e-6);p[k]=b.x+x*m;p[k+1]=b.y+y*m;p[k+2]=b.z+z*m}}
      }
    }
  }
}
const COLORS={saffron:0xf7b02e,deep:0xdf8d1e,cream:0xf6ead2,coral:0xcf5b3f}
function stripMesh(strip,material){
  // rows are doubled where the woven bands change colour
  const cuts=[[0,.70,'saffron'],[.70,.735,'cream'],[.735,.79,'coral'],[.79,.825,'cream'],[.825,.93,'saffron'],[.93,.955,'coral'],[.955,1,'saffron']],rows=[]
  for(const [a,b,c] of cuts){const k=Math.max(1,Math.round((b-a)*26));for(let i=0;i<=k;i++)rows.push([mix(a,b,i/k),c])}
  const cols=5,ring=cols*2,R=rows.length,tass=9,count=R*ring+tass*8
  const g=new T.BufferGeometry(),pos=new Float32Array(count*3),nor=new Float32Array(count*3),col=new Float32Array(count*3),shade=new Float32Array(count*2),weave=new Float32Array(count*2),idx=[]
  const C={};for(const k in COLORS)C[k]=new T.Color(COLORS[k])
  rows.forEach(([u,c],i)=>{for(let j=0;j<ring;j++){const a=(i*ring+j)*3,edge=j%cols===0||j%cols===cols-1,q=C[c],f=edge&&c==='saffron'?.86:1;col[a]=q.r*f;col[a+1]=q.g*f;col[a+2]=q.b*f;shade[(i*ring+j)*2]=mix(.62,1,smooth(0,.12,u));shade[(i*ring+j)*2+1]=5;weave.set([(j<cols?j:ring-1-j)/(cols-1)*strip.w,u*strip.len],(i*ring+j)*2)}})
  for(let i=0;i<R-1;i++)if(rows[i+1][0]>rows[i][0])for(let j=0;j<ring;j++){const k=(j+1)%ring,a=i*ring+j,b=i*ring+k,c=b+ring,d=a+ring;idx.push(a,b,c,a,c,d)}
  for(let k=0;k<tass;k++){const o=R*ring+k*8,q=k%2?C.coral:C.saffron;for(let j=0;j<8;j++){col.set([q.r,q.g,q.b],(o+j)*3);shade[(o+j)*2]=1;shade[(o+j)*2+1]=5}for(const [a,b,c,d] of [[0,1,3,2],[5,4,6,7]])idx.push(o+a,o+b,o+c,o+a,o+c,o+d)}
  for(const [k,a,n] of [['position',pos,3],['normal',nor,3],['color',col,3],['shade',shade,2],['weave',weave,2]])g.setAttribute(k,new T.BufferAttribute(a,n))
  g.setIndex(idx)
  const mesh=new T.Mesh(g,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false
  const at=(i,j,o,k)=>{ // Catmull-Rom along the length
    const p=strip.p,n=strip.n,f=i*(n-1),a=Math.min(n-2,Math.floor(f)),t=f-a,P=x=>p[(clamp(x,0,n-1)*3+j)*3+o],p0=P(a-1),p1=P(a),p2=P(a+1),p3=P(a+2)
    return k?.5*((p2-p0)+2*(2*p0-5*p1+4*p2-p3)*t+3*(3*p1-p0-3*p2+p3)*t*t):.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t*t*t)
  }
  const L=v(),M=v(),E=v(),D=v(),N=v(),S=v(),X=v(),X2=v()
  mesh.userData.sync=()=>{
    for(let i=0;i<R;i++){
      const u=rows[i][0]
      for(const [q,j] of [[L,0],[M,1],[E,2]])q.set(at(u,j,0),at(u,j,1),at(u,j,2))
      D.set(at(u,1,0,1),at(u,1,1,1),at(u,1,2,1)).normalize()
      for(let j=0;j<cols;j++){
        const s=j/(cols-1)*2-1,a=s*(s-1)*.5,b=1-s*s,c=s*(s+1)*.5             // a parabola through the three threads
        X.set(L.x*a+M.x*b+E.x*c,L.y*a+M.y*b+E.y*c,L.z*a+M.z*b+E.z*c)
        S.set(L.x*(s-.5)-2*s*M.x+E.x*(s+.5),L.y*(s-.5)-2*s*M.y+E.y*(s+.5),L.z*(s-.5)-2*s*M.z+E.z*(s+.5)).normalize()
        N.crossVectors(S,D).normalize();const th=.0065*(1-.72*s*s)
        const A=(i*ring+j)*3,B=(i*ring+ring-1-j)*3
        pos[A]=X.x+N.x*th;pos[A+1]=X.y+N.y*th;pos[A+2]=X.z+N.z*th;nor[A]=N.x;nor[A+1]=N.y;nor[A+2]=N.z
        pos[B]=X.x-N.x*th;pos[B+1]=X.y-N.y*th;pos[B+2]=X.z-N.z*th;nor[B]=-N.x;nor[B+1]=-N.y;nor[B+2]=-N.z
      }
    }
    const last=(R-1)*ring
    for(let k=0;k<tass;k++){
      const s=(k+.5)/tass*(cols-1),j=Math.min(cols-2,Math.floor(s)),f=s-j,o=(R*ring+k*8)*3,A=(last+j)*3,h=.052+.018*abs(sin(k*2.7+strip.seed))
      X.set(mix(pos[A],pos[A+3],f),mix(pos[A+1],pos[A+4],f),mix(pos[A+2],pos[A+5],f));N.set(nor[A],nor[A+1],nor[A+2])
      S.set(pos[(last+cols-1)*3]-pos[last*3],pos[(last+cols-1)*3+1]-pos[last*3+1],pos[(last+cols-1)*3+2]-pos[last*3+2]).multiplyScalar(.36/tass)
      const sway=.30*sin(k*1.9+strip.p[(strip.n-1)*9]*31);X2.copy(X).addScaledVector(D,h).addScaledVector(N,h*sway)
      const put=(q,p,sx,flip)=>{pos[o+q*3]=p.x+S.x*sx;pos[o+q*3+1]=p.y+S.y*sx;pos[o+q*3+2]=p.z+S.z*sx;nor[o+q*3]=N.x*flip;nor[o+q*3+1]=N.y*flip;nor[o+q*3+2]=N.z*flip}
      put(0,X,-1,1);put(1,X,1,1);put(2,X2,-.35,1);put(3,X2,.35,1);put(4,X,-1,-1);put(5,X,1,-1);put(6,X2,-.35,-1);put(7,X2,.35,-1)
    }
    g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true
  }
  return mesh
}

// ---------------------------------------------------------------- the sail: a saffron canopy on a wooden bow
function sailCloth(){
  const c=typeof document==='undefined'?new OffscreenCanvas(1024,512):Object.assign(document.createElement('canvas'),{width:1024,height:512})
  const g=c.getContext('2d'),hex=x=>'#'+x.toString(16).padStart(6,'0')
  g.fillStyle=hex(COLORS.saffron);g.fillRect(0,0,1024,512)
  for(let i=0;i<8;i++){g.fillStyle=i%2?'rgba(214,122,20,.20)':'rgba(255,214,120,.16)';g.fillRect(i*128,0,128,512)}
  for(let i=0;i<900;i++){g.fillStyle=i%2?'rgba(120,60,0,.035)':'rgba(255,240,200,.05)';g.fillRect((i*197)%1024,(i*89)%512,60+(i*31)%120,2)}
  g.fillStyle=hex(COLORS.coral);g.fillRect(0,0,1024,26);g.fillRect(0,424,1024,88)
  g.fillStyle=hex(COLORS.cream);g.fillRect(0,30,1024,7);g.fillRect(0,412,1024,9)
  for(let i=0;i<32;i++){g.beginPath();g.moveTo(i*32,500);g.lineTo(i*32+16,436);g.lineTo(i*32+32,500);g.fill()}
  // his round glasses, the mark from the top of the page
  g.save();g.translate(512,226);g.scale(4.6,4.6);g.strokeStyle=hex(COLORS.cream);g.lineWidth=4.2;g.lineCap='round'
  for(const x of [-20,20]){g.beginPath();g.arc(x,2,13,0,2*PI);g.stroke()}
  g.beginPath();g.moveTo(-7.6,-2.5);g.quadraticCurveTo(0,-11,7.6,-2.5);for(const s of [-1,1]){g.moveTo(s*33,-3);g.lineTo(s*38,-6)}g.stroke()
  g.restore()
  g.strokeStyle='rgba(120,58,8,.42)';g.lineWidth=3;for(let i=1;i<8;i++){g.beginPath();g.moveTo(i*128,0);g.lineTo(i*128,512);g.stroke()}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return t
}
function buildSail(wood){
  const root=new T.Group(),nx=48,nz=14,geo=new T.PlaneGeometry(2,1,nx,nz),n=geo.attributes.position.count
  geo.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3).fill(1),3))
  geo.setAttribute('shade',new T.BufferAttribute(Float32Array.from({length:n*2},(_,i)=>i%2?5:1),2))
  const mat=figurePaint({map:sailCloth(),thin:1,side:T.DoubleSide}),cloth=new T.Mesh(geo,mat)
  cloth.castShadow=true;cloth.frustumCulled=false;root.add(cloth)
  const point=(u,w,t,open,out)=>{                    // u across, w from the leading edge (0) to the trailing edge (1)
    const a=1.12*u,tip=1-.34*u*u,cell=abs(sin((u+1)*4*PI)),wave=sin(w*5.2-t*8.4+u*3)*w*w
    out.set(.96*sin(a)/sin(1.12)*mix(.16,1,open),(.34+.50*(cos(a)-cos(1.12))/(1-cos(1.12))+.10*sin(PI*Math.min(1,w*1.15))*tip+.030*cell+.030*wave)*mix(.55,1,open),(.40-.86*w*tip-.10*u*u+.02*wave)*mix(.22,1,open))
    return out
  }
  const s=[],line=[]
  const bow=new T.CatmullRomCurve3([v(-.60,.13,0),v(-.34,.036,0),v(0,.018,0),v(.34,.036,0),v(.60,.13,0)])
  const bar=new T.Mesh(new T.TubeGeometry(bow,26,.017,7),wood);bar.castShadow=true;root.add(bar)
  for(const k of [-1,1]){const grip=new T.Mesh(new T.CylinderGeometry(.024,.024,.13,9),new T.MeshPhongMaterial({color:0x5a3323,shininess:8,specular:0x221108}));grip.position.set(k*.355,.034,0);grip.rotation.z=PI/2+k*.32;root.add(grip)}
  const cords=new T.BufferGeometry(),ends=[[-1,.02],[-1,.95],[1,.02],[1,.95],[-.55,.02],[.55,.02],[-.55,.96],[.55,.96]]
  cords.setAttribute('position',new T.BufferAttribute(new Float32Array(ends.length*6),3))
  const rope=new T.LineSegments(cords,new T.LineBasicMaterial({color:0x4d3324}));rope.frustumCulled=false;root.add(rope)
  const o=v(),pos=geo.attributes.position,uv=geo.attributes.uv
  root.visible=false
  return {root,mat,update(t,open){
    root.visible=open>.004;if(!root.visible)return
    const k=open<1?open+.16*sin(open*PI)*open:1
    for(let i=0;i<n;i++){point(uv.getX(i)*2-1,1-uv.getY(i),t,k,o);pos.setXYZ(i,o.x,o.y,o.z)}
    pos.needsUpdate=true;geo.computeVertexNormals()
    ends.forEach(([u,w],i)=>{point(u,w,t,k,o);cords.attributes.position.setXYZ(i*2,o.x,o.y,o.z);bow.getPoint(.5+.5*Math.sign(u)*mix(.62,1,abs(u)>.9?1:0),o);cords.attributes.position.setXYZ(i*2+1,o.x,o.y,o.z)})
    cords.attributes.position.needsUpdate=true
    bar.scale.set(mix(.3,1,clamp(open*2)),1,1)
  }}
}

export function traveller(parent,buffer,dress,folds){
  const {g,lines,bones}=read(buffer),id=Object.fromEntries(names.map((n,i)=>[n,i]))
  const paint=figurePaint({map:dress,folds}),root=new T.Group(),body=new T.Group(),air=new T.Group();parent.add(root,air);root.add(body)
  const joints=bones.map(()=>new T.Bone())
  bones.forEach(([p,x,y,z],i)=>{const b=joints[i];b.name=names[i];if(p<0){b.position.set(x,y,z);body.add(b)}else{b.position.set(x-bones[p][1],y-bones[p][2],z-bones[p][3]);joints[p].add(b)}})
  const mesh=new T.SkinnedMesh(g,paint);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;body.add(mesh)
  const thin=new T.SkinnedMesh(lines,paint);thin.receiveShadow=true;thin.frustumCulled=false;body.add(thin)
  body.updateMatrixWorld(true);mesh.bind(new T.Skeleton(joints));thin.bind(mesh.skeleton,mesh.bindMatrix)
  const hipRest=v(...bones[0].slice(1))
  // the lenses, tied to the head where viajero/cara.py hangs their rims
  // they only add their glints: a tint, however faint, turns his eyes grey in strong light
  const lens=new T.MeshPhongMaterial({color:0x000000,transparent:true,blending:T.AdditiveBlending,opacity:.07,shininess:160,specular:0xffffff,side:T.DoubleSide,depthWrite:false})
  for(const s of [-1,1]){
    const o=new T.Mesh(new T.CircleGeometry(.0438,40),lens)
    o.position.set(s*.05408,1.49446,.14150).sub(v(...bones[id.head].slice(1)));o.rotation.set(4*DEG,s*9*DEG,0,'YXZ');joints[id.head].add(o)
  }
  const poses=Object.fromEntries(Object.entries(POSES).map(([k,P])=>[k,solve(P,bones,id)]))

  // springs: a direction that lags behind the bone and leans into the wind
  const SPRING=[]
  const spring=(n,dir,len,stiff,drag,wind,limit,out=null)=>SPRING.push({b:joints[id[n]],p:joints[id[n]].parent,rest:v(...dir).normalize(),len,stiff,drag,wind,limit:cos(limit*DEG),cur:v(),old:v(),aim:v(),on:false,n,out,leg:out&&'leg'+n[4]})
  for(const [k,s] of [['L',1],['R',-1]]){
    for(const [n,x,z] of [['F',.36,.85],['S',.96,.05],['B',.42,-.88]]){const out=v(x*s,0,z).normalize();spring('sk'+n+'0'+k,[x*s*.28,-1,z*.28],.12,.30,.17,.62,n==='F'?20:26,out);spring('sk'+n+'1'+k,[x*s*.20,-1,z*.20],.12,.17,.13,.92,30,out)}
    spring('hF'+k,[.55*s,-.72,.42],.12,.34,.18,.62,64);spring('hS'+k,[.34*s,-.94,.0],.13,.30,.16,.72,62);spring('hB'+k,[.36*s,-.84,-.40],.14,.26,.15,.84,66)
  }
  spring('hF',[.10,-.72,.68],.12,.34,.18,.60,66);spring('hT',[0,.10,-1],.13,.36,.18,.50,44);spring('hB',[0,-.88,-.46],.14,.25,.15,.88,66);spring('hN',[0,-.90,-.42],.14,.22,.14,.95,70)
  spring('bag',[.1,-1,0],.16,.30,.22,.16,34)

  const cloth=figurePaint({thin:.55,knit:true,side:T.DoubleSide}),tails=[new Strip(.80,.140,12,.4),new Strip(.60,.128,10,2.9)],scarf=tails.map(s=>{const m=stripMesh(s,cloth);air.add(m);return m})
  const wood=new T.MeshPhongMaterial({color:0x8a5a34,shininess:10,specular:0x332211}),sail=buildSail(wood);air.add(sail.root)
  // round things the scarf slides off: head, trunk and the sail on the back while it is rolled up
  const balls=[['head',0,.158,-.008,.206],['head',0,.055,-.055,.158],['chest',0,.07,-.01,.156],['spine',0,.02,-.03,.150],['hips',0,-.05,0,.160],...[-.2,-.1,0,.1,.2].map(d=>['chest',.788*d,.035-.616*d,-.176,.058,1])].map(([n,x,y,z,r,roll])=>({n,o:v(x,y,z),r,roll,x:0,y:0,z:0,w:0}))

  const q=Q(),qs=Q(),W=v(),D=v(),E=v(),H=v(),m4=new T.Matrix4(),wind=v(),A=v(),B=v(),knot=v(),up=v(),sideV=v()
  const rel=new T.Matrix4(),world=joints.map(()=>new T.Matrix4()),rot=joints.map(()=>Q())
  let time=0,rest=0
  // forward kinematics around the figure's own origin, without touching the scene graph
  function forward(){
    joints.forEach((b,i)=>{
      const p=bones[i][0],pr=p<0?root.quaternion:rot[p]
      rot[i].multiplyQuaternions(pr,b.quaternion)
      A.copy(b.position).applyQuaternion(pr);if(p>=0)A.add(B.setFromMatrixPosition(world[p]));else A.add(body.position.clone().applyQuaternion(root.quaternion))
      world[i].makeRotationFromQuaternion(rot[i]).setPosition(A)
    })
  }
  const pointOf=(n,out)=>out.setFromMatrixPosition(world[id[n]])
  const state={weights:{stand:1},at:v(),yaw:0,pitch:0,roll:0,wind:v(),gust:1,sail:0,look:[0,0],scale:1,flutter:0,wave:0}
  const euler=new T.Euler(0,0,0,'YXZ')
  function pose(dt,t){
    let sum=0,pitch=0,ground=0;const parts=[]
    for(const [k,w] of Object.entries(state.weights))if(w>.001){parts.push([poses[k],w,POSES[k]]);sum+=w}
    for(const [,w,P] of parts){pitch+=P.pitch*w/sum;ground+=P.ground*w/sum}
    for(let i=0;i<33;i++){                            // everything that is posed rather than simulated
      if(names[i].startsWith('sk'))break
      const o=joints[i].quaternion;let x=0,y=0,z=0,w=0;const r=parts[0][0][i]
      for(const [p,k] of parts){const a=p[i],s=a.x*r.x+a.y*r.y+a.z*r.z+a.w*r.w<0?-k:k;x+=a.x*s;y+=a.y*s;z+=a.z*s;w+=a.w*s}
      o.set(x,y,z,w).normalize()
    }
    // life on top of the pose: breath, buffeting, the wave, where the head turns
    const f=state.flutter,br=sin(t*1.7)*(1-f)
    const nudge=(n,a,b=0,c=0)=>joints[id[n]].quaternion.multiply(q.setFromEuler(euler.set(a*DEG,b*DEG,c*DEG)))
    nudge('chest',br*1.1+f*1.6*sin(t*5.1));nudge('spine',f*1.8*sin(t*3.7+1),f*2.2*sin(t*2.3))
    for(const [k,s] of [['L',1],['R',-1]]){
      nudge('arm'+k,f*3.6*sin(t*7.3+s),0,s*(f*4.4*sin(t*6.1+s*1.4)+br*.7));nudge('fore'+k,f*4.2*sin(t*8.7+s*2),f*3*sin(t*5.9-s));nudge('hand'+k,f*6*sin(t*9.7+s*1.2))
      nudge('leg'+k,f*3.0*sin(t*5.3+s*1.7),0,s*f*2.4*sin(t*4.4+s));nudge('shin'+k,f*5.0*sin(t*6.7+s*2.4))
    }
    if(state.wave){nudge('foreR',0,0,-state.wave*20*sin(t*7.5));nudge('handR',0,0,-state.wave*14*sin(t*7.5-.7))}
    nudge('neck',state.look[1]*.4,state.look[0]*.42);nudge('head',state.look[1]*.6+sin(t*.9)*.8,state.look[0]*.58)
    root.quaternion.setFromEuler(euler.set((pitch+state.pitch)*DEG,state.yaw,state.roll*DEG))
    // stand on the ground when the pose has one: the lowest sole touches it
    body.position.set(0,-hipRest.y,0);forward()
    let low=Infinity;for(const k of ['L','R'])for(const [dy,dz] of [[-.1,.15],[-.1,-.06]]){H.set(0,dy,dz).applyMatrix4(world[id['foot'+k]]);low=Math.min(low,H.y)}
    const lift=-low*ground;air.position.copy(state.at);air.position.y+=lift*state.scale
    root.position.copy(air.position);root.scale.setScalar(state.scale);air.scale.setScalar(state.scale)
    return ground
  }
  function springs(dt,t){
    const h=dt
    for(const s of SPRING){
      const i=id[s.n],p=bones[i][0],pq=rot[p]
      pointOf(s.n,H)
      D.copy(s.rest)
      if(s.n.startsWith('sk')&&s.n[3]==='0'&&s.n[2]!=='B'){            // coat fronts ride on a raised thigh
        const leg=joints[id['leg'+s.n[4]]].quaternion;E.set(0,-1,0).applyQuaternion(leg);const up=smooth(.12,.75,E.z)*(s.n[2]==='F'?1:.55)
        if(up>0){E.x+=s.rest.x*.5;D.lerp(E,up).normalize()}
      }
      s.aim.copy(D).applyQuaternion(pq)
      if(!s.on){s.cur.copy(H).addScaledVector(s.aim,s.len);s.old.copy(s.cur);s.on=true}
      const g=s.n==='bag'?3.2:1.1
      W.copy(wind);const f=state.gust,k=i*1.37
      W.x+=f*(1.5*sin(t*11.3+k)+.9*sin(t*17.9+k*2));W.y+=f*(1.2*sin(t*9.7+k*1.6));W.z+=f*(1.5*sin(t*12.7+k*.7)+.8*sin(t*19.3+k))
      E.copy(s.cur).sub(s.old).multiplyScalar(1-s.drag)
      s.old.copy(s.cur)
      s.cur.add(E).addScaledVector(s.aim,s.stiff*h*1.15).addScaledVector(W,s.wind*h*h*3.4);s.cur.y-=g*h*h
      s.cur.sub(H).normalize()
      const c=s.cur.dot(s.aim)
      if(c<s.limit){E.copy(s.cur).addScaledVector(s.aim,-c).normalize();s.cur.copy(s.aim).multiplyScalar(s.limit).addScaledVector(E,sqrt(1-s.limit*s.limit))}
      if(s.out){                                                       // the coat hangs outside the legs, however hard it blows
        E.copy(s.out).applyQuaternion(rot[0]);const thigh=B.set(0,-1,.03).applyQuaternion(rot[id[s.leg]]),in_=thigh.dot(E)+.17-s.cur.dot(E)
        if(in_>0)s.cur.addScaledVector(E,in_).normalize()
      }
      D.copy(s.cur).applyQuaternion(q.copy(pq).invert());s.b.quaternion.setFromUnitVectors(s.rest,D)
      s.cur.multiplyScalar(s.len).add(H)
      rot[i].multiplyQuaternions(pq,s.b.quaternion);world[i].makeRotationFromQuaternion(rot[i]).setPosition(H)
    }
  }
  function scarfStep(dt,t){
    for(const b of balls){A.copy(b.o).applyMatrix4(world[id[b.n]]);b.x=A.x;b.y=A.y;b.z=A.z;b.w=b.roll&&state.sail>.06?0:b.r}
    const nq=rot[id.neck],nm=world[id.neck],blow=wind.length();W.copy(wind).multiplyScalar(blow>5?(5+(blow-5)*.12)/blow:1)
    tails.forEach((s,i)=>{
      knot.set(.074+(i?-.030:.010),.018-(i?.012:0),-.100).applyMatrix4(nm);sideV.set(.80,i?.52:-.30,.32).applyQuaternion(nq).normalize();up.set(.25,-.35,-.9).applyQuaternion(nq).normalize()
      s.pin(knot,sideV,up);s.step(dt,W,state.gust*5.2,t,balls)
    })
  }
  return {root,air,state,mesh,poses:Object.keys(POSES),height:1.72,
    point(n,out){return pointOf(n,out).multiplyScalar(state.scale).add(root.position)},
    // paint the figure with the light of the scene it is in
    // `pixel` is how wide one is where he stands: the rims of his glasses are never drawn thinner, or they break into dots
    light({rim,rimDir,fill,sunView,sunTint,pixel=0}){paint.userData.u.wire.value=Math.max(0,.62*pixel-.0015);for(const m of [paint,cloth,sail.mat]){const u=m.userData.u;u.rim.value.copy(rim);u.rimDir.value.copy(rimDir);u.fill.value=fill;u.sunView.value.copy(sunView);u.sunTint.value.copy(sunTint)}},
    reset(){for(const s of SPRING)s.on=false;for(const s of tails)s.ready=false},
    update(dt,still=false){
      time+=still?0:dt
      wind.copy(state.wind)
      pose(dt,time)
      const n=still?(rest?0:90):Math.min(4,Math.max(1,Math.round(dt*75)));rest=still?1:0
      const h=still?1/75:clamp(dt/n,1/160,1/50)
      for(let i=0;i<n;i++){const t=time+(still?i*h:0);springs(h,t);scarfStep(h,t)}
      for(const m of scarf)m.userData.sync()
      // the bow sits in both hands
      const l=pointOf('fingL',A),r=pointOf('fingR',B)
      if(state.sail>.004){
        sideV.copy(l).sub(r).normalize();up.set(0,1,0).applyQuaternion(root.quaternion);D.copy(sideV).cross(up).normalize();up.crossVectors(D,sideV)
        sail.root.position.copy(l).add(r).multiplyScalar(.5).addScaledVector(up,-.046).addScaledVector(D,.012);sail.root.quaternion.setFromRotationMatrix(m4.makeBasis(sideV,up,D))
      }
      sail.update(time,state.sail)
      joints[id.roll].scale.setScalar(1-smooth(0,.12,state.sail)+.0001)
    }}
}
