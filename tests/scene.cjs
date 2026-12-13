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
    await page.click('#reset')
  }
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
