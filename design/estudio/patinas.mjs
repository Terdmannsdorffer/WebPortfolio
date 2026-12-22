import * as T from 'three'
import {seed,rand} from './taller.mjs'
const level=(a,x)=>{const i=Math.min(a.length-2,Math.floor(x));return a[i]+(a[i+1]-a[i])*(x-i)}

// Vary the paint in object space so the grain stays attached to a rotating model.
// One small tileable volume, sampled at different frequencies for stone, bark and brass.
export function finishMaterials(materials,wind) {
  const size=48
  seed(6541)
  const field=new T.Data3DTexture(Uint8Array.from({length:size**3},()=>Math.floor(rand(0,256))),size,size,size)
  field.format=T.RedFormat
  field.minFilter=field.magFilter=T.LinearFilter
  field.wrapS=field.wrapT=field.wrapR=T.RepeatWrapping
  field.needsUpdate=true
  const dark={value:0}
  for(const type of ['base','brass','red','silk']){
    const surface=materials[type],original=surface.onBeforeCompile.bind(surface)
    surface.customProgramCacheKey=()=>type+'-paint'
    surface.onBeforeCompile=(shader,renderer)=>{
      original(shader,renderer)
      Object.assign(shader.uniforms,{grit:{value:field},dark,clockWind:wind})
      shader.vertexShader='varying vec3 rawPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n rawPoint=position;')
      shader.fragmentShader=`
        uniform highp sampler3D grit;
        uniform float dark,clockWind;
        varying vec3 rawPoint;
        float sampleGrain(vec3 pos){return texture(grit,pos/48.).r;}
        `+shader.fragmentShader
      let effect=''
      if(type==='base'){
        effect=`
          vec3 pigment=diffuseColor.rgb;
          vec3 q=rawPoint;
          float strata=sampleGrain(q*vec3(2.2,16.0,2.6)+.81*sampleGrain(q*2.))-0.5;
          float fleck=sampleGrain(q*38.)-.5;
          float broad=sampleGrain(q*3.7+8.)-.5;
          float lush=step(pigment.b*3.1,pigment.g)*step(pigment.r*.52,pigment.g);
          float foot=1.-smoothstep(-1.05,.16,q.y);
          float litSide=1.-smoothstep(-.08,.42,q.y);
          vec3 rock=mix(vec3(.76,.85,1.18),vec3(.57,1.13,1.),smoothstep(-.22,.3,broad));
          float cut=smoothstep(.225,.32,abs(strata+.36*broad+fleck*.17));
          vec3 shadeStone=pigment*rock*(.99+.64*broad+.18*fleck-.25*cut);
          vec3 top=pigment*(1.+.28*broad+.17*strata+.115*fleck);
          float moss=smoothstep(.13,.36,broad+.18*strata)*smoothstep(-2.4,-.4,q.y);
          vec3 mossy=mix(shadeStone,vec3(.19,.239,.058),moss*.59);
          diffuseColor.rgb=mix(top,mossy,foot*(1.-lush));
          diffuseColor.rgb*=1.-.2*litSide*lush;
          diffuseColor.rgb+=lush*vec3(.035,.046,.003)*smoothstep(-.13,.27,broad);
        `
      }else if(type==='brass'){
        effect=`
          vec3 pat=rawPoint*vec3(5.,13.,4.);
          float age=sampleGrain(pat)*.67+sampleGrain(pat*3.3)*.33;
          float metal=smoothstep(.16,.41,diffuseColor.r)*step(diffuseColor.b,diffuseColor.g);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.046,.214,.173),smoothstep(.67,.89,age)*.87*metal);
        `
      }else if(type==='silk'){
        effect=`
          vec2 warp=rawPoint.xy;
          float border=smoothstep(.133,.153,abs(warp.y));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.5,.045),border);
        `
      }else{
        effect=`
          float fiber=sampleGrain(rawPoint*vec3(14.,26.,9.));
          diffuseColor.rgb*=.91+.15*fiber;
          diffuseColor.rgb.g+=.018*smoothstep(.3,.66,fiber);
        `
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+effect)
      let trim=''
      if(type==='base'){
        trim=`
          float foliage=step(pigment.b*3.1,pigment.g)*step(pigment.r*.42,pigment.g);
          float sunSide=smoothstep(-.3,.93,dot(normal,normalize(vec3(-.9,.73,-.4))));
          outgoingLight+=foliage*(.06+.19*sunSide)*pigment*(1.-.67*dark);
          outgoingLight+=foliage*edge*vec3(.21,.137,.029)*(1.-dark);
          outgoingLight+=vec3(.014,.054,.066)*foot*(1.-dark*.61);
          outgoingLight*=mix(1.,.77,1.-smoothstep(-4.9,-1.2,rawPoint.y));
        `
      }else if(type==='brass'){
        trim=`
          vec3 ray=reflect(-normalize(vViewPosition),normal);
          float skyBand=exp(-19.*abs(ray.y-.26))+.27*smoothstep(.36,.98,ray.y);
          outgoingLight+=metal*vec3(.84,.54,.12)*(.45+skyBand)*(.2+.9*edge+skyBand*.37);
        `
      }else if(type==='red'){
        trim='outgoingLight+=vec3(.56,.053,.011)*edge*(.86+sin(clockWind*6.25)*.12);'
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.7);
          ${trim}
          outgoingLight+=edge*vec3(.019,.033,.051);
          #include <opaque_fragment>
      `)
    }
  }
  return variant=>{
    dark.value=Math.max(0,variant-1)
    materials.lamp.emissiveIntensity=level([.12,.79,1.36],variant)
    materials.glow.emissiveIntensity=level([.56,.72,.93],variant)
  }
}
