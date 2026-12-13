const el = id => document.getElementById(id)
let kitchen = new Kitchen()
let paused = false
let previousRate = null
let drawScene
try {
  drawScene = makeScene(el('scene'))
} catch (error) {
  console.warn('Using text station view',error)
}
menu.forEach((name,i) => el('item').add(new Option(icons[i]+' '+name,i)))
const rows = stations.map((station,i) => {
  const row = document.createElement('article')
  row.innerHTML = `<b>${station.name}</b><span></span>
    <div class="counter"></div><progress max="1" aria-label="${station.name} progress"></progress>
    <small></small><strong class="burn"></strong>`
  el('lanes').append(row)
  return selector => row.querySelector(selector)
})
function update(node, value) {
  if (node.textContent !== value) node.textContent = value
}
const counts = ['Orders','Ready','Burnt','Discarded'].map(title => {
  const box = document.createElement('div')
  const number = document.createElement('b')
  box.append(title, number)
  el('counts').append(box)
  return number
})
let drawKafka
try {
  drawKafka = makeKafka(el('kafka'))
} catch (error) {
  el('kafkaView').disabled = true
  console.warn('Kafka diagram unavailable',error)
}
function selectView(kafka) {
  document.body.classList.toggle('technical',kafka)
  el('dashboard').hidden = !kafka
  el('inspector').hidden = !kafka
  el('scene').hidden = kafka
  el('kafka').hidden = !kafka
  el('kitchenView').setAttribute('aria-pressed',String(!kafka))
  el('kafkaView').setAttribute('aria-pressed',String(kafka))
  render()
}
el('kafkaView').onclick = () => selectView(true)
el('kitchenView').onclick = () => selectView(false)
let latest
function render() {
  const k = kitchen
  const kafka = !el('kafka').hidden
  if(kafka) renderDashboard(k)
  try {
    if (kafka) drawKafka?.(k)
    else drawScene?.(k)
  } catch (error) {
    if (kafka) {
      drawKafka = null
      el('kafka').textContent = 'Diagram unavailable. Switch to Kitchen to see the simulation.'
    } else {
      drawScene = null
      el('scene').replaceChildren()
    }
    console.warn('Switched to text station view',error)
  }
  const values = [k.total,k.ready,k.burnt,k.discarded]
  counts.forEach((node,i) => update(node,String(values[i])))
  update(el('limit'), k.throttled
    ? 'Auto orders paused until '+k.resumeAt+' orders remain.'
    : 'Capacity · '+k.capacity+' open orders')
  const disabled = paused || k.full
  if (el('place').disabled !== disabled) el('place').disabled = disabled
  k.lanes.forEach((lane,i) => {
    const find = rows[i]
    const {queue,active,served} = lane
    update(find('span'),queue.length+' waiting')
    update(find('.burn'),lane.burn?.until > k.time ? '🔥 #'+lane.burn.id : '')
    update(find('.counter'),active ? icons[active.item]+' #'+active.id : 'Idle')
    const progress = find('progress')
    if (active || progress.value) progress.value = active ? (k.time-lane.start)/(lane.end-lane.start) : 0
    update(find('small'),served ? 'Last ready #'+served.id : 'No pickups yet')
  })
  update(el('retry'),'↻ Retry queue · '+k.retry.length)
  if (latest !== k.events[0]) {
    latest = k.events[0]
    el('events').innerHTML = k.events.map(e =>
      `<div><time>${e.time.toFixed(1)}s</time><b>#${e.id} ${menu[e.item]}</b><code>${e.topic}</code><span>Try ${e.attempt}</span></div>`).join('')
  }
}
function controls() {
  el('status').textContent = paused ? 'Kitchen paused' : 'Kitchen open'
  el('pause').textContent = paused ? '▶ Resume' : 'Ⅱ Pause'
  el('speed').value = el('rate').value
  el('rush').textContent = previousRate === null ? '⚡ Rush hour' : 'End rush hour'
  document.body.classList.toggle('paused',paused)
  render()
}
el('pause').onclick = () => { paused = !paused; controls() }
el('place').onclick = () => {
  const value = el('item').value
  kitchen.place(value === '' ? undefined : Number(value))
  render()
}
el('rush').onclick = () => {
  const rate = el('rate')
  const old = rate.value
  rate.value = previousRate ?? 10
  previousRate = previousRate === null ? old : null
  controls()
}
el('rate').oninput = () => { previousRate = null; controls() }
el('reset').onclick = () => {
  kitchen = new Kitchen()
  resetInspector()
  paused = false
  previousRate = null
  el('rate').value = 1
  el('burn').value = el('item').value = ''
  controls()
}
;[0,3,6,2,1].forEach(i=>kitchen.place(i))
controls()
setInterval(() => {
  if (paused || document.hidden) return
  const burn = el('burn').value
  kitchen.tick(.05, Number(el('rate').value), burn === '' ? undefined : Number(burn))
  render()
},50)
