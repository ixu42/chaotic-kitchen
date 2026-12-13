const el = id => document.getElementById(id)
let kitchen = new Kitchen()
let paused = false
let previousRate = null
const chef = `<svg viewBox="0 0 90 90" aria-hidden="true">
<g stroke="#242738" stroke-width="3" fill="#fffdf5" stroke-linejoin="round">
<path d="M17 89Q18 61 45 61T73 89"/>
<path fill="var(--accent)" d="M29 65L45 73L60 65L54 81H35Z"/>
<rect x="19" y="24" width="52" height="44" rx="20" fill="#f3ae79"/>
<path d="M20 39V30C0 26 15 1 31 12C38 -2 54 0 60 12C81 3 88 30 70 30V39Z"/>
<path d="M34 22V31M56 22V31M34 46V51M56 46V51M39 55Q45 61 51 55" fill="none" stroke-linecap="round"/>
</g></svg>`
menu.forEach((name,i) => el('item').add(new Option(icons[i]+' '+name,i)))
const rows = stations.map((station,i) => {
  const row = document.createElement('article')
  row.innerHTML = `<div class="queue"><b>${station.name}</b><span></span><div class="belt"></div></div>
    <div class="cook"><strong class="burn"></strong>${chef}<div class="counter"></div><progress max="1" aria-label="${station.name} progress"></progress></div>
    <div class="out"><div class="plate"></div><small></small></div>`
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
let latest
function render() {
  const k = kitchen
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
    update(find('.belt'),queue.slice(0,4).reverse().map(o=>icons[o.item]).join(''))
    update(find('.burn'),lane.burn?.until > k.time ? '🔥 #'+lane.burn.id : '')
    update(find('.counter'),active ? icons[active.item]+' #'+active.id : 'Idle')
    const progress = find('progress')
    if (active || progress.value) progress.value = active ? (k.time-lane.start)/(lane.end-lane.start) : 0
    const plate = find('.plate')
    if (served && plate.dataset.id !== String(served.id)) {
      plate.dataset.id = served.id
      plate.textContent = icons[served.item]
      find('small').textContent = '#'+served.id+' ready'
    } else if (!served && plate.dataset.id) {
      plate.dataset.id = plate.textContent = find('small').textContent = ''
    }
    const transform = served ? 'translateX('+Math.min(0,(k.time-served.time-.32)*150)+'px)' : ''
    if (plate.style.transform !== transform) plate.style.transform = transform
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
