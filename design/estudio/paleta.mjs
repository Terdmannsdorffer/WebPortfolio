// The materials every island shares, with wind in the foliage and moving light in the water.
import * as T from 'three'
import {finishMaterials} from './patinas.mjs'
import {garden} from './follaje.mjs'
export const surface=(opts={})=>new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:6,specular:0x090705,...opts})
export function palette(sheet){
  const materials={
    base:surface(),silk:surface({vertexColors:false,color:0xff4514}),
    red:surface({vertexColors:false,shininess:22,color:0xe02417,specular:0xa24830}),
    glow:surface({emissive:0xff9a16,emissiveIntensity:.38}),
    brass:surface({shininess:28,specular:0x824c0b}),
    lamp:surface({emissive:0xff9c1d,emissiveIntensity:.5}),
    water:surface({shininess:38,specular:0x308fbd})}
  const breeze={value:0}
  if(sheet)materials.base.userData.plant=garden({wind:breeze,sheet})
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
