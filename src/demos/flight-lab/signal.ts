import { Tracker, noise } from './models.mjs'
import { face, panel } from '../../lib/panel'
const root=document.querySelector<HTMLElement>('#signal')!
const el=(id:string)=>root.querySelector<HTMLElement>('#'+id)!
const value=(id:string)=>Number((el(id) as HTMLInputElement).value)
const screen=root.querySelector('canvas')!, c=screen.getContext('2d')!
const W=screen.width,H=screen.height,dt=.1,tau=2*Math.PI
const map=document.createElement('canvas')
map.width=W;map.height=H
const bg=map.getContext('2d')!
const ink=panel.sea,gold=panel.saffron
function circle(ctx:CanvasRenderingContext2D,x:number,y:number,r:number){
  ctx.beginPath();ctx.arc(x,y,r,0,tau)
}
function chart(){
  bg.translate(W/2,H/2)
  const wash=bg.createRadialGradient(0,0,30,0,0,760)
  wash.addColorStop(0,panel.wash);wash.addColorStop(1,panel.deep)
  bg.fillStyle=wash;bg.fillRect(-W/2,-H/2,W,H)
  bg.strokeStyle='#b9d4ff1f'
  for(let n=0;n<22;n++){
    bg.beginPath();bg.moveTo(n*60-W/2,-H/2);bg.lineTo(n*60-W/2,H/2)
    bg.moveTo(-W/2,n*60-H/2);bg.lineTo(W/2,n*60-H/2);bg.stroke()
  }
  for(let j=1;j<8;j++){
    circle(bg,0,0,j*100);bg.strokeStyle='#b9d4ff48';bg.lineWidth=1.5;bg.stroke()
    for(let i=0;i<120;i++){
      const a=i*tau/120,r=100*j
      bg.beginPath();bg.moveTo(r*Math.cos(a),r*Math.sin(a))
      const q=r+(i%10===0?14:i%5===0?8:4)
      bg.lineTo(q*Math.cos(a),q*Math.sin(a));bg.stroke()
    }
  }
  bg.font=face(23);bg.fillStyle=panel.faint
  for(let i=1;i<6;i++)bg.fillText(i*100+' m',100*i-28,-15)
  bg.textAlign='center';bg.font='400 30px Federo, serif';bg.fillText('N',0,-333)
  for(let i=0;i<12;i++){
    bg.rotate(tau/12);bg.beginPath();bg.moveTo(0,0);bg.lineTo(800,0);bg.stroke()
  }
}
type Point=number[]
let filter:Tracker,rng=noise(71),course=0,frame=0,silent=false,age=0
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,visible=false
const trail:Point[]=[],readings:(Point|null)[]=[],track:Point[]=[]
function route(t:number){
  const a=.448*t
  return [412*Math.sin(a),course?242*Math.cos(a):188*Math.sin(2*a)]
}
function step(){
  const p=route(++frame*dt),sigma=value('noise')
  const r=p.map(x=>x+sigma*rng())
  age=silent?age+dt:0
  filter.step(dt,silent?null:r,sigma,value('process'))
  readings.push(silent?null:r);trail.push(p);track.push(filter.x.slice())
  if(trail.length>140){trail.shift();track.shift();readings.shift()}
}
function draw(){
  c.drawImage(map,0,0);c.save();c.translate(W/2,H/2)
  const p=trail[trail.length-1],q=filter.x
  const radius=Math.sqrt(-2*Math.log(.05)*Math.max(0,filter.a))
  const dist=Math.hypot(q[0]-p[0],q[1]-p[1])
  const sweep=frame*.071
  if(!silent){
    const gradient=c.createConicGradient(sweep,0,0)
    gradient.addColorStop(0,'#a9ccff00');gradient.addColorStop(.82,'#a9ccff00');gradient.addColorStop(1,'#a9ccff2b')
    c.fillStyle=gradient;c.fillRect(-W/2,-H/2,W,H)
    c.strokeStyle='#a9ccff88';c.beginPath();c.moveTo(0,0);c.lineTo(800*Math.cos(sweep),800*Math.sin(sweep));c.stroke()
  }
  readings.forEach((r,i)=>{
    if(!r)return
    c.globalAlpha=.19+.81*i/readings.length
    circle(c,r[0],r[1],3.8);c.fillStyle=panel.cloud;c.fill()
  })
  c.globalAlpha=1
  function stroke(points:Point[],color:string,dash:number[]){
    c.lineWidth=4;c.strokeStyle=color;c.setLineDash(dash)
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
  }
  stroke(trail,gold,[13,8]);stroke(track,ink,[])
  circle(c,q[0],q[1],radius);c.fillStyle='#5fd0c526';c.fill();c.strokeStyle=ink;c.lineWidth=2.3;c.stroke()
  circle(c,q[0],q[1],7);c.fillStyle=ink;c.fill()
  // Pin a lost track to the edge so the direction remains legible even in a long outage.
  const r=Math.max(Math.abs(q[0])/(W/2-42),Math.abs(q[1])/(H/2-42))
  if(r>1){
    c.save();c.translate(q[0]/r,q[1]/r);c.rotate(Math.atan2(q[1],q[0]))
    c.beginPath();c.moveTo(17,0);c.lineTo(-11,12);c.lineTo(-11,-12);c.closePath();c.fill();c.restore()
  }
  const past=trail[trail.length-2]
  c.translate(p[0],p[1]);c.rotate(Math.atan2(p[1]-past[1],p[0]-past[0]))
  c.beginPath();c.moveTo(27,0);c.lineTo(-16,-19);c.lineTo(-8,0);c.lineTo(-16,19);c.closePath()
  c.lineWidth=3;c.strokeStyle=panel.navy;c.fillStyle=gold;c.fill();c.stroke();c.restore()
  c.fillStyle=silent?gold:panel.cloud;c.font=face(26,600)
  c.fillText(silent?'Prediction only':'Tracking',32,47)
  c.fillText((frame*dt).toFixed(1)+' s',32,H-30)
  el('error').textContent=dist.toFixed(1)+' m'
  el('radius').textContent=radius.toFixed(1)+' m'
  el('age').textContent=age?age.toFixed(1)+' s ago':'Now'
}
function toggle(on:boolean){
  silent=on
  el('cut').textContent=on?'Restore radar':'Cut radar'
  el('mode').textContent=on?'Radar off':'Radar on'
}
function reset(){
  toggle(false);frame=0;rng=noise(71);filter=new Tracker(route(0))
  readings.length=trail.length=track.length=0
  for(let i=0;i<96;i++)step()
  draw()
}
function play(stop:boolean){
  paused=stop;el('pause').textContent=stop?'Play':'Pause'
}
el('step').onclick=()=>{play(true);step();draw()}
el('pause').onclick=()=>play(!paused)
el('cut').onclick=()=>{toggle(!silent);if(paused)step();draw()}
el('reset').onclick=reset
const buttons=el('course').querySelectorAll('button')
buttons.forEach((b,i)=>b.onclick=()=>{
  course=i;buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));reset()
})
function controls(){
  el('sigma').textContent=value('noise')+' m'
  el('accel').textContent=value('process')+' m/s²'
}
for(const id of ['noise','process'])el(id).oninput=()=>{controls();if(paused)reset()}
controls();reset();play(paused)
// the chart carries lettering, so it is drawn once the typefaces are in
Promise.all(['500 23px Ysabeau','600 26px Ysabeau','400 30px Federo'].map(f=>document.fonts.load(f))).catch(()=>{}).then(()=>{chart();draw()})
new IntersectionObserver(([e])=>visible=e.isIntersecting).observe(screen)
setInterval(()=>{if(!paused&&visible&&!document.hidden){step();draw()}},100)
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>play(e.matches))
