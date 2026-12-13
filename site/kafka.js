// The diagram reads the simulation clock and topic records, never wall time.
function makeKafka(host) {
  const ns = 'http://www.w3.org/2000/svg'
  function add(parent,tag,attrs,text) {
    const node = document.createElementNS(ns,tag)
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value)
    if (text) node.textContent=text
    parent.append(node)
    return node
  }
  const svg=add(host,'svg',{viewBox:'0 0 540 464',role:'img','aria-label':
    'Incoming orders pass through a router to station topics and consumers. Success goes to ready. Burnt orders retry at the same station or are discarded after three attempts.'})
  const defs=add(svg,'defs',{})
  const paths=add(svg,'g',{})
  const boxes=add(svg,'g',{})
  const dots=add(svg,'g',{})
  const blue='#88caff', green='#71e4b7', orange='#ff987c', gold='#ffd477'
  const palette=[orange,green,'#d7adff']
  function route(d,color) {
    const id='arrow'+color.slice(1)
    if (!document.getElementById(id)) {
      const marker=add(defs,'marker',{id,viewBox:'0 0 10 10',refX:9,refY:5,
        markerWidth:5,markerHeight:5,orient:'auto'})
      add(marker,'path',{d:'M0 0L10 5L0 10Z',fill:color})
    }
    const path=add(paths,'path',{d,stroke:color,fill:'none','stroke-width':2,
      'stroke-linejoin':'round','marker-end':'url(#'+id+')'})
    return {path,color}
  }
  function box(x,y,title,color,width=156,worker=false) {
    add(boxes,'rect',{x:x-width/2,y,width,height:54,rx:worker?24:7,
      fill:worker?'#37374f':'#191a2d',stroke:color,'stroke-width':1.7})
    add(boxes,'text',{x,y:y+22,fill:color},title)
    const value=add(boxes,'text',{x,y:y+43,fill:'white'})
    return label=>{if(value.textContent!==label)value.textContent=label}
  }
  const incoming=box(103,14,'orders.incoming',blue,182)
  const router=box(352,14,'Router',gold,160,true)
  const intake=route('M194 41H270',blue)
  const ready=box(113,302,'orders.ready',green,194)
  const burnt=box(376,302,'orders.burnt',orange,192)
  const retry=box(376,395,'Retry worker',gold,192,true)
  const discarded=box(113,395,'orders.discarded',orange,194)
  const backoff=route('M376 356V393',orange)
  const discard=route('M280 422H212',orange)
  const lanes=stations.map(({name},i)=>{
    const x=89+168*i
    const topic='station.'+name.toLowerCase()
    return {
      topic,
      waiting:box(x,112,topic,palette[i]),
      consumer:box(x,197,name+' worker',palette[i],150,true),
      first:route('M352 68V85H'+x+'V110',blue),
      again:route('M472 422H521V99H'+(x+26)+'V110',gold),
      work:route('M'+x+' 166V195',palette[i]),
      success:route('M'+(x-12)+' 251V268H113V300',green),
      fail:route('M'+(x+12)+' 251V286H376V300',orange)
    }
  })
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const pool=[]
  let used=0
  function move(edge,fraction,id) {
    if (motion.matches || fraction<0 || fraction>=1) return
    const {path,color}=edge
    edge.length ??= path.getTotalLength()
    const {x,y}=path.getPointAtLength(edge.length*fraction)
    const dot=pool[used] ??= add(dots,'circle',{r:5,stroke:'#151529','stroke-width':1.5})
    used++
    dot.setAttribute('cx',x)
    dot.setAttribute('cy',y)
    dot.setAttribute('fill',color)
    dot.setAttribute('data-order',id)
  }
  return k=>{
    used=0
    incoming(k.total+' sent')
    router('By menu item')
    ready(k.ready+' served')
    burnt(k.burnt+' failures')
    discarded(k.discarded+' dropped')
    const head=k.retry[0]
    const delay = head?.due ? Math.max(0,head.due-k.time).toFixed(1)+'s' : 'queued'
    retry(head ? '#'+head.id+' · '+delay : 'Idle')
    k.lanes.forEach(({queue,active,start,end},i)=>{
      const lane=lanes[i]
      lane.waiting(queue.length+' waiting')
      lane.consumer(active?'#'+active.id+' · try '+active.attempt:'Idle')
      if(active) move(lane.work,(k.time-start)/(end-start),active.id)
    })
    for(const event of k.events) {
      const age=k.time-event.time
      if(age>.5) break
      const lane=lanes[Math.floor(event.item/3)]
      switch(event.topic) {
        case 'orders.incoming': move(intake,age/.1,event.id); break
        case lane.topic:
          if(event.attempt===1) move(lane.first,(age-.1)/.25,event.id)
          else move(lane.again,age/.4,event.id)
          break
        case 'orders.ready': move(lane.success,age/.35,event.id); break
        case 'orders.burnt':
          move(lane.fail,age/.25,event.id)
          move(backoff,(age-.25)/.15,event.id)
          break
        case 'orders.discarded': move(discard,age/.35,event.id); break
      }
    }
    while(pool.length>used) pool.pop().remove()
  }
}
