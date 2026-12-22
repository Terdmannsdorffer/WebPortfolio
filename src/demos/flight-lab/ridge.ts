import { search } from './models.mjs'
import { map, panel } from '../../lib/panel'
const root=document.querySelector<HTMLElement>('#ridge')!
const get=(id:string)=>root.querySelector<HTMLElement>('#'+id)!
const screen=root.querySelector('canvas')!, c=screen.getContext('2d')!
const relief=document.createElement('canvas')
const W=relief.width=screen.width,H=relief.height=screen.height
const w=65,h=39,u=W/w,weights=new Uint8Array(w*h),blocks=new Uint8Array(w*h)
let seed=0,brush=0,method=0,source=0,goal=0,frame=0,focus=19*w+32,cursor=false
let results:ReturnType<typeof search>[]=[]
const point=(i:number)=>[(i%w+.5)*u,(Math.floor(i/w)+.5)*u] as const
function surface(x:number,y:number){
  const a=seed*3.01
  const ridge=(x0:number,y0:number,s:number,r:number)=>Math.exp(-(((x-x0)/s)**2+((y-y0)/r)**2))
  return Math.min(.999,Math.max(0,
    .18+.53*ridge(22+6*Math.sin(y*.14+a),10,5,17)+.6*ridge(39+5*Math.sin(y*.15-a),30,6,15)
    +.44*ridge(7,3,8,11)+.42*ridge(62,33,12,8)
    +.11*Math.cos(.24*x-.16*y+a)+.09*Math.sin(.34*x+.28*y+a)
    +.035*Math.sin(.81*x-.46*y+.9*a)+.019*Math.cos(x*.87+y*.92)))
}
function terrain(){
  const colors=[[112,193,183],[153,205,179],[213,225,161],[242,214,138],[239,180,109],[222,126,86],[177,93,69],[174,119,101],[255,242,204]]
  const ctx=relief.getContext('2d')!,data=ctx.createImageData(W,H)
  const levels=new Float32Array(W*H)
  for(let i=0;i<levels.length;i++)levels[i]=surface((i%W)/u,Math.floor(i/W)/u)
  for(let i=0;i<levels.length;i++){
    const value=levels[i],prev=levels[i-1]??value,above=levels[i-W]??value
    const line=Math.floor(value*24)!==Math.floor(prev*24)||Math.floor(value*24)!==Math.floor(above*24)
    const light=Math.min(1.16,.997+(value*2-prev-above)*7)*(line?.69:1)+.024*Math.sin(i*342.98)
    const rgb=colors[Math.floor(value*9)]
    for(let k=0;k<3;k++)data.data[4*i+k]=rgb[k]*light
    data.data[4*i+3]=255
  }
  ctx.putImageData(data,0,0)
  ctx.fillStyle='#183d4466'
  for(let i=0;i<w*h;i++){
    const [x,y]=point(i)
    weights[i]=1+Math.floor(surface(x/u,y/u)*9)
    ctx.fillRect(x-1,y-1,2,2)
  }
}
function draw(n=Infinity){
  c.drawImage(relief,0,0)
  const {path,order}=results[method]
  for(let i=0;i<blocks.length;i++)if(blocks[i]){
    const [x,y]=point(i);c.fillStyle=map.closed;c.fillRect(x-u/2-.5,y-u/2-.5,u+1,u+1)
    c.strokeStyle=map.hatch;c.lineWidth=1.6;c.beginPath();c.moveTo(x-5,y+5);c.lineTo(x+5,y-5);c.stroke()
  }
  for(let j=0;j<Math.min(n,order.length);j++){
    const [x,y]=point(order[j])
    c.fillStyle='#0d41543d';c.fillRect(x-u/2,y-u/2,u+.3,u+.3)
    c.fillStyle=map.seen;c.beginPath();c.arc(x,y,2.5,0,7);c.fill()
  }
  if(n>=order.length&&path.length){
    c.beginPath()
    path.forEach((i:number,j:number)=>j?c.lineTo(...point(i)):c.moveTo(...point(i)))
    c.lineJoin='round';c.strokeStyle=map.halo;c.lineWidth=14;c.stroke()
    c.strokeStyle=map.route;c.lineWidth=7;c.stroke()
  }
  for(const i of [source,goal]){
    const [x,y]=point(i)
    c.save();c.translate(Math.max(27,Math.min(W-27,x)),Math.max(27,Math.min(H-27,y)))
    c.fillStyle=panel.navy;c.strokeStyle=panel.cloud;c.lineWidth=4
    c.beginPath();c.arc(0,0,24,0,7);c.fill();c.stroke()
    c.font='400 32px Federo, serif';c.fillStyle=panel.cloud;c.textAlign='center';c.fillText(i===source?'A':'B',0,10);c.restore()
  }
  if(cursor){
    const [x,y]=point(focus)
    c.strokeStyle=map.aim;c.lineWidth=5;c.strokeRect(x-u/2,y-u/2,u,u)
  }
}
function replay(){
  cancelAnimationFrame(frame)
  const start=performance.now()
  const tick=(now:number)=>{
    const n=Math.max(0,Math.floor((now-start)*1.16))
    draw(n)
    if(n<results[method].order.length)frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
}
function solve(){
  cancelAnimationFrame(frame)
  const grid=weights.map((x,i)=>blocks[i]?0:x)
  results=[true,false].map(h=>search(grid,w,source,goal,h))
  const [a,d]=results
  get('cost').textContent=Number.isFinite(a.cost)?String(a.cost):'No route'
  get('astar').textContent=a.order.length.toLocaleString('en')
  get('dijkstra').textContent=d.order.length.toLocaleString('en')
  const delta=d.order.length-a.order.length
  get('effort').textContent=!a.path.length?'No crossing. Erase a gap to reopen the pass.':delta===0?'Both explored the same number of cells.':'A* visited '+Math.abs(delta)+' '+(delta>0?'fewer':'more')+' cells.'
  draw()
}
function paint(i:number){
  if(brush<2){if(i!==goal&&i!==source)blocks[i]=Number(brush===0)}
  else if(!blocks[i]){
    if(brush===2&&i!==goal)source=i
    if(brush===3&&i!==source)goal=i
  }
}
let previous=-1,pen=-1
function stroke(ev:PointerEvent){
  const r=screen.getBoundingClientRect()
  const x=Math.min(w-1,Math.max(0,Math.floor((ev.clientX-r.left)*w/r.width)))
  const y=Math.min(h-1,Math.max(0,Math.floor((ev.clientY-r.top)*h/r.height)))
  if(previous===x+y*w)return
  if(previous>=0&&brush<2){
    const a=previous%w,b=Math.floor(previous/w),steps=Math.max(Math.abs(a-x),Math.abs(b-y))
    for(let j=1;j<steps;j++)paint(Math.round(a+(x-a)*j/steps)+w*Math.round(b+(y-b)*j/steps))
  }
  previous=focus=x+y*w;paint(focus);solve()
}
screen.onpointerdown=e=>{
  if(pen!==-1)return
  pen=e.pointerId;screen.setPointerCapture(pen);cursor=false;previous=-1;stroke(e)
}
screen.onpointermove=e=>{if(e.pointerId===pen)stroke(e)}
screen.onlostpointercapture=()=>pen=-1
screen.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Enter'].includes(e.key))return
  e.preventDefault();cursor=true
  if(e.key==='ArrowLeft'&&focus%w)focus--
  if(e.key==='ArrowRight'&&focus%w!==w-1)focus++
  if(e.key==='ArrowUp'&&focus>=w)focus-=w
  if(e.key==='ArrowDown'&&focus<w*(h-1))focus+=w
  if(e.key===' '||e.key==='Enter')paint(focus)
  solve()
}
screen.onblur=()=>{cursor=false;draw()}
for(const group of ['algorithm','brush']){
  const buttons=get(group).querySelectorAll('button')
  buttons.forEach((b,i)=>b.onclick=()=>{
    buttons.forEach(el=>el.setAttribute('aria-pressed',String(b===el)))
    if(group==='brush')brush=i
    else {method=i;draw();if(!matchMedia('(prefers-reduced-motion: reduce)').matches)replay()}
  })
}
function reset(){
  blocks.fill(0);source=26*w+6;goal=10*w+58;terrain();solve()
}
get('terrain').onclick=()=>{seed++;reset()}
get('reset').onclick=()=>{seed=0;reset();get('brush').querySelector('button')!.click()}
get('replay').onclick=replay
reset()
document.fonts.load('400 32px Federo').then(()=>draw(),()=>{})
