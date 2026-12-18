(()=>{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const stage=$('.stage'),scene=$('#scene'),words=$('#words'),modal=$('dialog')
const params=new URLSearchParams(location.search)
function syncUrl(){
  const url=new URL(location.href)
  for(const [key,value] of Object.entries({mode:mode==='G'?'':mode,light:variant,stop:active>0?active:0,map:onMap?1:0,roam:flying?1:0})){
    if(value)url.searchParams.set(key,value)
    else url.searchParams.delete(key)
  }
  if(url.href!==location.href)try{history.replaceState(null,'',url.href)}catch{}
}
const modes=['E','F','G']
let mode=!document.documentElement.hasAttribute('data-atlas')&&modes.includes(params.get('mode'))?params.get('mode'):'G'
let variant=['0','1','2'].includes(params.get('light'))?Number(params.get('light')):0
const projects=[
  ['Home','Machine learning engineer','Tomás<br>Erdmannsdörffer','I use machine learning to predict how gels flow and how heart muscle moves.'],
  ['RouteGraph','Graph learning','RouteGraph','A chip model had seen 2,042 of our 3,164 test samples. We retrained it to find out which connections really mattered.','Team project · 2026','I proposed the project and wrote most of the code. We found that a published model had already seen 2,042 of our 3,164 test samples, so we retrained it before comparing results.','routegraph'],
  ['Carbopol','Fluid mechanics','Carbopol','I shrank a model from 379 MB to 32 MB. It still predicted which way the gel flowed, but it struggled with speed.','Undergraduate thesis · 2025','I distilled a physics-informed network and compared both versions against lab measurements of Carbopol flow. The smaller model kept the direction of the flow but lost much of the agreement on magnitude.','carbopol-pinn-compression'],
  ['Turbo Files','Production software','Turbo Files','A mine needed to send large files over a patchy connection. My service went into production there. It resumes each upload where it left off.','Django · Google Drive · AWS S3','I built a file transfer system that splits uploads into smaller pieces. If the connection fails, the transfer can resume with the remaining chunks. It went into production at a mine.'],
  ['LVAD','Reinforcement learning','Heart pump<br>control','I tested a heart pump controller in 2,048 simulations. When I raised the blood pressure, a different controller took the lead.','Course project · JAX · 2026','I trained the agents to set pump speed on each heartbeat. The TDM controller led across 2,048 unseen simulations. Switch to hypertension and the recurrent controller does better.','lvad-rm'],
  ['Lab','Seven browser experiments','The lab','Can a network learn to predict a wave from an equation? Train one in PINN Playground and watch its mistakes take shape.'],
  ['About','Santiago, Chile','My workshop','I draw, collect Pokémon cards and play Souls games. I’m open to ML roles in Santiago or remote.']
]
const demo=[
  ['pinn','PINN Playground','pinn-playground','Train a model on Burgers’ equation.'],
  ['fluid','Fluid Playground','fluid-playground','Stir a fluid and watch vortices form.'],
  ['rag','Ask the papers','ask-the-papers','Explore research papers with citations.'],
  ['optim','Optimizer race','optimizer-race','Compare optimization paths.'],
  ['fno','Operator vs. solver','operator-vs-solver','Time an exact operator against a finite-difference solver.'],
  ['ridge','Ridge Route','ridge-route','Plan a crossing with A* and Dijkstra.'],
  ['signal','Signal Flight','signal-flight','Track a glider with a Kalman filter.']
]
const arrow='<svg viewBox="0 0 30 20" stroke="currentColor" fill="none" stroke-width="1.6" aria-hidden="true"><path d="M1 10h26M18 1l9 9-9 9"/></svg>'
const integrated=document.documentElement.hasAttribute('data-atlas')
const site=integrated?'/':'https://tdorffer.com/',assets=integrated?'/':'../../public/',cv=assets+'cv.pdf'
const ext=(url,label,cls='')=>`<a class="${cls}" href="${url}" ${integrated&&/^\/(lab|work|about)\//.test(url)?'':'target="_blank" rel="noopener"'}>${label}</a>`
const media=matchMedia('(prefers-reduced-motion: reduce)')
let stopped=media.matches,last=0,pending=true,moving=true,active=-1,pos=0,t=0,x=0,y=0,mx=0,my=0,world,fail=false,drawE,drawF
// Tour order is editorial. The island IDs remain stable across the map, the
// flight controls, the project panels and links into a particular stop.
const itinerary=[0,2,5,1,4,3,6]
const route=()=>mode==='G'?itinerary:[0,1,2,3,4]
const end=()=>route().length-1
const position=()=>route().indexOf(active)
const cases=()=>route().filter(id=>id>0&&id<5)
const nextStop=id=>route()[(route().indexOf(id)+1)%route().length]
const step=()=>Math.max(1,(document.documentElement.scrollHeight-innerHeight)/end())
const freeze=$('#freeze'),pauseIcon=freeze.innerHTML
function motion(value){
  stopped=value
  const description=stopped?'Play motion':'Pause motion'
  freeze.title=description;freeze.setAttribute('aria-label',description)
  freeze.innerHTML=stopped?'▶':pauseIcon
  pending=true
}
motion(stopped)
freeze.onclick=()=>motion(!stopped)
media.addEventListener('change',()=>motion(media.matches))
const map=$('#map')
const stops=document.createElement('div')
stops.id='steps'
stops.setAttribute('aria-hidden','true')
stage.after(stops)
function buildStops(){
  if(map.dataset.route===mode)return
  map.dataset.route=mode
  map.innerHTML=route().map(id=>`<button data-to="${id}">${projects[id][0]}</button>`).join('')
  map.querySelectorAll('button').forEach(b=>{
    for(const evt of ['focus','pointerenter'])b.addEventListener(evt,()=>{if(onMap)world.hover(Number(b.dataset.to))})
    for(const evt of ['blur','pointerleave'])b.addEventListener(evt,()=>{if(onMap)world.hover(-1)})
  })
  stage.parentElement.style.setProperty('--steps',end())
  stops.innerHTML=route().map((id,i)=>`<i style="--index:${i}"></i>`).join('')
}
let onMap=false,reopenMap=false,flying=false,roamFrom=-1
const flyButton=$('#roam')
function flight(on){
  if(!world||mode!=='G'||on===flying)return
  if(on&&onMap)overview(false)
  flying=on;stage.dataset.flight=String(on)
  flyButton.setAttribute('aria-pressed',String(on))
  world.setFlight(on,active,roamFrom===active)
  if(on){roamFrom=active;document.activeElement?.blur()}
  if(integrated)syncUrl()
  pending=moving=true
}
flyButton.onclick=()=>flight(true)
$('#return').onclick=()=>flight(false)
function overview(on,returning=false){
  if(!world)return
  if(on&&flying)flight(false)
  onMap=on;stage.dataset.map=on
  if(integrated)syncUrl()
  world.setMap(on,returning)
  $('#atlas').setAttribute('aria-pressed',on)
  $('#atlas').textContent=on?(innerWidth<380?'Exit':'Exit map'):'Map'
  $('#hint').textContent=on?'Pick an island':position()===end()?'End of tour':'Scroll to travel'
  $('#zoom').setAttribute('aria-pressed','false')
  pending=moving=true
}
$('#atlas').onclick=()=>overview(!onMap)
function activate(index,force=false){
  if(index===active&&!force)return
  if(onMap&&active!==index)overview(false)
  active=index
  const [name,field,title,desc]=projects[index]
  stage.dataset.step=index
  $('#swipe').textContent=index===6?'Swipe ↓':'Swipe ↑'
  words.classList.toggle('first',index===0)
  const order=position(),lastStop=order===end()
  const label=['See my work','Inspect the chip','Trace the flow','See the transfer','Compare controllers','Train a PINN','Meet Tomás'][index]
  const titleLink='<span>'+label+'</span>'+arrow
  const primary=index===5?ext(site+'lab/pinn-playground/',titleLink,'jump'):
    index===6?ext(site+'about/',titleLink,'jump'):
    `<button class="jump" ${index?'data-open="study"':'data-to="'+nextStop(index)+'"'}>${titleLink}</button>`
  const shortcut=index===0?ext(site+'about/#experience','Experience ↗','shortcut'):
    index===5?'<button class="shortcut" data-open="lab">All experiments</button>':
    index===6?'<a class="shortcut" href="mailto:terdmannsdorffer@gmail.com">Email me ↗</a>':''
  const topic=index===6?ext(site+'about/#experience','Graz · Citi · Falabella ↗'):field
  words.innerHTML=`<p class="topic">${topic}</p><h1>${title}</h1><p class="intro">${desc}</p>
    <div class="actions">${primary}${shortcut}</div>`
  $$('#map button').forEach(b=>Number(b.dataset.to)===index?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'))
  $('#previous').disabled=!order
  $('#next').setAttribute('aria-label',lastStop?'Return home':'Next · '+projects[nextStop(index)][0])
  $('#count').textContent='0'+(order+1)+' / 0'+(end()+1)
  $('#hint').textContent=onMap?'Pick an island':lastStop?'End of tour':'Scroll to travel'
  if(mode==='G'){world.go(index,nextStop(index));$('#zoom').setAttribute('aria-pressed','false')}
  if(integrated)syncUrl()
  moving=true;pending=true
}
const locationIndex=()=>Math.max(0,Math.min(end(),Math.round(scrollY/step())))
function go(i){
  if(flying)flight(false)
  if(modal.open){reopenMap=false;modal.close()}
  if(onMap)overview(false)
  i=Math.min(end(),Math.max(0,i))
  scrollTo({top:route().indexOf(i)*step(),behavior:'instant'})
  activate(i)
}
$('#previous').onclick=()=>go(route()[position()-1]??0)
$('#next').onclick=()=>go(nextStop(active))
$('#start').onclick=()=>{go(0);world?.reset();pending=true}
addEventListener('scroll',()=>{if(!modal.open&&!flying&&!onMap)activate(route()[locationIndex()])},{passive:true})
// A trackpad sends a burst of events with a long momentum tail. Keep the
// browser's touch snapping and scroll bar, and advance once per wheel gesture.
let accumulated=0,wheelTime=-Infinity,handled=false
addEventListener('wheel',e=>{
  if(mode!=='G'||onMap||modal.open||flying||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.defaultPrevented||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
  e.preventDefault()
  const now=performance.now()
  if(now-wheelTime>165||e.deltaY*accumulated<0){accumulated=0;handled=false}
  wheelTime=now
  if(handled)return
  accumulated+=e.deltaY*(e.deltaMode===1?19:e.deltaMode===2?innerHeight:1)
  if(Math.abs(accumulated)<40)return
  handled=true
  const next=route()[position()+Math.sign(accumulated)]
  if(next!=null)go(next)
},{passive:false})
addEventListener('keydown',e=>{
  if(flying){if(e.key==='Escape'&&!modal.open)flight(false);return}
  if(onMap&&e.key==='Escape'&&!modal.open)overview(false)
  if(onMap||modal.open||e.altKey||e.ctrlKey||e.metaKey)return
  const back=['ArrowLeft','ArrowUp','PageUp'].includes(e.key)
  const forward=['ArrowRight','ArrowDown','PageDown'].includes(e.key)
  if(back||forward||e.key==='End'||e.key==='Home'){
    e.preventDefault()
    const next=e.key==='Home'?0:e.key==='End'?end():Math.max(0,Math.min(end(),position()+(back?-1:1)))
    go(route()[next])
  }
})
for(const canvas of $$('#scene canvas'))canvas.addEventListener('orbit',()=>pending=true)
$('#rotate').onclick=()=>{world.orbit(-.47);pending=true}
$('#zoom').onclick=e=>{
  const on=world.magnify();e.currentTarget.setAttribute('aria-pressed',String(on))
  e.currentTarget.setAttribute('aria-label',on?'Zoom out':'Zoom in');pending=true
}
$('#homecam').onclick=()=>{world.reset();$('#zoom').setAttribute('aria-pressed','false');pending=true}
const scripts=new Map()
function loadScript(file){
  if(!scripts.has(file))scripts.set(file,new Promise((resolve,reject)=>{
    const s=document.createElement('script')
    s.onload=resolve;s.onerror=()=>{scripts.delete(file);reject(new Error(file))}
    s.src=file+'.js';document.head.appendChild(s)
  }))
  return scripts.get(file)
}
let sketchReady=true
function choose(next){
  if(next==='G'&&!world){
    try{world=window.islas($('#sky'))}
    catch(err){
      if(integrated){
        showDirectory()
        return
      }
      console.warn(err);fail=true;next='F'
    }
  }
  mode=next
  stage.dataset.mode=next
  buildStops()
  stage.dataset.light=variant
  $('#lights').hidden=mode!=='G'
  $('#sketches').hidden=mode==='G'
  for(const el of $$('#lights button'))el.setAttribute('aria-pressed',Number(el.dataset.light)===variant)
  for(const el of $$('#sketches button'))el.setAttribute('aria-pressed',el.dataset.mode===mode)
  sketchReady=next==='G'
  if(!sketchReady){
    const files=next==='E'?['cordillera']:['perfiles','plotter']
    Promise.all(files.map(loadScript)).then(()=>{
      if(mode!==next)return
      if(mode==='E'&&!drawE)drawE=cordillera($('#land'))
      if(mode==='F'&&!drawF)drawF=plotter($('#ink'))
      sketchReady=pending=true
    }).catch(()=>{if(mode===next)finishArrival()})
  }
  if(fail)$('#sketches button').textContent='Retry 3D'
  activate(route().includes(active)?active:0,true)
  syncUrl()
}
for(const el of $$('#sketches button'))el.onclick=()=>choose(el.dataset.mode)
for(const el of $$('#lights button'))el.onclick=()=>{variant=Number(el.dataset.light);choose(mode)}
const arrival=$('#arrival')
let opening=true
function showDirectory(){
  fail=true
  sketchReady=false
  stage.parentElement.hidden=true
  $('#choose').hidden=true
  arrival.dataset.directory=''
  arrival.querySelector('small').textContent='Machine learning engineer in Santiago, Chile'
}
function finishArrival(){
  if(!opening)return
  opening=false
  arrival.inert=true
  arrival.dataset.ready=''
  setTimeout(()=>arrival.remove(),350)
}
function tick(now){
  requestAnimationFrame(tick)
  if(!sketchReady||(modal.open&&!modal.hasAttribute('data-scene'))||document.hidden||stopped&&!pending&&!moving)return
  // Keep input responsive. Idle water and wind don't need to run at the
  // monitor's full refresh rate, particularly on battery-powered devices.
  if(!pending&&now-last<(moving?15.7:32.3))return
  const dt=Math.min(.08,(now-last)*.001);last=now
  if(!stopped){
    t+=dt
    x+=(mx-x)*(1-Math.exp(-dt*3));y+=(my-y)*(1-Math.exp(-dt*3))
  }
  if(mode==='G'){
    try{moving=world.draw(t,x,y,variant,dt,stopped)}
    catch(err){if(!integrated||!opening)throw err;console.warn(err);showDirectory();return}
  }
  else{
    const c=mode==='E'?$('#land'):$('#ink'),dpr=Math.min(1.6,devicePixelRatio)
    const w=Math.round(c.clientWidth*dpr),h=Math.round(c.clientHeight*dpr)
    if(c.width!==w||c.height!==h){c.width=w;c.height=h}
    pos+=stopped?active-pos:(active-pos)*(1-Math.exp(-dt*5))
    if(Math.abs(active-pos)<.001)pos=active
    ;(mode==='E'?drawE:drawF)(pos,t,x,y)
    moving=pos!==active
  }
  if(opening&&(!(onMap||flying)||world?.complete()))finishArrival()
  pending=false
}
function clock(){
  $('time').textContent=new Date().toLocaleTimeString('en-GB',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit'})
}
clock();setInterval(clock,15000)
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mx=2*e.clientX/innerWidth-1;my=2*e.clientY/innerHeight-1}})
addEventListener('resize',()=>{pending=true})
document.fonts.ready.then(()=>pending=true)

const charts={
  1:[['Hotspot IoU',['With circuit nets','Without circuit nets'],['0.349','0.322'],'Higher is better. Removing circuit connections cost 0.027 IoU on the test set.']],
  2:[
    ['Size',['Original','Distilled'],['378.93 MB','31.98 MB'],'The model takes about 92% less space.'],
    ['Direction',['Original','Distilled'],['84.53%','85.14%'],'Agreement on flow direction against particle image velocimetry.'],
    ['Overall',['Original','Distilled'],['37.72%','20.22%'],'Overall agreement against the same lab measurements.']
  ],
  4:[
    ['Test set',['Fixed speed','TDM','Recurrent'],['2.80','0.18','0.20'],'Long closures per 100 beats, averaged across 2,048 test simulations. Lower is better.'],
    ['Hypertension',['Fixed speed','TDM','Recurrent'],['15.09','14.46','7.01'],'Long closures per 100 beats under simulated hypertension. A long closure lasts at least five consecutive beats.']
  ]
}
function compare(tab=0){
  const project=Number(modal.dataset.project??active)
  const chart=$('.minigraph')
  if(project===3){
    chart.innerHTML=`<button data-tab="0">Interrupted</button><button data-tab="1">Resumed</button><div class="chunks">${Array.from({length:24},(_,j)=>'<i class="'+(j<(tab?24:14)?'done':'')+'"></i>').join('')}</div><small>Illustration · ${tab?24:14} of 24 chunks sent. ${tab?'The final ten completed the transfer.':'The connection drops.'}</small>`
  }else{
    const set=charts[project],[label,keys,values,note]=set[tab]
    const max=Math.max(...values.map(parseFloat))
    chart.innerHTML=set.map(([tab],j)=>`<button data-tab="${j}">${tab}</button>`).join('')+
      keys.map((key,j)=>`<div class="row">${key}<strong>${values[j]}</strong></div><div class="track"><i style="width:${100*parseFloat(values[j])/max}%"></i></div>`).join('')+'<small>'+note+'</small>'
  }
  $$('.minigraph button').forEach((b,j)=>b.setAttribute('aria-pressed',j===tab))
}
function panel(key,moon=-1,project=active){
  if(flying)world.stopFlight()
  if(key==='study')modal.dataset.project=String(project)
  let title,html
  switch(key){
    case 'moon':{
      const [file,name,url]=demo[moon]
      title=name
      const note=[
        ['Burgers’ equation','There are no solution labels in this training run. The network gets feedback from the differential equation at the points you sample.','Change the sample count. Where does the residual stay high?'],
        ['Stable fluids','Drag the water to add momentum. Each step moves the dye and corrects the velocity field to keep the fluid nearly incompressible.','Draw two short strokes in opposite directions and watch the vortices meet.'],
        ['Scientific literature','The search starts with 23 passages from scientific machine learning papers. BM25 ranks the text locally. You can choose a model to write an answer.','Try a term from a paper, then restate the idea in other words. Compare the passages retrieved.'],
        ['Optimization','SGD, momentum, RMSProp and Adam leave the same point on a loss surface. Their first steps look similar. The difference shows up in the first valley.','Move the starting point and run the race again. Which method escapes the first dip?'],
        ['Numerical methods','One solver takes finite differences in time. The other jumps straight to the answer with a Cole–Hopf transform, standing in for a trained operator.','Compare their runtimes on your machine.'],
        ['Graph search','Each cell has a travel cost. Paint a ridge and compare how much of the same terrain two shortest-path algorithms need to explore.','Block the central pass and replay the two searches.'],
        ['State estimation','A Kalman filter combines a motion model with noisy observations of a glider. During an outage the estimate runs on prediction alone.','Cut the radar during a turn, then watch the first reading pull the estimate back.']
      ][moon]
      html=`<p class="spec">${note[0]}</p><p class="lead">${note[1]}</p>${ext(site+'lab/'+url+'/','Run experiment ↗','out')}
      <figure><video poster="${assets}media/loops/${file}.avif" ${stopped?'':'autoplay'} muted loop playsinline controls src="${assets}media/loops/${file}.mp4"></video><figcaption>${note[2]}</figcaption></figure>
      <button class="nextcase" data-moon="${(moon+1)%demo.length}">Next · ${demo[(moon+1)%demo.length][1]} →</button>`
      break}
    case 'home':
      title='Observatory'
      html=`<p class="spec">Tomás Erdmannsdörffer · Santiago</p><p class="lead">Welcome to my portfolio. I work on machine learning, simulation and software.</p>
        <p>Look for the seven smaller islands to run an experiment. The cottage with a pair of glasses above the door is mine.</p>
        ${ext(site+'work/','Browse projects →','out')} <p>${ext(site+'about/','More about me →')}</p>`
      break
    case 'index':
      title='Selected projects'
      html='<div class="list projectlist">'+cases().map((id,i)=>
        `<button data-to="${id}"><span>0${i+1}</span><span class="head">${projects[id][2].replace('<br>',' ')}<small>${projects[id][1]}</small></span>${arrow}</button>`).join('')+'</div>'
      if(integrated)html+='<p><a href="/work/">All case studies →</a></p>'
      break
    case 'lab':
      title='Lab'
      html='<p>Fit a curve to 18 wind readings or open one of the seven experiments below.</p><div class="list">'+demo.map(([file,name,url,desc])=>
        ext(site+'lab/'+url+'/',`<img src="${assets}media/loops/${file}.avif" alt=""><span class="head">${name}<small>${desc}</small></span>↗`)).join('')+'</div>'
      break
    case 'about':
      title='Tomás Erdmannsdörffer'
      html=`<p class="spec">Santiago, Chile · ML engineer</p>
      <img src="${integrated?'/media/me.avif':'../../media/me.jpg'}" class="portrait" alt="Tomás Erdmannsdörffer">
      <p>I’m the one in the round glasses. I draw, collect Pokémon cards and play Pokémon and Souls games.</p>
      ${ext(site+'about/','More about me →','out')}
      <p>${ext(site+'about/#experience','Work in Graz, at Citi and at Falabella →')}</p>
      <p>What I love about engineering is the chance to make something useful that’s also fun to use. You can reach every project here from a list. You can also explore the islands.</p>
      <p>Available for part-time work in Santiago or remotely, and full-time after my MSc.</p>
      <p><a href="mailto:terdmannsdorffer@gmail.com">terdmannsdorffer@gmail.com</a></p>
      <p>${ext('https://github.com/Terdmannsdorffer','GitHub ↗')}${mode==='G'?'':' · '+ext('https://www.linkedin.com/in/tomas-erdmannsdorffer/','LinkedIn ↗')+' · '+ext(cv,'CV (PDF) ↗')}</p>`

      break
    case 'study':{
      const [name,field,heading,question,role,body,slug]=projects[project]
      const url=integrated&&project===3?'turbo-files':slug
      title=heading.replace('<br>',' ')
      html=`<p class="spec">${role}</p><p><strong>${question}</strong></p><p>${body}</p><div class="minigraph"></div>
        ${ext(url?site+'work/'+url+'/':cv,url?'Read the full study ↗':'See experience in CV ↗','out')}
        <button class="nextcase" data-to="${nextStop(project)}">${nextStop(project)===0?'Back home':'Next · '+projects[nextStop(project)][0]} →</button>`
      break}
    case 'guide':
      title='Siete islas en el cielo'
      html=`<p>En <strong>Free roam</strong> arrastra para girar. Para acercarte usa la rueda o separa dos dedos. Desplázate con WASD, Mayús y arrastre o con dos dedos. Las flechas laterales encuadran otra isla. Pulsa el nombre o la isla para entrar. La brújula recupera la vista de partida y Escape te devuelve al recorrido.</p><p>Abre <strong>Map</strong> y elige tu ruta. Arrastra el mapa con el ratón o con un dedo. Para acercarte, usa la rueda o separa dos dedos. Pulsa ⌖ para volver a ver el archipiélago. Con el teclado puedes volar con WASD y girar con Q y E.</p>
        <p>Las mantas viven junto al observatorio, los peces sobrevuelan Carbopol y las mariposas se mueven entre los helechos de LVAD. Las siete lunas pequeñas llevan a las demos. En el molino puedes ajustar un modelo de viento.</p>
        <p><strong>Entra en una isla.</strong> Toca su nombre para abrir la ficha. Arrastra la figura para verla por detrás. Al cerrar, vuelves al mismo punto del mapa. Si prefieres ir directo a los resultados, abre Projects.</p>
        <p><strong>¿Qué luz conservarías?</strong> El día da claridad a la vegetación, el ocaso tiñe la piedra de cobre y la noche destaca los mecanismos.</p>
        <p><strong>Referencias.</strong> El viaje entre proyectos de ${ext('https://mingshendu.com/#cuescribe','Ming Shen Du')}, el cambio de registro de ${ext('https://www.siman.li/','Siman Li')} y la narración espacial de ${ext('https://www.awwwards.com/sites/a-life-in-storeys','A Life in Storeys')}. </p><p><strong>Dirección de juego.</strong> La entrevista de ${ext('https://www.nintendo.com/us/whatsnew/ask-the-developer-vol-9-the-legend-of-zelda-tears-of-the-kingdom-part-3/','Nintendo')} sobre la densidad del cielo inspiró el espacio entre islas. El viento que te guía en ${ext('https://blog.playstation.com/2020/05/29/ghost-of-tsushima-your-questions-answered/','Ghost of Tsushima')} inspira la corriente que sigue el foco. La exploración por curiosidad de ${ext('https://www.gdcvault.com/play/1027008','Outer Wilds')} inspira las preguntas de entrada a cada proyecto.</p>
        <p>Explora también el <a href="index.html">diagnóstico y las primeras propuestas</a> o los estudios gráficos previos en dos dimensiones de <a href="?mode=E">Cordillera</a> y <a href="?mode=F">Plóter</a>.</p>
        <p class="small">Prototipo local. Titulares en <a href="alegreya-OFL.txt">Alegreya</a>. Geometría, vegetación y cielo programados en ${ext('three-LICENSE.txt','Three.js')}. La isla del corazón adapta la superficie anatómica de ${ext('https://doi.org/10.5281/zenodo.4593739','Rodero et al. (2021)')}, ${ext('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}. Malla simplificada y reorientada, con vasos, plantas y latido ilustrativos. Los estudios completos y experimentos enlazan al sitio público.</p>`
  }
  const place=key==='home'?0:key==='study'?project:key==='moon'?7+moon:key==='lab'?5:key==='about'?6:-1
  if(place>=0&&mode==='G'){
    modal.dataset.scene=place
    stage.dataset.reading='yes'
    world.inspect(place)
    pending=true
  }else{modal.removeAttribute('data-scene')}
  $('.sheet').lang=key==='guide'?'es':'en'
  $('.sheet').innerHTML='<h2 id="title">'+title+'</h2>'+html
  if(key==='study')compare()
  if(key==='study'&&project<=2){
    const graph=$('.sheet .minigraph')
    loadScript('datos').then(()=>{
      if(graph.isConnected)experiment(graph,project)
    }).catch(()=>{if(graph.isConnected)graph.insertAdjacentHTML('beforebegin','<p>The interactive data couldn’t load. The results are below.</p>')})
  }
  if(key==='study'&&project===2)$('.sheet .out').insertAdjacentHTML('afterend','<p>'+ext(site+'lab/fluid-playground/','Stir a simulated fluid ↗')+' · '+ext(site+'lab/pinn-playground/','Train a PINN ↗')+'</p>')
  if(key==='lab')experiment($('.sheet .list'),0)
  if(modal.hasAttribute('data-scene')){
    const label=place===0?'Home':place>6?'Experiment '+(place-6)+' / '+demo.length:place===6?'About me':place===5?'Wind lab':'Project · 0'+(cases().indexOf(place)+1)
    $('.bar span').textContent=label
    if(key==='study'){
      const intro=document.createElement('blockquote')
      intro.textContent=['','Removing the circuit nets cost us 0.027 IoU on the test set.','Flow direction held up after compression. Overall agreement fell from 38% to 20%.','A dropped connection used to put the entire transfer at risk.','One controller cut long valve closures from 2.80 to 0.18 per 100 beats in simulation.'][project]
      $('.sheet strong')?.closest('p')?.replaceWith(intro)
    }
    const line=document.createElement('div')
    line.className='folio'
    line.innerHTML='<a href="https://www.linkedin.com/in/tomas-erdmannsdorffer/" target="_blank" rel="noopener">LinkedIn ↗</a><a href="'+cv+'" target="_blank" rel="noopener">CV ↗</a>'
    $('.sheet').append(line)
  }else $('.bar span').textContent='Tomás Erdmannsdörffer'
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
function release(){
  if(modal.open)return
  delete modal.dataset.project
  modal.removeAttribute('data-scene');delete stage.dataset.reading;world?.inspect(-1);pending=true
  if(reopenMap){reopenMap=false;overview(true,true)}
  modal.querySelectorAll('video').forEach(el=>el.pause())
}
modal.addEventListener('close',release)
$('#close').onclick=()=>modal.close()
let turning=false,travelled=0,previousX=0
const outside=e=>e.clientX<modal.getBoundingClientRect().left||e.clientY<modal.getBoundingClientRect().top
modal.addEventListener('pointerdown',e=>{
  travelled=0
  if(!modal.hasAttribute('data-scene')||!outside(e))return
  previousX=e.clientX;turning=true;modal.setPointerCapture(e.pointerId)
})
modal.addEventListener('pointermove',e=>{
  if(!turning)return
  const dx=e.clientX-previousX;previousX=e.clientX
  travelled+=Math.abs(dx)
  world.turnPage(-dx*5/Math.min(innerWidth,innerHeight));pending=true
})
for(const event of ['pointerup','pointercancel','lostpointercapture'])modal.addEventListener(event,()=>turning=false)
modal.addEventListener('click',e=>{if(travelled<6&&outside(e))modal.close()})
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.moon!=null){panel('moon',Number(b.dataset.moon));return}
  if(b.dataset.to!=null){
    const id=Number(b.dataset.to)
    if(flying&&b.closest('#places')){
      if(id===0){panel('home');return}
      if(id===6||id===5){panel(id===6?'about':'lab');return}
      panel('study',-1,id)
      return
    }
    const fromIsland=b.closest('#places')||b.closest('.projectlist')
    reopenMap=!!(onMap&&id>0&&b.closest('#places'))
    go(id)
    if(fromIsland&&id>0)panel(id===5?'lab':id===6?'about':'study')
  }
  if(b.hasAttribute('data-overview'))overview(true)
  if(b.dataset.open)panel(b.dataset.open)
  if(b.dataset.tab!=null){compare(Number(b.dataset.tab));$('.minigraph [aria-pressed=true]').focus()}
})
// Give the browser a paint before compiling shaders. The projects link
// remains available even if WebGL or the bundle is unavailable.
requestAnimationFrame(()=>requestAnimationFrame(()=>{
  choose(mode)
  if(integrated&&fail)return
  const start=Number(params.get('stop'))
  if(start>=1&&route().includes(start))go(start)
  else activate(route()[locationIndex()])
  if(params.get('map')==='1')overview(true)
  else if(params.get('roam')==='1')flight(true)
  requestAnimationFrame(tick)
}))
})()
