// Draws one stop, holding still, for scripts/postcards.mjs. The still pictures come from the same scene as the live one.
import {fall} from './caida.mjs'
const canvas=document.querySelector('canvas'),q=new URLSearchParams(location.search),moon=q.has('moon')?+q.get('moon'):null
const unzip=async url=>new Response((await fetch(url)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
const files={height:'tierra/altura.webp',color:'tierra/color.avif',relief:'tierra/relieve.avif',streets:'tierra/calles.avif',leaves:'follaje/hojas.webp',dress:'viajero/viajero-color.avif',folds:'viajero/viajero-datos.avif',stars:'tierra/estrellas.bin'}
const F=fall(canvas,files,{moon,budget:9e6,heart:new Uint8Array(await unzip('/heart.bin'))})
F.resize(1280,720,1);while(!F.bake(8)){}
F.enter(await unzip('viajero/viajero-gz.bin'));await F.ready;F.sky.streets()
if(moon===null)for(let i=0;i<14;i++)F.make(i);else F.make(7+moon)
await new Promise(r=>setTimeout(r,900))
window.draw=async(s,w,h,frames=70)=>{
  canvas.style.cssText=`width:${w}px;height:${h}px`;F.resize(w,h,1);F.reset();for(let i=0;i<frames;i++)F.render(s,1/60);F.render(s,0)
  const b=await new Promise(r=>canvas.toBlob(r,'image/png'));await fetch('/save',{method:'POST',body:b})
}
document.title='ready'
