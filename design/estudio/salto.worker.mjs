// The worker's door: the canvas comes in with the first message, everything after that is scroll, size and pointer.
import {leap} from './salto.mjs'
let send=null
const early=[]
self.onmessage=async({data})=>{
  if(data.canvas){
    try{send=await leap(data.canvas,m=>self.postMessage(m),data);early.splice(0).forEach(send)}
    catch(e){self.postMessage({type:'fail',why:String(e?.message||e)})}
  }else if(send)send(data);else early.push(data)
}
