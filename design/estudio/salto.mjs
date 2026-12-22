// Runs the fall away from the page: loads it, builds one island at a time, follows the scroll and keeps the frame rate.
// It lives in a worker when the browser can draw from one, and on the page when it cannot.
import {fall} from './caida.mjs'
const STEPS=[[1,1],[.86,.74],[.73,.54],[.61,.38],[.5,.26]]                 // picture size, cloud size
const get=url=>fetch(url).then(r=>{if(!r.ok)throw new Error(url+' '+r.status);return r})
const unzip=url=>get(url).then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
const next=f=>typeof requestAnimationFrame==='function'?requestAnimationFrame(f):setTimeout(()=>f(performance.now()),16)
const tick=()=>new Promise(next)

export async function leap(canvas,say,{files,phone=false,width,height,density,s:start=0,only=null,moon=null}){
  const F=fall(canvas,files,{phone,moon}),one=only!==null||moon!==null
  let target=start,s=start,past=0,v=0,seen=true,playing=true,quiet=0,last=0,busy=false,level=0,mean=16,frames=0,queued=false,dead=false,shown=false,named=false
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();dead=true;say({type:'fail',why:'context lost'})})
  const heart=!one||only===4?unzip(files.heart).then(b=>F.useHeart(new Uint8Array(b))):Promise.resolve()
  const figure=unzip(files.figure);heart.catch(()=>{});figure.catch(()=>{})
  F.resize(width,height,density)
  const near=Math.max(0,Math.min(6,Math.round(start)))
  F.warm().catch(()=>{});await tick()                                      // the graphics driver works on these meanwhile
  if(near===4)await heart
  F.make(moon!==null?7+moon:one?only:near)
  F.enter(await figure)
  await F.warm()
  while(!F.bake(phone?3:7))await tick()                                    // the clouds, a few slices per frame
  await F.ready
  // a page that opens on one stop only builds what its picture shows: the small islands, for the lab and the stop above it
  const waiting=one?(only===2||only===3?[7,8,9,10,11,12,13]:[]):[0,1,2,3,4,5,6,7,8,9,10,11,12,13].filter(i=>i!==near)
  const stopOf=i=>i>6?3:i,built=[0,1,2,3,4,5,6]
  const nextUp=()=>waiting.reduce((a,b)=>Math.abs(stopOf(b)-target-.4)<Math.abs(stopOf(a)-target-.4)?b:a)   // where you are headed comes first
  async function buildNext(){
    if(busy||dead||!waiting.length)return
    busy=true;const i=waiting.splice(waiting.indexOf(nextUp()),1)[0];if(stopOf(i)===4)await heart
    const o=F.make(i,false);await F.warm(o.g).catch(()=>{});o.on=true;busy=false;frames=0
  }
  // a critically damped spring turns the steps of a wheel into one movement
  function follow(dt){
    let d=s-target
    if(Math.abs(d)>1.35){s=target+Math.sign(d)*.42;v=0;d=s-target;F.reset()} // a long jump (a link, the End key) cuts to the arrival
    const w=6.4,e=Math.exp(-w*dt),k=(v+w*d)*dt;v=(v-w*k)*e;s=target+(d+k)*e
    if(Math.abs(s-target)<2e-5&&Math.abs(v)<1e-4){s=target;v=0}
  }
  function frame(now){
    queued=false;if(!seen||dead)return
    const ms=now-last
    if(ms<7.4){queue();return}                                              // 120 pictures a second are plenty
    last=now;const dt=Math.min(.05,ms/1000);follow(dt)
    const moving=Math.abs(v)>.004||Math.abs(s-target)>.0008
    if(!busy&&waiting.length&&(one||frames>6&&(!moving||Math.abs(stopOf(nextUp())-target)<.7)))buildNext()
    F.render(s,dt,{past:past*Math.max(0,Math.min(1,(s-5.7)/.3))});frames++
    if(!shown&&!(one&&waiting.length)){shown=true;say({type:'ready',stop:near})}
    // a stop keeps its still picture until everything that stands there has been drawn once
    if(!one&&built.length&&!busy)for(const k of built.filter(k=>!waiting.some(i=>stopOf(i)===k))){built.splice(built.indexOf(k),1);say({type:'built',stop:k})}
    const lab=(!one||only===3)&&Math.abs(s-3)<.4;if(lab||named)say({type:'spots',list:lab?[7,8,9,10,11,12,13].map(i=>F.spot(i)):[],w:lab?Math.abs(s-3):1});named=lab
    // slower than about 42 pictures a second for a while: draw fewer pixels
    if(ms<220&&frames>12){mean+=(ms-mean)*.05
      if(frames>70&&mean>23.5){frames=0;mean=16;if(level<STEPS.length-1){level++;F.quality(...STEPS[level])}else if(mean>60)say({type:'fail',why:'slow'})}}
    // paused: the world stands still unless the page is being scrolled
    quiet=moving?0:quiet+dt;if(playing||quiet<.6||!shown||waiting.length)queue()
  }
  function queue(){if(!queued&&seen&&!dead){queued=true;next(frame)}}
  queue()
  return m=>{
    if(m.type==='s'){target=Math.min(6,m.s);past=Math.max(0,m.s-6);quiet=0;queue()}
    else if(m.type==='point'){F.pointer.x=m.x;F.pointer.y=m.y;if(playing)queue()}
    else if(m.type==='size'){F.resize(m.width,m.height,m.density);quiet=0;queue()}
    else if(m.type==='play'){playing=m.on;quiet=0;last=performance.now();queue()}
    else if(m.type==='seen'){seen=m.on;last=performance.now();mean=16;frames=0;queue()}
  }
}
