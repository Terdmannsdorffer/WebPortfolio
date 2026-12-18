// node scripts/qa-flight-lab.mjs
import assert from 'node:assert/strict'
import { search, Tracker, noise } from '../src/demos/flight-lab/models.mjs'

const gaussian = noise(312)
for (let i=0;i<120;i++) {
  const w = 13+i%7
  const weights = Uint8Array.from({length:w*11},()=>Math.min(9,Math.floor(Math.abs(gaussian())*3.5)))
  const goal = weights.length-1
  weights[0]=weights[goal]=1
  // Reference with no priority queue. Relax all edges until the costs stabilize.
  const best = new Float64Array(weights.length).fill(Infinity)
  best[0]=0
  let changed=true
  while(changed) {
    changed=false
    for(let k=1;k<weights.length;k++) {
      if(!weights[k])continue
      const next=weights[k]+Math.min(best[k-w]??Infinity,best[k+w]??Infinity,
        k%w?best[k-1]:Infinity,k%w===w-1?Infinity:best[k+1])
      if(next<best[k]){best[k]=next;changed=true}
    }
  }
  for(const heuristic of [false,true]) {
    const {order,path,cost} = search(weights,w,0,goal,heuristic)
    assert.equal(cost,best[goal])
    assert.equal(new Set(order).size,order.length)
    if(!Number.isFinite(cost)){assert.equal(path.length,0);continue}
    assert.equal(path[0],0)
    assert.equal(path.at(-1),goal)
    let paid=0
    for(let j=1;j<path.length;j++){
      const a=path[j-1],b=path[j]
      assert.equal(Math.abs(a%w-b%w)+Math.abs(Math.floor(a/w)-Math.floor(b/w)),1)
      assert.ok(weights[b])
      paid+=weights[b]
    }
    assert.equal(paid,cost)
  }
}
const filter=new Tracker([0,0])
for(let j=1;j<=200;j++) filter.step(.1,[j*2,-j],5,0)
assert.ok(Math.abs(filter.v[0]-20)<.01)
assert.ok(Math.abs(filter.v[1]+10)<.01)
for(let j=0;j<30;j++){
  const a=filter.a
  filter.step(.1,null,5,80)
  assert.ok(filter.a>a)
  assert.ok(filter.a*filter.c-filter.b**2>=0)
}
const before=filter.a
filter.step(.1,[460,-230],5,80)
assert.ok(filter.a<before)
assert.ok(filter.a<=25)
console.log('120 terrains × 2 searches, path costs, tracking, dropout and recovery passed.')
