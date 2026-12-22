// Everything behind the islands: sky, southern stars, the land around Santiago and the clouds over it.
// East is +x and north is -z, so the sun can set over the Pacific and come up over the Andes.
import * as T from 'three'
const {sin,cos,PI,min,max,round,sqrt}=Math
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const compass=(azimuth,altitude)=>{const a=azimuth*PI/180,h=altitude*PI/180;return v(sin(a)*cos(h),sin(h),-cos(a)*cos(h))}
export const LAND_SCALE=10                                     // scene units per kilometre
const POLE=[0.834, -0.51, -0.21],CORE=[-0.06, -0.461, 0.885]               // the Milky Way, from tools/build_stars.py
const EXAGGERATION=1.9,CLOUD_PERIOD=40,CLOUD_HEIGHT=6.4

const fullscreen=()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));return g}
const rays=`varying vec2 vUv;varying vec3 vRay;uniform mat4 uUnproject;uniform mat3 uTurn;
  void main(){vUv=position.xy*.5+.5;vec4 p=uUnproject*vec4(position.xy,1.,1.);vRay=uTurn*(p.xyz/p.w);gl_Position=vec4(position.xy,1.,1.);}`

// ---------------------------------------------------------------- the cloud volume: billows, then light from three suns
const noise=`
  vec3 h3(ivec3 p){uvec3 x=uvec3(p);x=((x>>8U)^x.yzx)*1103515245U;x=((x>>8U)^x.yzx)*1103515245U;x=((x>>8U)^x.yzx)*1103515245U;return vec3(x)*(1./4294967295.);}
  ivec3 wrap(ivec3 c,ivec3 n){return ivec3(mod(vec3(c),vec3(n)));}
  float worley(vec3 p,ivec3 n){vec3 i=floor(p),f=p-i;float d=9.;
    for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 o=vec3(x,y,z);vec3 r=o+h3(wrap(ivec3(i)+ivec3(x,y,z),n))-f;d=min(d,dot(r,r));}
    return 1.-sqrt(min(d,1.));}
  float grad(vec3 p,ivec3 n){vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);float s=0.;
    for(int k=0;k<8;k++){vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1);vec3 g=h3(wrap(ivec3(i)+ivec3(o),n))*2.-1.;vec3 w=mix(1.-u,u,o);s+=w.x*w.y*w.z*dot(g,f-o);}
    return s;}`
const bakeShape=`precision highp float;precision highp int;varying vec2 vUv;uniform float uSlice;${noise}
  void main(){
    vec3 q=vec3(vUv.x,uSlice,vUv.y);                          // x, height, z
    vec3 k=vec3(q.x,q.y*.16,q.z);
    float wide=grad(k*3.+vec3(0.,7.,0.),ivec3(3,64,3))*1.25;
    float soft=grad(k*7.,ivec3(7,64,7))*.62+grad(k*14.,ivec3(14,64,14))*.30+grad(k*28.,ivec3(28,64,28))*.15;
    float puffs=worley(k*8.,ivec3(8,64,8))*.56+worley(k*17.,ivec3(17,64,17))*.28+worley(k*36.,ivec3(36,64,36))*.16;
    float body=.5+wide*.55+soft*.62;
    float tall=smoothstep(-.22,.34,wide);                      // a few towers among low banks
    float roof=1.-smoothstep(mix(.16,.46,tall),mix(.46,1.,tall),q.y);
    float floor_=smoothstep(.0,.10,q.y);
    float f=(body-(1.-puffs)*.46)*1.32*floor_*mix(.42,1.,roof)-(1.-roof)*.30;
    gl_FragColor=vec4(clamp(f,0.,1.),0.,0.,1.);
  }`
const bakeLight=`precision highp float;precision highp sampler3D;varying vec2 vUv;uniform float uSlice;uniform sampler3D uShape;uniform vec3 uSuns[3];
  float at(vec3 p){return p.y>1.||p.y<0.?0.:clamp((texture(uShape,vec3(p.x,p.z,p.y)).r-.44)*3.4,0.,1.);}
  void main(){
    vec3 q=vec3(vUv.x,uSlice,vUv.y),L=vec3(0.),unit=vec3(1./${CLOUD_PERIOD}.,1./${CLOUD_HEIGHT},1./${CLOUD_PERIOD}.);
    for(int s=0;s<3;s++){float sum=0.,t=.10,h=.16;for(int i=0;i<13;i++){sum+=at(q+uSuns[s]*t*unit)*h;t+=h;h*=1.19;}L[s]=.84*exp(-sum*1.9)+.16*exp(-sum*.42);}
    gl_FragColor=vec4(texture(uShape,vec3(q.x,q.z,q.y)).r,L);
  }`
