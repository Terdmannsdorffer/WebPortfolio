// A four-neighbour graph. The cost is paid on entry and is always at least one.
// Both searches share the heap tie-breaker, the graph and the stopping rule.
export function search(weights,width,source,goal,heuristic){
  const prev=new Int32Array(weights.length).fill(-1)
  const cost=new Float64Array(weights.length).fill(Infinity)
  const closed=new Uint8Array(weights.length)
  const front=[],order=[]
  const priority=i=>cost[i]+(heuristic?Math.abs(i%width-goal%width)+Math.abs(Math.floor(i/width)-Math.floor(goal/width)):0)
  const before=(a,b)=>a.f<b.f||a.f===b.f&&a.g>b.g
  function push(i){
    const v={i,f:priority(i),g:cost[i]}
    let j=front.length
    while(j){
      const k=(j-1)>>1
      if(!before(v,front[k]))break
      front[j]=front[k];j=k
    }
    front[j]=v
  }
  function pop(){
    const result=front[0],last=front.pop()
    if(front.length){
      let j=0
      while(2*j+1<front.length){
        let k=2*j+1
        if(k+1<front.length&&before(front[k+1],front[k]))k++
        if(!before(front[k],last))break
        front[j]=front[k];j=k
      }
      front[j]=last
    }
    return result.i
  }
  cost[source]=0;push(source)
  while(front.length){
    const i=pop()
    if(closed[i])continue
    closed[i]=1;order.push(i)
    if(i===goal)break
    for(const j of [i-width,i+width,i%width===0?-1:i-1,i%width===width-1?-1:i+1]){
      if(j<0||j>=weights.length||closed[j]||!weights[j])continue
      const next=cost[i]+weights[j]
      if(next<cost[j]){cost[j]=next;prev[j]=i;push(j)}
    }
  }
  const path=[]
  if(closed[goal])for(let i=goal;i>=0;i=prev[i])path.push(i)
  return {cost:cost[goal],path:path.reverse(),order}
}

// Two independent constant-velocity Kalman filters. Position and velocity are
// in chart units and seconds. Identical dynamics make the position ellipse round.
export class Tracker{
  constructor(p){
    this.x=p.slice();this.v=[0,0];this.a=0;this.b=0;this.c=120**2
  }
  step(dt,measurement,sigma,accel){
    const q=accel**2
    this.a+=2*dt*this.b+dt*dt*this.c+q*dt**4/4
    this.b+=dt*this.c+q*dt**3/2
    this.c+=q*dt*dt
    for(let i=0;i<2;i++)this.x[i]+=this.v[i]*dt
    if(!measurement)return
    const s=this.a+sigma**2,k=this.a/s,l=this.b/s
    for(let i=0;i<2;i++){
      const residual=measurement[i]-this.x[i]
      this.x[i]+=k*residual;this.v[i]+=l*residual
    }
    this.c-=l*this.b
    this.b*=1-k;this.a*=1-k
  }
}
export function noise(seed){
  function uniform(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed+.5)/4294967296}
  return ()=>Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform())
}
