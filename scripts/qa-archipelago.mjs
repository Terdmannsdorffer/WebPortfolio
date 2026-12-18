// Run with an Astro preview running, e.g. node scripts/qa-archipelago.mjs http://127.0.0.1:4381
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const base=new URL('/',process.argv[2]||'http://127.0.0.1:4321')
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const errors=[]
const itinerary=['Home','Carbopol','Lab','RouteGraph','LVAD','Turbo Files','About']
try {
  const page=await browser.newPage({viewport:{width:1360,height:850},reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  page.setDefaultTimeout(12000)
  await page.goto(base.href)
  await page.waitForSelector('#arrival',{state:'detached'})
  assert.equal(page.url(),base.href)
  assert.deepEqual(await page.locator('#map button').allTextContents(),itinerary)
  const selected=page.locator('#map [aria-current]')
  for(let i=1;i<itinerary.length;i++){
    await page.keyboard.press('PageDown')
    assert.equal(await selected.textContent(),itinerary[i])
  }
  assert.match(await page.locator('#words .topic a').getAttribute('href'),/about\/#experience$/)
  await page.keyboard.press('Home')
  for(const delta of [120,720]){
    await page.mouse.wheel(0,delta)
    await page.waitForTimeout(350)
  }
  assert.equal(await selected.textContent(),'Lab')
  assert.equal(await page.locator('#words .jump').getAttribute('href'),'/lab/pinn-playground/')
  await page.keyboard.press('Home')
  await page.click('#roam')
  const landmarks=new Set()
  for(let i=0;i<14;i++){
    landmarks.add(await page.locator('#dock span').textContent())
    await page.click('#east')
  }
  assert.equal(landmarks.size,14)
  await page.click('#east')
  await page.click('#dock')
  assert.equal(await page.locator('dialog a.out').getAttribute('href'),'/work/lvad-rm/')
  await page.click('#close')
  assert.equal(await page.locator('#dock span').textContent(),'Heart pump control')
  await page.click('#atlas')
  for(const [width,height] of [[1440,900],[1280,720],[1024,768],[896,414],[768,1024],[390,844],[320,640]]){
    await page.setViewportSize({width,height})
    await page.waitForFunction(()=>document.querySelectorAll('#places button:not([hidden])').length===14)
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    const collisions=await page.evaluate(()=>{
      const elements=[...document.querySelectorAll('#places button,#roam,#chart,#map,header nav')]
      const bad=[]
      for(const [i,a] of elements.entries()){
        const r=a.getBoundingClientRect()
        if(!r.width||!r.height||r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)bad.push(a.textContent)
        for(const b of elements.slice(i+1)){
          const s=b.getBoundingClientRect()
          if(Math.min(r.right,s.right)>Math.max(r.left,s.left)&&Math.min(r.bottom,s.bottom)>Math.max(r.top,s.top))bad.push([a.textContent,b.textContent])
        }
      }
      return bad
    })
    assert.deepEqual(collisions,[],width+'px '+JSON.stringify(collisions))
  }
  await page.goto(new URL('/atlas/?roam=1',base).href)
  await page.waitForSelector('#arrival',{state:'detached'})
  await page.waitForSelector('#panorama')
  await page.goto(new URL('/about/#experience',base).href)
  assert.equal(await page.locator('#experience [data-career]').count(),3)
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-career] canvas,[data-keepsake] canvas')].every(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(Boolean)))
  assert.deepEqual(errors,[])
  console.log('Passed tour, panorama, project, label collision and About checks.')
} finally {
  await browser.close()
}