const marching=`precision highp float;precision highp sampler3D;
  varying vec2 vUv;varying vec3 vRay;
  uniform sampler3D uCloud;uniform vec3 uAt,uCream,uMid,uShade,uGlow,uHaze,uSun,uLights;uniform float uHoles,uDrift,uCover,uClear;
  float field(vec3 p,float t){
    vec3 q=vec3(p.x,p.z,0.)/${CLOUD_PERIOD}.;q.z=p.y/${CLOUD_HEIGHT};
    float f=texture(uCloud,q).r;
    float patch_=texture(uCloud,vec3(q.xy*.31+vec2(.37,.11),.30)).r;
    f-=uHoles*smoothstep(.62,.18,patch_)*.62;
    float edge=.44-uCover;
    if(f>edge-.14){float fine=texture(uCloud,vec3(q.xy*4.7+.21,fract(q.z*1.9)*.8+.08)).r;f-=(1.-fine)*.20*smoothstep(edge-.14,edge-.02,f)*smoothstep(.95,.42,f)/(1.+t*.05);}
    return clamp((f-edge)*3.6,0.,1.)*smoothstep(uClear*.35,uClear,t+.001);
  }
  void main(){
    vec3 ray=normalize(vRay);vec4 sum=vec4(0.);
    float inv=1./(abs(ray.y)<1e-4?1e-4:ray.y),a=(0.-uAt.y)*inv,b=(${CLOUD_HEIGHT}-uAt.y)*inv;
    float t=max(min(a,b),0.),end=min(max(a,b),62.);
    if(end>t){
      float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float h=max(.13,t*.021);t+=h*grain;
      float sunny=max(0.,dot(ray,uSun));
      for(int i=0;i<STEPS;i++){
        if(t>end||sum.a>.985)break;
        vec3 p=uAt+ray*t;p.x+=uDrift;h=max(.13,t*.021);
        float d=field(p,t);
        if(d>.004){
          vec3 light=texture(uCloud,vec3(p.x/${CLOUD_PERIOD}.,p.z/${CLOUD_PERIOD}.,p.y/${CLOUD_HEIGHT})).gba;
          float lit=dot(light,uLights)*.90+.15*clamp(p.y/${CLOUD_HEIGHT},0.,1.);
          lit+=.05*(1.-d);
          vec3 col=mix(uShade,uMid,smoothstep(.06,.44,lit));col=mix(col,uCream,smoothstep(.40,.84,lit));
          col+=uGlow*(1.-d)*lit*(.10+.95*pow(sunny,7.));
          col=mix(col,uHaze,.86*(1.-exp(-max(0.,t-6.)*.019)));
          float k=1.-exp(-d*h*4.6);sum+=vec4(col,1.)*k*(1.-sum.a);
        }
        t+=d>.004?h:h*1.55;
      }
      sum*=1.-smoothstep(46.,62.,t)*step(.5,1.-sum.a);
    }
    gl_FragColor=sum;
  }`

