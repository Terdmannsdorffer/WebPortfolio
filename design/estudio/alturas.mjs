import {resident} from './espacio.mjs'
import * as T from 'three'
import {Sculpture,v,group,tau,PI,cos,sin,seed,pick,rand,skip,apart,stone,gold,bronze} from './taller.mjs'
import {tree,cypress,cushion,vine} from './follaje.mjs'

const jade=0x20665c,slate=0x304754,porcelain=0xffe6a9,red=0xbc4219
// A terraced crag with a lintel or grove, reached by a rising stone viaduct.
// All dimensions are in island-local coordinates so bridge and anchor move together.
export function heights(g,k,m,anim,falls){
  seed(8873+73*k)
  const s=new Sculpture(),lights=new Sculpture(),metal=new Sculpture()
  const side=[-1,1,-1,-1,-1,1][k], x=side*[5.25,4.95,5.8,5.12,5.8,5.5][k], z=[-3.9,-3.6,-2.9,-3.7,-3.4,-3.15][k]
  const y=[1.63,1.52,2.27,1.15,1.29,1.13][k]
  const stonework=k===1?slate:k===3?0x976442:0xeace93, edge=k===1?0x1d303d:0x967245
  const base=v(x,y,z)
  // Interlocking faces, talus, moss and hanging roots break up the rock profile.
  s.pillar(v(x,y-1.72,z),1.57,.33,3.24,slate,11)
  s.pillar(v(x,y-.12,z),1.58,1.69,.29,0x5d7530,13)
  for(let i=0;i<20;i++){
    const a=tau*i/20, d=v(cos(a),0,sin(a)), at=base.clone().addScaledVector(d,1.43)
    s.rod(base.clone().addScaledVector(d,rand(.47,1)).add(v(0,-rand(1.55,3.96),0)),at,.08,pick([slate,0x505558,0x706450]),rand(.32,.61),5)
    const hue=pick([0x729537,0x9faf36,0xd89c23]);skip(20)
    apart(i*37+k,()=>cushion(s,at,.52,.27,hue,{dense:1.3}))
    if(i%2===0){let n=0;while(n<rand(6,17)){skip(20);n++}apart(i*41+k,()=>vine(s,at.clone().addScaledVector(d,.44),d,n*.142))}
    if(i%3===1&&d.z<.5)cypress(s,at.x,at.y,at.z,rand(1.2,2.35))
  }
  // Direction and transverse offset of the masonry, including the arched soffit.
  const start=v(side*2.28,.4,-1.6),end=base.clone().add(v(-side*.57,.25,.28))
  const vec=end.clone().sub(start), across=v(vec.z,0,-vec.x).normalize()
  const pt=(u,h=0,w=0)=>start.clone().lerp(end,u).addScaledVector(across,w).add(v(0,h,0))
  const angle=Math.atan2(vec.x,vec.z)
  for(let j=0;j<16;j++){
    const u=(j+.5)/16
    const depth=.49+1.75*(1-Math.sqrt(Math.max(0,1-(2*u-1)**2)))
    s.box(pt(u,-depth/2),1.03,depth,vec.length()/16+.013,j%2?stonework:edge,[0,angle,0])
    s.box(pt(u,.04),1.21,.153,vec.length()/16+.05,stonework,[0,angle,0])
    for(const f of [-1,1]){
      s.box(pt(u,.206,.51*f),.17,.24,vec.length()/16+.04,edge,[0,angle,0])
      if(j%4===0){
        s.pillar(pt(u,.42,.5*f),.077,.105,.62,bronze,6)
        lights.ball(pt(u,.77,.5*f),.101,porcelain)
      }
    }
  }
  for(const f of [-1,1])s.rod(pt(0,.56,.5*f),pt(1,.56,.5*f),.038,bronze)
  s.pillar(base.clone().add(v(0,.13,0)),1.33,1.47,.32,stonework,12)
  if(k===4){
    tree(s,x,y+.19,z,4.95,1)
    tree(s,x+.88,y+.2,z-.61,3.71,0)
    for(let i=0;i<9;i++){
      const a=tau*i/9
      s.tube([v(x,y+1.3,z),v(x+cos(a),y+.38,z+sin(a)),v(x+1.71*cos(a),y+.17,z+1.71*sin(a)),v(x+1.52*cos(a),y-2.2,z+1.52*sin(a))],u=>.163*(1-u)+.019,0x68432a,5,10)
    }
  }else if(k===1||k===5){
    for(let j=-1;j<=1;j++){
      const h=(j===0?4.36:j===1?2.2:2.91),xp=x+j*.72,zp=z+j*.25
      if(k===1){
        s.box(v(xp,y+h/2,zp),.56,h,.55,slate)
        for(let i=0;i<6;i++)metal.box(v(xp,y+h-i*.143,zp),.61,.061,.61,bronze)
        lights.box(v(xp,y+h/2,zp+.28),.094,h*.84,.015,gold)
        metal.pillar(v(xp,y+h+.41,zp),.014,.43,.88,gold,4)
      }else{
        s.pillar(v(xp,y+h/2,zp),.06,.22,h,porcelain,8)
        metal.hoop(v(xp,y+h,zp),.62,.045,gold,[0,.46,0],24)
        lights.ball(v(xp,y+h,zp),.14,porcelain)
        for(let q of [-1,1])s.tube([v(xp+.33*q,y+h-.51,zp),v(xp+.41*q,y+h-1.26,zp+.12),v(xp+.59*q,y+h-1.92,zp+.32)],.032,red,5,7)
      }
    }
  }else{
    const h=k===3?2.77:k===2?2.4:3.33
    for(let sign of [-1,1]){
      const xp=x+sign*.895
      s.pillar(v(xp,y+h/2,z),.194,.29,h,stonework,8)
      for(let [a,w] of [[.39,.43],[.62,.36],[h-.24,.32],[h,.41]])s.pillar(v(xp,y+a,z),w,w,.16,edge,8)
    }
    s.box(v(x,y+h+.13,z),2.68,.32,.86,stonework)
    if(k===3){
      metal.rod(v(x-1.2,y+h,z),v(x+.73,y+h+1.3,z),.068,slate)
      metal.rod(v(x+.73,y+h+1.3,z),v(x+2.51,y+h+.04,z),.049,slate)
      s.box(v(x+.58,y+h+.42,z),4.34,.21,.38,bronze)
      const lift=new Sculpture()
      lift.box(v(0,-.16,0),.71,.63,.66,red)
      for(let f of [-1,1])lift.box(v(f*.24,-.16,0),.064,.65,.68,slate)
      const load=lift.mesh(g,m.base)
      metal.rod(v(x+2.31,y+h+.42,z),v(x+2.31,y+h-1.95,z),.023,slate)
      anim.push(t=>load.position.set(x+2.31,y+h-1.63+.15*sin(t),z))
    }else{
      for(let j=0;j<4;j++)s.pillar(v(x,y+h+.43+j*.26,z),1.39-j*.39,1.69-j*.39,.34,jade,8)
      metal.rod(v(x,y+h+1.26,z),v(x,y+h+2.18,z),.071,gold,.02)
      metal.ball(v(x,y+h+1.71,z),.14,gold)
      const bell=new Sculpture()
      bell.rod(v(),v(0,-.44,0),.061,bronze)
      bell.pillar(v(0,-.85,0),.29,.54,.82,bronze,12)
      bell.pillar(v(0,-1.29,0),.53,.63,.15,gold,12)
      bell.ball(v(0,-1.53,0),.149,gold)
      const swing=bell.mesh(g,m.brass)
      swing.position.set(x,y+h,z)
      anim.push(t=>swing.rotation.z=.19*sin(1.9*t+k))
      if(k===2)falls(g,x,y+.35,z+1.24,.87,8.6,.96,anim)
    }
  }
  s.mesh(g,m.base);metal.mesh(g,m.brass);lights.mesh(g,m.lamp,false)
  if([0,2,4,5].includes(k))swifts(g,m,anim,k,base)
}

