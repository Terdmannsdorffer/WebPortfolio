import {v,cos,sin,PI} from './taller.mjs'
import {moons} from './expedicion.mjs'

// Physical coordinates are shared by the map, the pilot and the fauna.
export const centers=[
  v(0,0,0),v(-8.7,5.49,-25),v(15.15,3.3,-22.5),v(-14.7,-4.4,5.6),
  v(16.4,-3.7,6.4),v(-22,-.4,-10.4),v(27.8,-.68,-3.7),...moons
]
export const chartCenter=v(-1.85,-.58,-9.5)
export function chartPose(portrait,aspect){
  return {
    range:portrait?Math.max(87,49/aspect):Math.max(52,77/aspect),
    yaw:portrait?PI/2:.024,
    tilt:portrait?.955:.702
  }
}
export function floatIsland(o,i,t){
  const p=o.position.copy(centers[i])
  p.y+=.198*sin(t*.79+i*4)+.04*cos(1.28*t+i)
  o.rotation.set(.014*cos(t*.61+i*2),.045*cos(t*.37+i),.018*sin(t*.52+i))
}
// A foreground landmark shouldn't disappear behind its neighbour on a turn.
// The chart steepens where the line of sight runs along the two islands.
export function chartTilt(angle,standard){
  const d=centers[4]
  const endOn=Math.abs((d.x*sin(angle)+d.z*cos(angle))/Math.hypot(d.x,d.z))
  const k=Math.max(0,(endOn-.84)/.16)
  return standard+(1.135-standard)*k*k*(3-2*k)
}
export function chartScale(zoom){
  return 1-.103*Math.min(1,Math.max(0,(zoom-.38)/.52))
}

// Fit the projected heights as the map rotates. Reserve space for the top
// navigation, the labels below the islands and the controls along the bottom.
export function fitChart(angle,tilt,range,aspect,height){
  const dx=sin(angle),dz=cos(angle),st=sin(tilt),ct=cos(tilt)
  const below=Math.max(.245,.402-61/height)
  for(let i=0;i<centers.length;i++){
    const p=centers[i],x=p.x-chartCenter.x,y=p.y-chartCenter.y,z=p.z-chartCenter.z
    const depth=x*dx+z*dz,vertical=st*depth-ct*y
    const offset=(ct*depth+st*y)*2*Math.tan(37*PI/360)
    const top=i<7?6.2:3.3,bottom=i<7?3.8:2.45
    range=Math.max(range,offset+(top-vertical)/.349,offset+(vertical+bottom)/below,
      offset+(Math.abs(x*dz-z*dx)+(i<7?5.65:2.9))/(.47*aspect))
  }
  return range
}