// ---------------------------------------------------------------- sky dome
const dome=`precision highp float;precision highp sampler3D;
  varying vec2 vUv;varying vec3 vRay;uniform sampler3D uCloud;
  uniform vec3 uZenith,uHorizon,uHaze,uGlow,uCream,uSun,uDisc,uMoon,uPole,uCore;uniform float uNight,uDiscOn,uTime,uSunSize,uMoonOn;
  void main(){
    vec3 ray=normalize(vRay);float y=ray.y;
    vec3 sky=mix(uHorizon,uZenith,1.-exp(-max(0.,y+.015)*3.4));
    sky=mix(sky,uHaze,smoothstep(.10,-.05,y));
    vec2 flat_=normalize(ray.xz+1e-5),sunward=normalize(uDisc.xz+1e-5);
    float to=dot(ray,uDisc),low=exp(-max(0.,y)*7.);
    sky+=uGlow*(.34*pow(max(0.,to),10.)+.30*low*pow(max(0.,dot(flat_,sunward)),3.));
    float a=acos(clamp(to,-1.,1.));
    sky+=uDiscOn*(uGlow*.95*exp(-a*8.));
    sky=mix(sky,vec3(1.,.95,.72)*1.06,uDiscOn*(1.-smoothstep(uSunSize,uSunSize+.0022,a))*smoothstep(-.012,.004,y));
    // high ice clouds, combed by the wind
    if(y>.02){vec2 c=mat2(.8,.6,-.6,.8)*ray.xz/(y+.26);float w=texture(uCloud,vec3(c*vec2(.07,.17)+uTime*.0006,.35)).r*.62+texture(uCloud,vec3(c*vec2(.21,.47)+.4,.42)).r*.38;
      sky=mix(sky,uCream,.34*smoothstep(.47,.80,w)*smoothstep(.02,.22,y)*(1.-uNight));}
    if(uNight>.01){
      float b=dot(ray,uPole),dust=texture(uCloud,vec3(ray.xy*.42+ray.z*.31,.30)).r*.6+texture(uCloud,vec3(ray.zx*1.3+ray.y,.36)).r*.4;
      float way=exp(-b*b*30.)*(.40+.60*smoothstep(-.6,.95,dot(ray,uCore))),rift=smoothstep(.30,.62,dust)*exp(-b*b*150.);
      vec3 k=abs(ray);vec2 g=(k.z>max(k.x,k.y)?ray.xy/k.z:k.x>k.y?ray.zy/k.x:ray.xz/k.y)*310.,cell=floor(g);
      float r1=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453),r2=fract(r1*57.31);
      float dustStars=step(1.-.15*way*way*(1.-.85*rift)*(.3+1.4*dust),r1)*smoothstep(.40,.0,length(fract(g)-.5-(vec2(r2,fract(r2*9.7))-.5)*.6))*(.18+1.1*r2*r2*r2);
      sky+=uNight*smoothstep(-.02,.22,y)*(way*(1.-.80*rift)*(.35+.95*dust)*vec3(.115,.140,.215)+dustStars*vec3(.40,.47,.60)+.05*vec3(.6,.7,1.)*exp(-pow(acos(clamp(dot(ray,normalize(vec3(-0.277,0.614,0.739))),-1.,1.))*22.,2.)));
    }
    if(uMoonOn>.01){float d=acos(clamp(dot(ray,uMoon),-1.,1.));vec3 bite=normalize(uMoon+vec3(.009,.012,.004));
      sky+=uMoonOn*vec3(.36,.58,.86)*.20*exp(-14.*d);
      sky=mix(sky,vec3(1.,.985,.90),uMoonOn*(1.-smoothstep(.0290,.0306,d))*smoothstep(.0265,.0285,acos(clamp(dot(ray,bite),-1.,1.))));}
    gl_FragColor=vec4(sky,1.);
  }`