// Swifts alternate a quick wingbeat and a banked glide around their own roost.
function swifts(g,m,anim,k,roost){
  const flock=group(g), number=k===5?7:3
  for(let j=0;j<number;j++){
    const body=group(flock),hull=new Sculpture(), wings=[]
    const colour=k===4?0xffce60:j%3?0xfce9ba:0x1c4450
    hull.gem(v(),.054,.071,.224,colour)
    hull.rod(v(0,0,.18),v(0,0,.31),.042,bronze,.003)
    for(let side of [-1,1]){
      hull.tri(v(),v(side*.102,.042,-.36),v(0,0,-.2),colour)
      const wing=new Sculpture()
      wing.tri(v(0,0,.14),v(.273*side,.018,.09),v(0,0,-.13),colour)
      wing.tri(v(.273*side,.018,.09),v(side*.54,.097,-.21),v(0,0,-.13),colour)
      wings.push(wing.mesh(body,m.base,false))
    }
    body.scale.setScalar(.62+rand(0,.35))
    resident(body,'swift',[[0,.62]])
    const radius=3.3+.23*j
    const path=a=>v(roost.x+radius*cos(a),roost.y+3.56+.72*sin(2*a+j*.45)+.28*j,roost.z+.5+radius*.84*sin(a))
    anim.push(t=>{
      const a=t*.47+j*.495+k*1.13+.094*sin(.68*t+j)
      body.position.copy(path(a));body.lookAt(path(a+.02));body.rotateZ(.27+.21*sin(2*a))
      const beat=.2+.75*Math.max(0,sin(t*1.9+j*.42))*sin(t*16.4+j)
      wings[0].rotation.z=-beat;wings[1].rotation.z=beat
    })
  }
}
// A single batch per habitat. Airborne seeds at noon become warm points at dusk.
export function motes(g,k,anim){
  const n=54,geom=new T.BufferGeometry(),pos=new Float32Array(n*3)
  const phase=Array.from({length:n},()=>[rand(0,tau),rand(2.4,5.5),rand(0,4),rand(.16,.48)])
  geom.setAttribute('position',new T.BufferAttribute(pos,3))
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{light:{value:0},tint:{value:new T.Color([0xffcc66,0x8cfaff,0xa1faff,0xff914b,0xffc492,0xffe19c,0xffbb5e][k])}},
    vertexShader:`uniform float light;varying float intensity;void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      intensity=.55+.45*sin(position.x*2.8+position.y*4.);
      gl_Position=projectionMatrix*p;gl_PointSize=clamp((.48+light)*intensity*152./max(1.,-p.z),1.,11.);}`,
    fragmentShader:`uniform vec3 tint;varying float intensity;void main(){
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(tint,intensity*(1.-smoothstep(.08,.5,d)));
    }`})
  const cloud=new T.Points(geom,mat);cloud.frustumCulled=false;g.add(cloud)
  anim.push((t,_,light=0)=>{
    mat.uniforms.light.value=light*.5
    phase.forEach(([a,r,h,speed],i)=>{
      const u=a+t*speed*.5
      pos[3*i]=r*cos(u);pos[3*i+1]=h+.47*sin(t*.8+u*4)+.21*cos(i+t);pos[3*i+2]=r*sin(u)
    })
    geom.attributes.position.needsUpdate=true
  })
}
