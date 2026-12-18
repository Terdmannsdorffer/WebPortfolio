import * as T from 'three'
import {rand,seed} from './taller.mjs'
// March through a sunlit cloud field at half resolution. The sun, cloud shadows
// and gaps in the cloud deck are functions of a ray in the 3D scene.
const fragment=`
varying vec2 coord;
uniform highp sampler3D volume;
uniform vec3 zenith,horizon,cream,shadow,glow;
uniform float time,night,sunset;
uniform vec2 aspect;
uniform mat3 axes;
float noise3(vec3 p){return textureLod(volume,p/64.,0.).r;}
float density(vec3 p){
  vec3 q=p*vec3(.354,.36,.354);
  q.x+=time*.024;
  float n=noise3(q)*.52 + noise3(q*2.16+1.)*.252 + noise3(q*4.47)*.119 + noise3(q*9.4+3.)*.078 + noise3(q*16.)*.031;
  return (n-.48)*6.9-abs(p.y+5.38)*.32+.27;
}
float star(vec2 uv) {
  vec2 id=floor(uv);
  float n=fract(sin(dot(id,vec2(43.1,99.3)))*1813.099);
  float r=length(fract(uv)-.5);
  return step(.976,n)*(1.-smoothstep(0.,.15,r))*(.81+.19*cos(time+n*1793.));
}
// Layered mountain ridges. Their angular positions remain anchored to the sky.
float ridge(float u) {
  return abs(fract(u)-.5)*2.;
}
float silhouette(float u){
  float h=ridge(u*2.78)*.102+ridge(u*6.43+.42)*.046;
  h+=ridge(u*13.73+.53)*.039+ridge(u*27.1)*.015;
  h+=ridge(u*43.9+.34)*.012+ridge(137.*u)*.005+ridge(256.*u)*.003;
  return h;
}
vec3 crest(vec3 above,vec3 ray,float layer) {
  float x=atan(ray.x,-ray.z);
  float u=x*(1.0-.24*layer)+layer*.83+.45;
  float y=ray.y+.148+.057*layer;
  float peak=silhouette(u);
  float depth=peak-y;
  if(depth<-.004)return above;
  float spine=silhouette(u+.67*depth)-silhouette(u-.52*depth-.009);
  float jagged=noise3(vec3(u*126.,11.,depth*16.));
  float light=smoothstep(-.028,.045,spine+jagged*.015);
  float snow=light*smoothstep(.078,.146,y-spine*.17+jagged*.039);
  vec3 farRock=mix(shadow,zenith,.46)*(.71+.29*light);
  vec3 cliff=mix(farRock,cream,snow*.86);
  cliff=mix(horizon,cliff,.27+layer*.19+.05*night);
  return mix(above,cliff,smoothstep(-.001,.001,depth));
}
void main(){
  vec2 clip=(coord-.5)*aspect;
  vec3 ray=normalize(axes*vec3(clip,-1.));
  vec3 sun=normalize(vec3(-.48,.55,-.76));
  float skyY=smoothstep(-.16,.46,ray.y+.13);
  vec3 sky=mix(horizon,zenith,skyY);
  float distSun=length(ray-sun);
  sky+=glow*(.076/(.17+distSun*distSun))+.63*glow*pow(max(0.,dot(ray,sun)),23.);
  float high=noise3(ray*vec3(6.,35.,5.)+vec3(time*.008,0.,0.));
  high+=.43*noise3(ray*vec3(16.,70.,14.));
  sky=mix(sky,cream,.27*smoothstep(.9,1.29,high)*skyY);
  if(night>.01)sky+=night*(star(ray.xy*92.)+star(ray.xy*181.)*.67);
  vec2 uv=vec2(atan(ray.x,-ray.z),asin(ray.y));
  // Lower the celestial bodies toward the horizon in portrait to clear the title.
  float portrait=1.-smoothstep(.82,1.08,aspect.x);
  vec2 moon=uv-vec2(.038,.182-.196*portrait);
  float disc=length(moon);
  if(night>.01){
    float mask=1.-smoothstep(.033,.035,disc);
    float bite=smoothstep(.027,.029,length(moon-vec2(.012,.01)));
    sky+=vec3(.36,.65,.86)*.22*exp(-14.*disc);
    sky=mix(sky,vec3(.98,1.,.94),mask*bite*night);
  }
  if(sunset>.01){
    vec2 d=uv-vec2(.028,.072-.103*portrait);
    float r=length(d);
    sky+=vec3(1.,.44,.14)*exp(-7.*r)*.74;
    sky=mix(sky,vec3(1.0,.96,.69),1.-smoothstep(.047,.049,r));
  }
  sky=crest(crest(sky,ray,0.),ray,1.);
  float beams=.28*sin((ray.x+ray.y*.52)*47.)+.27*sin((ray.x+ray.y*.5)*62.)+.32*sin((ray.x+ray.y*.54)*133.);
  sky+=glow*(1.-night)*max(0.,beams)*.07*exp(-2.82*abs(ray.x+.61));
  vec4 layer=vec4(0.);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float travel=5.4+.29*jitter;
  for(int i=0;i<49;i++){
    vec3 p=vec3(5.6+time*.044,0.,-.32)+ray*travel;
    if(p.y< -12. || p.y>3. || layer.a>.991)break;
    float k=density(p);
    if(k>.0){
      float lightNear=density(p+sun*.51);
      float lightFar=density(p+sun*1.16);
      float direct=clamp((k-lightNear)*.76+(k-lightFar)*.29+.23,0.,1.);
      float lit=clamp(.34+.41*direct+.092*(p.y+5.25)-.086*k,0.,1.);
      lit=mix(lit,smoothstep(.21,.77,lit),.31);
      vec3 col=mix(shadow,cream,lit);
      col+=glow*.24*pow(direct,3.)+.22*cream*(1.-smoothstep(.0,.17,k))*direct;
      col=mix(col,horizon,.67*smoothstep(6.,28.,travel));
      float a=(1.-layer.a)*clamp(k*1.13,0.,1.);
      layer+=vec4(col,1.)*a;
    }
    travel+=max(.238+travel*.012,-k*.82);
  }
  vec3 c=layer.rgb+(1.-layer.a)*sky;
  gl_FragColor=vec4(c,1.);
}
`
export function atmosphere(renderer){
  seed(16)
  const size=64,bytes=Uint8Array.from({length:size**3},()=>rand(0,256))
  const vol=new T.Data3DTexture(bytes,size,size,size)
  vol.format=T.RedFormat;vol.minFilter=vol.magFilter=T.LinearFilter
  vol.wrapS=vol.wrapT=vol.wrapR=T.RepeatWrapping;vol.needsUpdate=true
  const target=new T.WebGLRenderTarget(650,400,{depthBuffer:false})
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const uniforms={volume:{value:vol},axes:{value:new T.Matrix3()},aspect:{value:new T.Vector2()},time:{value:0},night:{value:0},sunset:{value:0}}
  for(const k of ['zenith','horizon','cream','shadow','glow'])uniforms[k]={value:new T.Color()}
  const sky=new T.Scene()
  sky.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fragment
  })))
  return {
    texture:target.texture,
    resize(w,h){
      const r=Math.min(.74,1080/w,810/h)
      target.setSize(Math.round(w*r),Math.round(h*r))
    },
    draw(t,sway,shift,style){
      uniforms.time.value=t;uniforms.night.value=style.night;uniforms.sunset.value=style.sunset||0
      uniforms.aspect.value.set(1.03*target.width/target.height,1.03)
      uniforms.axes.value.setFromMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(-.12+shift,sway,0,'YXZ')))
      for(const k of ['zenith','horizon','cream','shadow','glow'])uniforms[k].value.set(style[k])
      renderer.setRenderTarget(target);renderer.render(sky,camera);renderer.setRenderTarget(null)
    }
  }
}
