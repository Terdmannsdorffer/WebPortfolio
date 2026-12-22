import * as T from 'three'
// Local contact shading from the perspective depth buffer, in scene units.
// Opposing samples cancel for flat surfaces. A small warm scatter softens sunlit edges.
export function finish(renderer,camera,{type=T.UnsignedByteType}={}){
  const target=new T.WebGLRenderTarget(1,1,{samples:4,type,depthTexture:new T.DepthTexture(1,1)})
  const lens=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const screen=new T.Scene()
  // A quarter-resolution separable filter keeps skylight out of the glow.
  const haze=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false}))
  const bloomPass=new T.Scene()
  const bloom={source:{value:null},axis:{value:new T.Vector2()},threshold:{value:1}}
  bloomPass.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:bloom,vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 p;uniform sampler2D source;uniform vec2 axis;uniform float threshold;
    vec3 sampleLight(vec2 u) {
      vec3 c=texture2D(source,u).rgb;
      float key=smoothstep(.72,.98,c.r)*smoothstep(.26,.76,c.g)*(1.-smoothstep(.06,.48,c.b));
      return c*mix(1.,key,threshold);
    }
    void main(){
      vec3 light=sampleLight(p)*.227;
      for(int i=1;i<=4;i++){
        float f=float(i);
        light+=(sampleLight(p+f*axis)+sampleLight(p-f*axis))*.223*exp(-.155*f*f);
      }
      gl_FragColor=vec4(light,1.);
    }`
  })))
  const uniforms={
    haze:{value:haze[1].texture},
    lightMap3D:{value:target.texture},zMap:{value:target.depthTexture},
    texel:{value:new T.Vector2()},clip:{value:new T.Vector2(camera.near,camera.far)},fade:{value:new T.Vector2(98,99)},
    grade:{value:0},veilAt:{value:new T.Vector4(0,0,1,1)},veilTint:{value:new T.Vector3(1,1,1)},veilOn:{value:new T.Vector2()}
  }
  // Contact shading at half size: the noise in it is smoothed away when it is laid over the picture.
  const contact=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type}),contactPass=new T.Scene()
  uniforms.contact={value:contact.texture};uniforms.soft={value:new T.Vector2()}
  const head=`uniform sampler2D zMap,lightMap3D,haze,contact;
    uniform vec2 texel,clip,fade,soft;
    uniform float grade;
    uniform vec4 veilAt;
    uniform vec3 veilTint;
    uniform vec2 veilOn;
    varying vec2 coord;
    float at(vec2 p){
      return clip.x*clip.y/(clip.y-texture2D(zMap,p).x*(clip.y-clip.x));
    }
