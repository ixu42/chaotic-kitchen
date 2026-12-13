// Optional browser smoke test. Run with Playwright and its Firefox build installed.
const { firefox } = require('playwright')
const { pathToFileURL } = require('node:url')
const { join } = require('node:path')
const assert = require('node:assert/strict')
const test = require('node:test')

test('kitchen scene, controls, idle frames and renderer fallback', async t => {
  const browser = await firefox.launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(5000)
  await page.goto(pathToFileURL(join(__dirname,'../site/index.html')).href)
  await page.waitForSelector('#scene canvas')
  for (const width of [1280,375,320]) {
    await page.setViewportSize({width,height:900})
    await page.click('#rush')
    await page.waitForFunction(() => kitchen.total > 6)
    await page.click('#pause')
    assert.equal(await page.evaluate(() => document.body.scrollWidth),width)
    assert.ok(await page.isDisabled('#place'))
    await page.click('#kafkaView')
    assert.ok(await page.isVisible('#dashboard'))
    assert.equal(await page.evaluate(()=>document.body.scrollWidth),width)
    assert.equal(await page.locator('#partitions b').count(),9)
    await page.click('#kitchenView')
    await page.click('#reset')
  }
  // Switch mid-order without advancing the simulation or rebuilding queues.
  await page.evaluate(() => {
    el('rate').value=0
    el('burn').value=1
    el('item').value=3
  })
  await page.click('#place')
  await page.waitForFunction(()=>kitchen.retry.length && kitchen.retry[0].due)
  await page.click('#pause')
  const state = await page.evaluate(()=>JSON.stringify(kitchen))
  await page.click('#kafkaView')
  assert.match(await page.textContent('#kafka'),/#1 · [0-9.]+s/)
  assert.equal(await page.isVisible('#scene'),false)
  await page.selectOption('#record',{index:1})
  const pinned=await page.textContent('#fields')
  assert.match(pinned,/PartitionP1/)
  await page.click('#kitchenView')
  assert.equal(await page.evaluate(()=>JSON.stringify(kitchen)),state)
  await page.click('#kafkaView')
  await page.click('#pause')
  await page.waitForFunction(()=>document.querySelector('#kafka').textContent.includes('#1 · try 2'))
  await page.waitForFunction(()=>kitchen.discarded===1,null,{timeout:10000})
  assert.match(await page.textContent('#kafka'),/1 dropped/)
  assert.equal(await page.textContent('#fields'),pinned)
  assert.ok(await page.getAttribute('#rates path','d'))
  assert.ok(await page.getAttribute('#lag path','d'))
  await page.click('#reset')
  assert.match(await page.textContent('#kafka'),/0 sent/)
  assert.equal(await page.getAttribute('#rates path','d'),'')
  assert.match(await page.textContent('#fields'),/Waiting/)
  await page.click('#rush')
  await page.waitForSelector('#kafka circle')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForSelector('#kafka circle',{state:'detached'})
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.click('#reset')
  await page.click('#kitchenView')
  await page.evaluate(() => {
    el('rate').value=0
    window.framesDrawn=0
    const renderFrame=PIXI.Application.prototype.render
    PIXI.Application.prototype.render=function(){
      framesDrawn++
      return renderFrame.call(this)
    }
  })
  await page.waitForTimeout(250)
  assert.equal(await page.evaluate(()=>framesDrawn),0)
  await page.emulateMedia({ reducedMotion:'reduce' })
  await page.selectOption('#item','0')
  await page.click('#place')
  await page.waitForFunction(()=>kitchen.lanes[0].active)
  const before=await page.evaluate(()=>framesDrawn)
  assert.ok(before>0)
  await page.waitForTimeout(250)
  assert.equal(await page.evaluate(()=>framesDrawn),before)
  await page.evaluate(()=>{drawScene=()=>{throw new Error('forced draw failure')}})
  await page.waitForSelector('#scene canvas',{state:'detached'})
  await page.click('#place')
  assert.equal(await page.textContent('#counts b'),'2')
  assert.deepEqual(errors,[])
})
