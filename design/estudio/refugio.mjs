import {Sculpture,v,gold,bronze,rand,pick,PI,sin,cos,tau} from './taller.mjs'
import {cypress,tree} from './follaje.mjs'

// A small timber workshop on the lee side of a folded, snow-lined ridge.
export function refugio(s,g,m,anim){
  const ink=0x143d49,wood=0x713720,plaster=0xffe5ad,light=new Sculpture(),metal=new Sculpture()
  const ox=-.35
  for(let j=0;j<5;j++){
    const x=1.45*j-3,z=-2.6+.21*Math.abs(x),y=[3.4,5.07,4.2,6.52,3.75][j]
    const peak=v(x+.34,y,z),points=[],snow=[]
    for(let i=0;i<11;i++){
      const a=tau*i/11
      const p=v(x+rand(1.22,2.05)*cos(a),-.12,z+rand(.96,1.6)*sin(a))
      points.push(p); snow.push(peak.clone().lerp(p,rand(.19,.5)))
    }
    for(let i=0;i<11;i++){
      const k=(i+1)%11
      s.quad(points[i],points[k],snow[k],snow[i],pick([0x456077,0x6c7889,0x718894,0x344358]))
      s.tri(snow[i],snow[k],peak,i%3===1?0xaccddd:0xfff6dc)
    }
  }
  // Gabled roof, individually laid copper tiles, rafters, a round dormer and a porch.
  s.box(v(ox,1.91,0),3,2.03,2.18,plaster)
  for(const sign of [-1,1]){
    const z=sign*1.11
    s.tri(v(ox-1.5,2.89,z),v(ox+1.5,2.89,z),v(ox,4.32,z),plaster)
    for(let j=0;j<6;j++)s.box(v(ox-1.48+.592*j,1.97,z),.082,2.18,.1,wood)
    for(let j=0;j<3;j++)s.box(v(ox,1.04+.91*j,z),3.14,.104,.13,wood)
    s.box(v(ox+sign*.914,3.55,0),2.68,.16,3.02,wood,[0,0,-sign*.74])
    for(let i=0;i<10;i++)for(let j=0;j<14;j++)
      s.box(v(ox+sign*(i*.194+.055),4.54-i*.176,-1.43+j*.22),.298,.075,.215,pick([0xad3619,0xc44b1a,0xe45419,0xb13918]),[0,0,-sign*.62])
    s.rod(v(ox,4.43,z*1.36),v(ox+sign*1.9,2.73,z*1.36),.072,wood)
    for(let j=0;j<4;j++){
      const z=-.8+j*.52
      s.box(v(ox+1.51*sign,2.1,z),.086,1.1,.44,ink)
      light.box(v(ox+1.56*sign,2.08,z),.034,.89,.35,0xffb05c)
    }
    for(let i=0;i<2;i++){
      const x=ox+sign*(.65+.48*i)
      s.box(v(x,2.2,1.17),.42,1.02,.12,ink)
      for(let j=0;j<3;j++)light.box(v(x,1.89+j*.31,1.24),.33,.257,.032,0xffc959)
    }
    s.rod(v(ox+sign*1.37,.61,1.72),v(ox+sign*1.37,2.74,1.72),.074,wood)
  }
  s.box(v(ox,1.76,1.25),.68,1.76,.12,ink)
  for(let j=0;j<5;j++)s.box(v(ox-.24+j*.12,1.66,1.326),.088,1.21,.05,0x21636b)
  s.box(v(ox,2.81,1.48),3.35,.093,.98,0x227675,[.23,0,0])
  s.box(v(ox,.89,1.63),3.26,.16,1.02,wood)
  s.rod(v(ox,3.56,1.12),v(ox,3.56,1.24),.46,ink)
  metal.hoop(v(ox,3.56,1.26),.432,.036,gold)
  for(let j=0;j<12;j++)metal.ball(v(ox+.369*sin(j*PI/6),3.56+.369*cos(j*PI/6),1.27),.025,gold)
  const hand=new Sculpture()
  hand.rod(v(),v(0,.345,0),.025,plaster)
  hand.rod(v(),v(.19,.12,0),.032,gold)
  const hands=hand.mesh(g,m.brass)
  hands.position.set(ox,3.56,1.29)
  anim.push(t=>hands.rotation.z=-t*.13)
  s.box(v(ox-.88,4.02,-.7),.44,1.78,.48,wood)
  s.box(v(ox-.88,4.91,-.7),.54,.13,.59,ink)
  // The telescope sits on its own round terrace overlooking the landing.
  const at=v(2.47,1.9,.87)
  s.pillar(v(at.x,.42,at.z),1.18,1.24,.71,0xe4bb7d,18)
  for(let i=0;i<3;i++)metal.rod(at,v(at.x+.62*sin(tau*i/3),.78,at.z+.62*cos(tau*i/3)),.065,wood)
  const scope=new Sculpture(),axis=v(.76,.61,.21).normalize(),p=d=>axis.clone().multiplyScalar(d)
  scope.rod(p(-1.01),p(1.27),.114,ink,.356,24)
  for(let i=0;i<6;i++){
    const a=i*.426-.98
    scope.rod(p(a),p(a+.108),.17+i*.046,gold,.17+i*.046,19)
  }
  scope.rod(p(1.22),p(1.365),.421,bronze,.421,24)
  scope.rod(p(1.368),p(1.38),.34,0x32acae,.34,24)
  const lens=scope.mesh(g,m.brass)
  lens.position.copy(at)
  anim.push(t=>lens.rotation.y=-.24+.38*sin(.37*t))
  for(let i=0;i<13;i++)cypress(s,rand(-3.36,3.56),.11,rand(-2.57,-1.6),rand(1.27,2.98))
  tree(s,-2.88,.14,1.09,3.22,2)
  tree(s,3.53,.14,-.86,2.02,0)
  for(let i=0;i<12;i++){
    const x=(i%2?1:-1)*(1.03+.09*sin(i)),z=2.15+.42*Math.floor(i/2)
    s.pillar(v(x,.95-.159*Math.floor(i/2),z),.055,.074,.69,wood)
    light.ball(v(x,1.32-.159*Math.floor(i/2),z),.087,0xffad46)
  }
  // A spectacles sign, hung on two short brass chains from the porch.
  const rim=new Sculpture()
  for(const dir of [-1,1]){
    const x=dir*.535
    rim.hoop(v(x,0,0),.452,.049,ink)
    rim.hoop(v(x,0,.023),.425,.016,gold)
    rim.rod(v(x*1.85,.085,0),v(x*2.04,.138,0),.051,gold)
    rim.rod(v(x*2,.13,0),v(x*2,.525,-.018),.018,bronze)
    rim.tube([v(x-.32,.04,.012),v(x-.236,.215,.012),v(x-.098,.305,.012)],.023,0xffedaf)
  }
  rim.tube([v(-.11,.116,0),v(0,.183,0),v(.11,.116,0)],.039,ink)
  const sign=rim.mesh(g,m.brass)
  sign.position.set(ox,2.22,2.014)
  anim.push(t=>sign.rotation.x=.085*Math.sin(t*1.5))
  // An easel with a tiny ink panorama and a fan of illustrated cards.
  const pad=v(-2.07,1.17,2.59)
  for(const d of [-1,1])s.rod(v(pad.x+d*.53,.04,pad.z+.2),v(pad.x+d*.1,2.17,pad.z),.062,wood)
  s.rod(v(pad.x,.15,pad.z-.85),v(pad.x,1.82,pad.z),.07,wood)
  s.box(pad,1.36,1.04,.072,0xffedc1)
  s.box(v(pad.x,.618,pad.z+.067),1.56,.086,.21,wood)
  s.ball(v(pad.x+.29,1.41,pad.z+.044),.123,0xde5115)
  for(let j=0;j<3;j++){
    const x=pad.x-.57+.323*j,z=pad.z+.052+j*.007
    s.tri(v(x,.91,z),v(x+.226,1.26+(j%2)*.24,z),v(x+.53,.91,z),[ink,0x165961,0x368671][j])
  }
  for(let i=0;i<3;i++){
    const a=(1-i)*.29,p=v(1.9+.33*i,1.09+.09*(i%2),2.64+.09*i)
    s.box(p,.72,1.04,.046,0xf9d286,[0,0,a])
    s.box(p.clone().add(v(0,0,.03)),.63,.94,.024,[ink,0xb9371e,0x1a805f][i],[0,0,a])
    metal.hoop(p.clone().add(v(0,0,.061)),.21,.016,gold)
    metal.box(p.clone().add(v(0,0,.054)),.171,.171,.04,0xffefc8,[0,0,.785])
    s.rod(p,v(p.x,.1,p.z),.048,wood)
  }
  metal.mesh(g,m.brass);light.mesh(g,m.lamp)
}
