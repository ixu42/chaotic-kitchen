// Each sparkline shows one sample per simulated second, newest on the right.
function series(host,labels,colors,live=false) {
  const rows = labels.map((label,i)=>{
    const row=document.createElement('div')
    row.className='series'
    row.style.color=colors[i]
    row.innerHTML=`<span>${label}</span><svg viewBox="0 0 300 38" preserveAspectRatio="none" aria-hidden="true"><path/></svg><b>–</b>`
    host.append(row)
    return row
  })
  return samples=>{
    const peak=Math.max(1,...samples.flat())
    rows.forEach((row,i)=>{
      const points=samples.map((sample,j)=>{
        const x=300-10*(samples.length-j)
        return 'M'+(x+1)+' 37v-'+(36*sample[i]/peak)+'h8V37Z'
      })
      row.querySelector('path').setAttribute('d',points.join(' '))
      if(!live) row.querySelector('b').textContent=samples.at(-1)?.[i] ?? '–'
    })
  }
}
const ratesChart=series(document.getElementById('rates'),['Incoming','Ready'],['#88caff','#71e4b7'])
const lagChart=series(document.getElementById('lag'),stations.map(s=>s.name),['#ff987c','#71e4b7','#d7adff'],true)
const liveLag=document.querySelectorAll('#lag b')
const partitions=document.getElementById('partitions')
const records=document.getElementById('record')
let sampleHead, eventHead, pinned
function showRecord(event) {
  const fields=document.getElementById('fields')
  fields.replaceChildren()
  if(!event) {
    fields.textContent='Waiting for the first order.'
    return
  }
  const values={
    Topic:event.topic, Partition:'P'+event.partition, Offset:event.offset,
    'Order key':'#'+event.id, Item:menu[event.item], Attempt:event.attempt,
    'Simulation time':event.time.toFixed(2)+'s'
  }
  for(const [key,value] of Object.entries(values)){
    const term=document.createElement('dt')
    const data=document.createElement('dd')
    term.textContent=key
    data.textContent=value
    fields.append(term,data)
  }
}
function resetInspector(){
  pinned=null
  records.length=1
  records.selectedIndex=0
  showRecord(null)
}
records.onchange=()=>{
  pinned=records.selectedOptions[0]?.record
  showRecord(pinned || eventHead)
}
function renderDashboard(k) {
  const last=k.samples.at(-1)
  if(sampleHead!==last) {
    sampleHead=last
    ratesChart(k.samples.map(s=>[s.incoming,s.ready]))
    lagChart(k.samples.map(s=>s.lag))
  }
  liveLag.forEach((value,i)=>{
    const count=String(k.lanes[i].queue.length)
    if(value.textContent!==count) value.textContent=count
  })
  const head=k.events[0]
  if(eventHead!==head) {
    eventHead=head
    if(!pinned) showRecord(head)
  }
  // Do not move options under the keyboard or an open native picker.
  if(records!==document.activeElement && records.snapshot!==head) {
    records.snapshot=head
    records.length=1
    const events=pinned && !k.events.includes(pinned)?[pinned,...k.events]:k.events
    for(const event of events){
      const option=new Option('#'+event.id+' · '+event.topic+' · '+event.time.toFixed(2)+'s')
      option.record=event
      records.add(option)
      if(event===pinned) option.selected=true
    }
  }
  const cells=k.lanes.map(lane=>{
    const waiting=[0,0,0]
    for(const order of lane.queue) waiting[order.id%3]++
    return waiting
  })
  const signature=cells.flat().join(',')
  if(partitions.dataset.counts===signature) return
  partitions.dataset.counts=signature
  partitions.innerHTML='<span>Topic</span><span>P0</span><span>P1</span><span>P2</span>'+
    cells.map((row,i)=>'<span>'+stations[i].name+'</span>'+row.map(value=>
      `<b style="--load:${Math.min(100,value*10)}%">${value}</b>`).join('')).join('')
}
