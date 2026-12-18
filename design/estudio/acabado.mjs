import * as T from 'three'
// Local contact shading from the perspective depth buffer, in scene units.
// Opposing samples cancel for flat surfaces. A small warm scatter softens sunlit edges.
export function finish(renderer,camera){
  const target=new T.WebGLRenderTarget(1,1,{samples:4,depthTexture:new T.DepthTexture(1,1)})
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
    texel:{value:new T.Vector2()},clip:{value:new T.Vector2(camera.near,camera.far)},
    grade:{value:0}
  }
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D zMap,lightMap3D,haze;
    uniform vec2 texel,clip;
    uniform float grade;
    varying vec2 coord;
    float at(vec2 p){
      return clip.x*clip.y/(clip.y-texture2D(zMap,p).x*(clip.y-clip.x));
    }
    float blocker(float z,vec2 dir,float size){
      float dz=z-at(coord+dir);
      return clamp((dz-.018)/size,-1.,1.)*(1.-smoothstep(.27,1.04,abs(dz)));
    }
    void main(){
      float z=at(coord);
      vec3 lit=texture2D(lightMap3D,coord).rgb;
      if(z<99.){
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
        lit*=1.-clamp(occ*.063,0.,.49);
        lit+=.022*shine;
        vec3 diffuse=vec3(.23,.26,.27)*lit;
        lit=mix(lit,lit*.924+vec3(dot(diffuse,vec3(.29))),.89);
        lit+=vec3(.003,.012,.019)*(1.-grade*.73);
      }
      vec3 gleam=texture2D(haze,coord).rgb;
      lit+=gleam*vec3(.81,.53,.24)*(.32+grade*.71);
      gl_FragColor=vec4(lit,1.);
      #include <colorspace_fragment>
    }`
  }))
  screen.add(quad)
  return {
    resize(){
      const res=renderer.getDrawingBufferSize(new T.Vector2())
      for(const h of haze)h.setSize(Math.ceil(res.x/4),Math.ceil(res.y/4))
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
      renderer.setRenderTarget(null);renderer.render(screen,lens)
    }
  }
}
