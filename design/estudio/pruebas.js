// Small independent experiments. The two case studies use the portfolio datasets
// bundled in datos.js. The introductory regression example uses synthetic sensors.
function experiment(before,id){
  const specs=[
    ['Can a model learn the wind?', 'Model complexity',1,15,5,'Synthetic wind speeds. The orange dots are 18 noisy readings. Blue is a least-squares fit. The dashed curve is the underlying signal. Try a high degree and watch the error between sensors.'],
    ['Where are the hotspots?','Congestion threshold',10,97,58,'A 48 × 48 map of measured congestion on the zero-riscy test design, reconstructed from the study figure. Orange cells meet the threshold. This view does not recompute the benchmark IoU.'],
    ['Which parts of the fluid move?','Minimum speed',0,100,20,'Each stroke starts at one measured position and follows the local velocity field. Filtering by speed reveals the faster channel. The data comes from the Carbopol experiment.']
  ]
  const [title,label,min,max,initial,explain]=specs[id]
  const fig=document.createElement('figure')
  fig.className='experiment'
  fig.innerHTML=`<h3>${title}</h3><canvas width="1080" height="${id===0?435:id===1?688:754}" role="img" aria-label="${title}"></canvas>
    <label>${label} <strong></strong><input type="range" min="${min}" max="${max}" value="${initial}"></label>
    <output aria-live="polite"></output><figcaption>${explain}</figcaption>`
  before.before(fig)
  const canvas=fig.querySelector('canvas'),g=canvas.getContext('2d')
  const {width:w,height:h}=canvas,range=fig.querySelector('input'),output=fig.querySelector('output'),bold=fig.querySelector('strong')
  const ink='#1649ac',sun='#de491b'
  const f=x=>5+1.9*Math.sin(4.7*x)+.86*Math.cos(7*x)
  const samples=Array.from({length:18},(_,i)=>{
    const x=i*2/17-1
    return [x,f(x)+.43*Math.sin(i*19.93)*Math.cos(i*2.3)+.19*Math.cos(4.3*i)]
  })
  // Discrete orthogonal polynomials. QR by modified Gram-Schmidt on the training x's
  // avoids forming an ill-conditioned Vandermonde normal matrix.
  function regression(degree){
    const coeffs=[],q=[],domain=samples.map(([x])=>x).concat(Array.from({length:501},(_,i)=>i/250-1))
    for(let j=0;j<=degree;j++){
      const basis=domain.map(x=>Math.cos(j*Math.acos(x)))
      for(const vec of q){
        const weight=samples.reduce((acc,p,i)=>acc+basis[i]*vec[i],0)
        basis.forEach((val,i)=>basis[i]=val-vec[i]*weight)
      }
      const norm=Math.hypot(...basis.slice(0,18))
      q.push(basis.map(x=>x/norm))
      coeffs.push(samples.reduce((acc,p,i)=>acc+p[1]*q[j][i],0))
    }
    const predictions=domain.map((x,i)=>coeffs.reduce((acc,c,j)=>acc+q[j][i]*c,0))
    const at=x=>43+(x+1)*495,y=speed=>h-19-speed*41
    let error=0
    for(let i=0;i<2;i++){
      g.beginPath();g.lineWidth=i?6:4;g.strokeStyle=i?ink:'#667978';g.setLineDash(i?[]:[16,10])
      for(let j=18;j<domain.length;j++){
        const x=domain[j]
        g.lineTo(at(x),y(i?predictions[j]:f(x)))
        if(i)error+=(predictions[j]-f(x))**2
      }
      g.stroke()
    }
    for(let [x,b] of samples){
      g.fillStyle=sun;g.beginPath();g.arc(at(x),y(b),10,0,Math.PI*2);g.fill()
    }
    bold.textContent='Degree '+degree
    const train=Math.sqrt(samples.reduce((sum,p,i)=>sum+(predictions[i]-p[1])**2,0)/18)
    output.textContent='RMSE · Sensors '+train.toFixed(2)+' m/s · Full curve '+Math.sqrt(error/501).toFixed(2)+' m/s'
  }
  function chip(percent){
    let count=0
    congestion.forEach((row,y)=>row.forEach((a,x)=>{
      const hot=a>=percent/100
      if(hot)count++
      g.fillStyle=hot?sun:'rgba(19,61,135,'+(.08+.93*a)+')'
      g.fillRect(205+x*14,8+y*14,13.4,13.4)
    }))
    bold.textContent=(percent/100).toFixed(2)
    output.textContent=count+' of 2,304 cells · '+(count/23.04).toFixed(count<23?2:1)+'% above or at threshold'
  }
  function fluid(percent){
    const ix=(x,y)=>Math.round((x-2745)/2195.75)+128*Math.round((y-2470)/2195.75)
    const field=new Map(piv.map(([x,y,u,v])=>[ix(x,y),[u,v]]))
    const maxSpeed=Math.max(...piv.map(p=>Math.hypot(p[2],p[3])))
    let count=0
    g.lineCap='round'
    for(let [x,y,u,v] of piv){
      const r=Math.hypot(u,v)/maxSpeed
      g.fillStyle='#a2b9c0';g.fillRect(x*.00595+16,y*.00595+8,3,3)
      if(r<percent/100)continue
      count++
      g.beginPath();g.strokeStyle=r>.6?sun:ink;g.lineWidth=1.6+2.1*r
      for(let j=0;j<12;j++){
        g.lineTo(x*.00595+16,y*.00595+8)
        const p=field.get(ix(x,y));if(!p)break
        const dt=.005/Math.sqrt(Math.hypot(...p)/120000+.01)
        x+=dt*p[0];y+=dt*p[1]
      }
      g.stroke()
    }
    bold.textContent=(maxSpeed*percent/100*1e-5).toFixed(2)+' mm/s'
    output.textContent=count+' of '+piv.length.toLocaleString('en-US')+' measured vectors included'
  }
  function update(){
    g.fillStyle='#e8eeea';g.fillRect(0,0,w,h)
    ;[regression,chip,fluid][id](Number(range.value))
  }
  range.oninput=update;update()
}