`,flat='varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'
  contactPass.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,vertexShader:flat,fragmentShader:head+`
    float blocker(float z,vec2 dir,float size){
      float dz=z-at(coord+dir);
      return clamp((dz-.018)/size,-1.,1.)*(1.-smoothstep(.27,1.04,abs(dz)));
    }
    void main(){
      float z=at(coord);
      gl_FragColor=vec4(0.);
      if(z<fade.y){
        float d=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        vec2 axis=vec2(sin(d),cos(d));
        float occ=0.;
        vec3 shine=vec3(0.);
        for(int i=0;i<12;i++){
          float size=.044+float(i)*.023;
          vec2 stepUv=axis*texel*size/(z*texel.y*.67);
          occ+=max(0.,blocker(z,stepUv,size)+blocker(z,-stepUv,size));
          shine+=max(vec3(0.),texture2D(lightMap3D,coord+stepUv).rgb-.58);
          axis=mat2(-.737,.676,-.676,-.737)*axis;
        }
        gl_FragColor=vec4(min(vec3(1.),.088*shine),clamp(occ*.063,0.,.49)*2.);
      }
    }`
  })))
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,vertexShader:flat,fragmentShader:head+`
    void main(){
      float z=at(coord);
      vec3 lit=texture2D(lightMap3D,coord).rgb;
      if(z<fade.y){
        vec3 plain=lit;
        vec4 near=vec4(0.);float sum=0.;
        for(int i=0;i<4;i++){
          vec2 c=coord+soft*(vec2(i&1,i>>1)*2.-1.);
          float w=1./(.03+abs(at(c)-z));
          near+=texture2D(contact,c)*w;sum+=w;
        }
        near/=sum;
        lit*=1.-near.a*.5;
        lit+=.25*near.rgb;
        vec3 diffuse=vec3(.23,.26,.27)*lit;
        lit=mix(lit,lit*.924+vec3(dot(diffuse,vec3(.29))),.89);
        lit+=vec3(.003,.012,.019)*(1.-grade*.73);
        lit=mix(lit,plain,smoothstep(fade.x,fade.y,z));
      }
      vec3 gleam=texture2D(haze,coord).rgb;
      lit+=gleam*vec3(.81,.53,.24)*(.32+grade*.71);
      vec2 q=(coord-veilAt.xy)/veilAt.zw;
      float veil=veilOn.x*exp(-1.05*pow(dot(q,q),1.3));
      if(veil>.004){                                           // what is near is dimmed only by veilOn.y
        float behind=0.;
        for(int i=0;i<4;i++)behind+=smoothstep(7.,13.,at(coord+texel*(vec2(i&1,i>>1)-.5)));
        veil*=mix(veilOn.y,1.,behind*.25);
      }
      lit*=mix(vec3(1.),veilTint,veil);
      float menu=.80*smoothstep(.76,1.,coord.y);               // and always along the top, behind the menu
      lit*=mix(vec3(1.),veilTint*min(1.,.22/dot(veilTint,vec3(.2126,.7152,.0722))),max(0.,menu-veil)/(1.-min(veil,.99)*.8));
      gl_FragColor=vec4(lit,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;   // keeps the sky from banding
    }`
  }))
  screen.add(quad)
  return {
    // the programs for what the picture shows, and for the passes over it
    warm(scene,what){
      const keep=renderer.getRenderTarget(),a=[[target,what,camera,scene],[haze[0],bloomPass,lens],[contact,contactPass,lens],[null,screen,lens]].map(([into,...q])=>{renderer.setRenderTarget(into);return renderer.compileAsync(...q)})
      renderer.setRenderTarget(keep);return Promise.all(a)
    },
    // contact shading belongs to what is near: let haze swallow it
    fade(from,to){uniforms.fade.value.set(from,to)},
    // the light drops where words are set over the picture, so that white can be read on it
    veil(x,y,rx,ry,tint,on,near){uniforms.veilAt.value.set(x,y,rx,ry);uniforms.veilTint.value.set(tint.r,tint.g,tint.b);uniforms.veilOn.value.set(on,near)},
    resize(){
      const res=renderer.getDrawingBufferSize(new T.Vector2())
      for(const h of haze)h.setSize(Math.ceil(res.x/4),Math.ceil(res.y/4))
      contact.setSize(Math.ceil(res.x/2),Math.ceil(res.y/2));uniforms.soft.value.set(1/contact.width,1/contact.height)
      target.setSize(res.x,res.y);uniforms.texel.value.set(1/res.x,1/res.y)
    },
    render(scene,night){
      uniforms.grade.value=night
      renderer.setRenderTarget(target);renderer.render(scene,camera)
      for(let i=0;i<2;i++){
        bloom.source.value=(i?haze[0]:target).texture
        bloom.axis.value.set(i?0:1.53/haze[i].width,i?1.53/haze[i].height:0)
        bloom.threshold.value=1-i
        renderer.setRenderTarget(haze[i]);renderer.render(bloomPass,lens)
      }
      renderer.setRenderTarget(contact);renderer.render(contactPass,lens)
      renderer.setRenderTarget(null);renderer.render(screen,lens)
    }
  }
}