// ---------------------------------------------------------------- land
const landVertex=`varying vec2 vMap,vKm;varying vec3 vWorld;uniform sampler2D uHeight;
  void main(){vMap=uv;vec3 p=position;float h=texture2D(uHeight,uv).r;p.y=h*h*7.*${(LAND_SCALE*EXAGGERATION).toFixed(1)};
    vKm=p.xz/${LAND_SCALE}.;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
const landFragment=`precision highp float;precision highp sampler3D;
  varying vec2 vMap,vKm;varying vec3 vWorld;uniform sampler2D uColor,uRelief,uStreets;uniform sampler3D uCloud;
  uniform vec3 uSun,uSunTint,uSkyTint,uHaze,uGlow,uDisc,uHorizon;uniform float uNight,uTime,uVeil,uShadows;
  void main(){
    vec3 toEye=cameraPosition-vWorld;float far=length(toEye);vec3 eye=toEye/far;
    vec2 p=vWorld.xz;float fine=texture(uCloud,vec3(p*.043,.31)).r,finer=texture(uCloud,vec3(p.yx*.19,.36)).r,close=smoothstep(420.,90.,far);
    vec2 bend=vec2(fine-.42,texture(uCloud,vec3(p.yx*.043+.5,.33)).r-.42)*.0052+vec2(finer-.42,texture(uCloud,vec3(p*.19+.3,.34)).r-.42)*.0018;
    vec3 rel=texture2D(uRelief,vMap).rgb,paint=texture2D(uColor,vMap+bend*close).rgb;
    float water=smoothstep(.84,.94,rel.b),town=(1.-water)*smoothstep(.02,1.,rel.b/.78);
    vec2 g=rel.rg*2.-1.;vec3 n=normalize(vec3(g.x,sqrt(max(.04,1.-dot(g,g))),g.y));
    n=normalize(n+vec3(fine-.4,0.,finer-.4)*.20*(1.-water)*exp(-far*.004));
    float raw=dot(n,uSun),lit=smoothstep(-.12,.85,raw);
    float shade=1.-uShadows*.42*smoothstep(.40,.66,texture(uCloud,vec3(p*.0021+uTime*.0004,.30)).r);
    vec3 col=paint*(.86+.36*fine+.42*(finer-.42)*close)*(uSunTint*lit*shade+uSkyTint*(.55+.45*n.y));
    if(water>.01){
      vec3 w=normalize(vec3((fine-.4)*.06,1.,(finer-.4)*.06));float mirror=pow(1.-max(0.,dot(w,eye)),4.);
      vec3 sea=paint*(uSunTint*.55*shade+uSkyTint*.9);sea=mix(sea,uHorizon,.15+.75*mirror);
      vec3 half_=normalize(eye+uDisc);float path=pow(max(0.,dot(w,half_)),220.)+.35*pow(max(0.,dot(normalize(vec3(0.,1.,0.)),half_)),46.);
      sea+=uGlow*path*1.5*(.55+.9*finer);col=mix(col,sea,water);
    }
    if(uNight>.01){
      // Santiago's own avenues, over the glow the satellite saw. Beyond the city, only the glow.
      vec2 c=mat2(.985,.174,-.174,.985)*p*1.3,id=floor(c),m=vKm/48.+.5;
      float r=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453),near=smoothstep(230.,95.,far);
      float inside=1.-smoothstep(17.,23.4,max(abs(vKm.x),abs(vKm.y))),road=texture2D(uStreets,m).r*inside;
      float homes=smoothstep(.36,.0,length(fract(c)-.5-(r-.5)*.4))*step(.52,r)*(.35+.9*fract(r*17.));
      float block=.45+.75*smoothstep(.34,.66,fine)*(.5+finer);
      float quiet=mix(town*town*(.10+.95*smoothstep(.42,.72,fine)*finer*1.6),town*(.055+homes*.75*near+.13*block),inside);
      vec3 lamps=quiet*mix(vec3(1.,.50,.17),vec3(1.,.76,.44),r)*.95+road*road*1.5*vec3(1.,.56,.20)+pow(road,5.)*.95*vec3(1.,.90,.66);
      col=col*mix(vec3(1.),vec3(.42,.50,.68),uNight)+uNight*lamps*(1.-.8*smoothstep(.5,.85,rel.b)*water);
    }
    float haze=1.-exp(-max(0.,far-130.)*uVeil);haze=max(haze,smoothstep(1250.,2150.,far));
    vec3 veil=uHaze+uGlow*.30*pow(max(0.,dot(-eye,uDisc)),5.);
    gl_FragColor=vec4(mix(col,veil,haze),1.);
  }`

export function heavens(renderer,scene,{files,phone=false}){
  const U={uUnproject:{value:new T.Matrix4()},uTurn:{value:new T.Matrix3()},uTime:{value:0},uCloud:{value:null},uAt:{value:v()},uHoles:{value:0},uDrift:{value:0},uCover:{value:0},uClear:{value:0},
    uLights:{value:v(1,0,0)},uSun:{value:v(0,1,0)},uDisc:{value:v(0,-1,0)},uDiscOn:{value:0},uSunSize:{value:.046},uMoon:{value:compass(236,15)},uMoonOn:{value:0},uNight:{value:0},
    uPole:{value:v(...POLE)},uCore:{value:v(...CORE)},uVeil:{value:.0011},uShadows:{value:1}}
  for(const k of ['Zenith','Horizon','Haze','Glow','Cream','Mid','Shade','SunTint','SkyTint'])U['u'+k]={value:new T.Color()}
  const lens=new T.OrthographicCamera(-1,1,1,-1,0,2),quad=new T.Mesh(fullscreen()),stage=new T.Scene();quad.frustumCulled=false;stage.add(quad)

  // bake
  const size=phone?[128,28]:[192,40],volume=()=>{const r=new T.WebGL3DRenderTarget(size[0],size[0],size[1],{depthBuffer:false,format:T.RGBAFormat,type:T.UnsignedByteType});const t=r.texture;t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=T.RepeatWrapping;t.wrapR=T.ClampToEdgeWrapping;t.generateMipmaps=false;return r}
  const shape=volume(),lit=volume(),flat='varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'
  const slice={value:0},first=new T.ShaderMaterial({vertexShader:flat,fragmentShader:bakeShape,uniforms:{uSlice:slice},depthTest:false,depthWrite:false})
  const second=new T.ShaderMaterial({vertexShader:flat,fragmentShader:bakeLight,uniforms:{uSlice:slice,uShape:{value:shape.texture},uSuns:{value:[compass(330,58),compass(262,13),compass(92,13)]}},depthTest:false,depthWrite:false})
  let baked=0
  const bake=n=>{                                             // a few slices at a time, so loading never blocks the page
    const D=size[1],keep=renderer.getRenderTarget()
    for(let i=0;i<n&&baked<D*2;i++,baked++){const layer=baked%D;slice.value=(layer+.5)/D;quad.material=baked<D?first:second;renderer.setRenderTarget(baked<D?shape:lit,layer);renderer.render(stage,lens)}
    renderer.setRenderTarget(keep)
    if(baked===D*2){U.uCloud.value=lit.texture;shape.dispose();first.dispose();second.dispose();baked++}
    return baked>D*2
  }

  // clouds, drawn small and laid over the land
  const small=new T.WebGLRenderTarget(4,4,{depthBuffer:false,type:T.HalfFloatType}),even=small.clone(),march=new T.ShaderMaterial({vertexShader:rays,fragmentShader:marching.replace('STEPS',phone?'44':'64'),uniforms:U,depthTest:false,depthWrite:false})
  const back=(material,order)=>{const m=new T.Mesh(fullscreen(),material);m.frustumCulled=false;m.renderOrder=order;scene.add(m);return m}
  back(new T.ShaderMaterial({vertexShader:rays,fragmentShader:dome,uniforms:U,depthTest:false,depthWrite:false}),-40)
  const texel={value:new T.Vector2()}
  // the grain that hides the steps of the march averages out over exactly three by three pixels
  const smooth3=new T.ShaderMaterial({vertexShader:flat,uniforms:{uMap:{value:small.texture}},depthTest:false,depthWrite:false,
    fragmentShader:'uniform sampler2D uMap;void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uMap,0)-1;vec4 s=vec4(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)s+=texelFetch(uMap,clamp(p+ivec2(x,y),ivec2(0),m),0);gl_FragColor=s/9.;}'})
  const cover=back(new T.ShaderMaterial({vertexShader:flat,uniforms:{uMap:{value:even.texture},uTexel:texel},depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    fragmentShader:'varying vec2 vUv;uniform sampler2D uMap;uniform vec2 uTexel;void main(){vec2 a=uTexel*.75,b=vec2(a.x,-a.y);gl_FragColor=(texture2D(uMap,vUv+a)+texture2D(uMap,vUv-a)+texture2D(uMap,vUv+b)+texture2D(uMap,vUv-b))*.25;}'}),-36)

  // land
  const waiting=[],image=(url,srgb)=>{                       // decoded off the page, so this also runs in a worker
    const t=new T.Texture();waiting.push(fetch(url).then(r=>{if(!r.ok)throw new Error(url+' '+r.status);return r.blob()}).then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'})).then(i=>{t.image=i;t.needsUpdate=true}))
    t.flipY=false;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=phone?4:8;return t}
  const N=phone?168:255,grid=new T.BufferGeometry(),pos=new Float32Array((N+1)**2*3),uv=new Float32Array((N+1)**2*2),index=[]
  const warp=s=>(60*s+168*s*s*s)*LAND_SCALE
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const k=j*(N+1)+i,s=i/N*2-1,t=j/N*2-1;pos[k*3]=warp(s);pos[k*3+2]=warp(t);uv[k*2]=i/N;uv[k*2+1]=j/N;if(i<N&&j<N)index.push(k,k+N+1,k+1,k+1,k+N+1,k+N+2)}
  grid.setAttribute('position',new T.BufferAttribute(pos,3));grid.setAttribute('uv',new T.BufferAttribute(uv,2));grid.setIndex(index)
  const height=image(files.height);height.minFilter=height.magFilter=T.LinearFilter;height.generateMipmaps=false
  const dark=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);dark.needsUpdate=true
  const land=new T.Mesh(grid,new T.ShaderMaterial({vertexShader:landVertex,fragmentShader:landFragment,uniforms:{...U,uHeight:{value:height},uColor:{value:image(files.color,true)},uRelief:{value:image(files.relief)},uStreets:{value:dark}}}))
  land.frustumCulled=false;land.renderOrder=-38;scene.add(land)

  // stars
  const stars=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({uniforms:{...U,uPixels:{value:1}},depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    vertexShader:`attribute vec2 star;varying vec3 vTint;uniform float uTime,uNight,uPixels;
      void main(){vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;
        float m=star.x*star.x,tw=.80+.20*sin(uTime*(1.4+fract(position.x*91.)*2.6)+position.z*60.);gl_PointSize=uPixels*(1.7+4.4*m*m);
        vTint=mix(vec3(.72,.84,1.),vec3(1.,.80,.56),smoothstep(.1,.9,star.y))*(.42+2.1*m)*tw*uNight*smoothstep(-.02,.16,position.y);}`,
    fragmentShader:'varying vec3 vTint;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vTint*smoothstep(.5,.08,d),1.);}'}))
  stars.frustumCulled=false;stars.renderOrder=-39;stars.visible=false;scene.add(stars)
  fetch(files.stars).then(r=>r.arrayBuffer()).then(b=>{const d=new Int8Array(b),u=new Uint8Array(b),n=b.byteLength/6,p=new Float32Array(n*3),s=new Float32Array(n*2)
    for(let i=0;i<n;i++){for(let k=0;k<3;k++)p[i*3+k]=d[i*6+k]/127;s[i*2]=u[i*6+3]/255;s[i*2+1]=u[i*6+4]/255}
    stars.geometry.setAttribute('position',new T.BufferAttribute(p,3));stars.geometry.setAttribute('star',new T.BufferAttribute(s,2));stars.userData.ready=true}).catch(()=>{})

  const turn=new T.Matrix4()
  let streets=false
  return {bake,land,uniforms:U,ready:Promise.all(waiting),
    warm(){const keep=renderer.getRenderTarget();renderer.setRenderTarget(small);const a=[first,second,march,smooth3].map(m=>{quad.material=m;return renderer.compileAsync(stage,lens)});renderer.setRenderTarget(keep);return Promise.all(a)},
    streets(){if(streets)return;streets=true;const t=image(files.streets);waiting.at(-1).then(()=>{land.material.uniforms.uStreets.value=t}).catch(()=>{})},   // fetched before dark

    resize(w,h,dpr,quality=1){const k=min(.62,sqrt((phone?92000:300000)*quality/(w*h)));for(const r of [small,even])r.setSize(max(2,round(w*k)),max(2,round(h*k)));texel.value.set(1/small.width,1/small.height);stars.material.uniforms.uPixels.value=dpr},
    // `look` is the mixed palette for this moment; `cloud` places the camera inside the cloud layer
    draw(camera,t,look,cloud){
      U.uTime.value=t;U.uUnproject.value.copy(camera.projectionMatrixInverse);U.uTurn.value.setFromMatrix4(turn.extractRotation(camera.matrixWorld))
      for(const [k,c] of [['Zenith',look.zenith],['Horizon',look.horizon],['Haze',look.haze],['Glow',look.glow],['Cream',look.cream],['Mid',look.mid],['Shade',look.shadow]])U['u'+k].value.copy(c)
      U.uSunTint.value.copy(look.sun).multiplyScalar(look.landSun);U.uSkyTint.value.copy(look.sky).multiplyScalar(look.landSky)
      U.uNight.value=look.night;U.uSun.value.copy(look.sunAt);U.uDisc.value.copy(look.disc);U.uDiscOn.value=look.discOn;U.uMoonOn.value=look.moon;U.uLights.value.copy(look.lights);U.uVeil.value=look.veil;U.uShadows.value=look.shadows
      U.uAt.value.set(cloud.x,cloud.y,cloud.z);U.uHoles.value=cloud.holes;U.uCover.value=cloud.cover;U.uClear.value=max(.002,cloud.clear||0);U.uDrift.value=t*.045
      stars.visible=look.night>.02&&!!stars.userData.ready
      cover.visible=baked>size[1]*2
      if(cover.visible){const keep=renderer.getRenderTarget();for(const [m,r] of [[march,small],[smooth3,even]]){quad.material=m;renderer.setRenderTarget(r);renderer.render(stage,lens)}renderer.setRenderTarget(keep)}
    }}
}
