// Isometric tile coordinates. Each production line occupies four rows.
function makeScene(host) {
  const app = new PIXI.Application({
    width:960, height:610, resolution:1.5, backgroundAlpha:0,
    forceCanvas:true, autoStart:false, sharedTicker:false
  })
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const ink = '#342840', cream = '#fff6db'
  const colors = ['#fa674a','#20bca7','#c387f7']
  const dark = ['#ae3837','#127574','#7447a5']
  const point = (a,b) => [480+40*(a-b),70+20*(a+b)]
  // Rasterize the room and reusable character parts once.
  function art(w,h,paint) {
    const canvas = document.createElement('canvas')
    canvas.width = w*2
    canvas.height = h*2
    const c = canvas.getContext('2d')
    c.scale(2,2)
    c.lineJoin = c.lineCap = 'round'
    function fill(color,line=0) {
      c.fillStyle=color
      c.fill()
      if(line) {
        c.strokeStyle=ink
        c.lineWidth=line
        c.stroke()
      }
    }
    function oval(x,y,rx,ry,color,line) {
      c.beginPath()
      c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
      fill(color,line)
    }
    function poly(points,color,line) {
      c.beginPath()
      points.forEach(([x,y])=>c.lineTo(x,y))
      c.closePath()
      fill(color,line)
    }
    function text(value,x,y,size,color=ink) {
      c.fillStyle=color
      c.font='900 '+size+'px system-ui, sans-serif'
      c.textAlign='center'
      c.fillText(value,x,y)
    }
    paint({oval,poly,text,c})
    return PIXI.Texture.from(canvas)
  }
  function sprite(texture,x=0,y=0) {
    const s = new PIXI.Sprite(texture)
    s.scale.set(.5)
    s.anchor.set(.5)
    s.position.set(x,y)
    app.stage.addChild(s)
    return s
  }
  const room = art(960,610,({poly,oval,text})=>{
    function block(a,b,w,d,z,h,top,left,right,line=2) {
      const corners = [[a,b],[a+w,b],[a+w,b+d],[a,b+d]]
      const face = height=>corners.map(([u,v])=>{
        const [x,y]=point(u,v)
        return [x,y-height]
      })
      const base=face(z), lid=face(z+h)
      poly([base[3],base[2],lid[2],lid[3]],left,line)
      poly([base[2],base[1],lid[1],lid[2]],right,line)
      poly(lid,top,line)
    }
    block(0,0,11,11,-22,22,cream,'#996054','#744551',4)
    for(let i=0;i<11;i++) for(let j=0;j<11;j++)
      block(i,j,1,1,0,0,(i+j)%2?'#f7d8ad':'#ffe9c3',null,null,0)
    for(let n=0;n<11;n++){
      const red=n%2?'#dd4d41':cream
      block(n,0,1,.17,0,58,cream,red,ink)
      block(0,n,.17,1,0,58,cream,ink,red)
    }
    for(let i=0;i<3;i++){
      const b=1.6+i*4
      const [x,y]=point(.9,b)
      block(.35,b-.62,8.35,1.24,0,28,'#66586e','#554458',ink)
      block(.3,b-.68,8.5,1.36,28,6,'#93889c','#cdbaca','#796479')
      block(.45,b-.48,8.2,.96,34,1,'#42394e',ink,ink)
      block(3.55,b-.95,2.1,1.9,0,37,cream,colors[i],dark[i])
      block(3.45,b-1,2.3,2,37,6,'#fff6dc',cream,'#dbaf96')
      block(3.9,b-.6,1.4,1.2,43,3,dark[i],ink,ink)
      for(let j=0;j<3;j++){
        const [u,v]=point(3.95+j*.5,b+.95)
        oval(u,v-19,6,6,cream,2)
      }
      oval(x,y-38,29,15,colors[i],3)
      poly([[x-51,y-96],[x+51,y-96],[x+51,y-58],[x-51,y-58]],dark[i],3)
      text(stations[i].name.toUpperCase(),x,y-70,19,'white')
    }
  })
  sprite(room,480,305)
  function person(i,chef) {
    return art(94,122,({oval,poly,c})=>{
      const skin=['#efaa75','#a65e40','#ffc494'][i]
      const shirt=colors[chef?i:(i+1)%3]
      oval(47,94,27,24,shirt,3)
      if(chef) poly([[33,81],[61,81],[66,114],[28,114]],cream,2)
      oval(47,56,33,32,ink)
      oval(47,61,29,25,skin,3)
      const x=chef?43:36
      for(const u of [x-10,x+10]) oval(u,60,3,5,ink)
      oval(x+16,69,5,3,'#ea755c')
      c.beginPath()
      c.arc(x,67,6,.2,Math.PI-.2)
      c.lineWidth=3
      c.strokeStyle=ink
      c.stroke()
      if(chef){
        oval(47,31,34,19,cream,3)
        for(const u of [25,47,69]) oval(u,u===47?19:24,18,16,cream,2)
        oval(47,28,31,14,cream)
      } else {
        oval(47,34,33,14,shirt,3)
        oval(32,43,30,6,shirt,3)
      }
    })
  }
  const food=icons.map(icon=>art(60,58,({oval,text})=>{
    oval(30,40,27,13,cream,2)
    text(icon,30,41,33)
  }))
  const ticket=art(34,40,({poly,text})=>{
    poly([[2,2],[32,2],[32,37],[2,37]],cream,2)
    text('≡',17,27,23)
  })
  const roller=art(36,20,({poly})=>poly([[0,17],[32,1],[35,3],[3,19]],'#82728a'))
  const puff=art(24,24,({oval})=>oval(12,12,11,11,cream))
  const fire=art(64,68,({text})=>text('🔥',32,55,49))
  const hand=art(28,28,({oval})=>oval(14,14,11,11,cream,3))
  const lines=stations.map((_,i)=>{
    const b=1.6+i*4
    const [x,y]=point(4.6,b)
    const chef=sprite(person(i,true),x+23,y-120)
    const rollers=Array.from({length:12},()=>sprite(roller))
    const tickets=Array.from({length:3},()=>sprite(ticket))
    const dish=sprite(food[0],x,y-62)
    const mitt=sprite(hand,x+18,y-78)
    const steam=Array.from({length:3},()=>sprite(puff))
    const flame=sprite(fire,x,y-85)
    const guest=sprite(person(i,false))
    const plate=sprite(food[0])
    return (lane,time,reduced)=>{
      const {active,queue,served}=lane
      const t=reduced?0:time
      const busy=active && !reduced
      const wave=busy?Math.sin(t*10):0
      chef.rotation=wave*.07
      mitt.y=y-76+wave*8
      dish.visible=!!active
      if(active) dish.texture=food[active.item]
      rollers.forEach((s,j)=>{
        const offset=(j%6+(busy?t*2%1:0))*.44
        const [u,v]=point((j<6?.85:5.86)+offset,b)
        s.position.set(u,v-35)
      })
      tickets.forEach((s,j)=>{
        s.visible=queue.length>j
        const progress=busy?(time-lane.start)/(lane.end-lane.start):1
        const [u,v]=point(2.7+.55*progress-j*.8,b)
        s.position.set(u,v-57)
      })
      flame.visible=lane.burn?.until>time
      flame.rotation=Math.sin(t*13)*.1
      steam.forEach((s,j)=>{
        const f=(t+j/3)%1
        s.visible=!!busy || flame.visible
        s.tint=flame.visible?0x534660:0xffffff
        s.position.set(x-14+8*Math.sin(f*6),y-82-f*49)
        s.alpha=1-f
      })
      const age=served?time-served.time:Infinity
      const pickup=reduced?1:Math.min(1,age/.32)
      const leave=reduced?0:Math.min(1,Math.max(0,(age-.32)*2))
      const [gx,gy]=point(9.55,b)
      guest.position.set(gx+leave*38,gy-58+leave*19)
      guest.alpha=1-leave
      guest.visible=age<.82
      plate.visible=guest.visible
      if(served) plate.texture=food[served.item]
      const [px,py]=point(6+pickup*2.7,b)
      plate.position.set(px+leave*38,py-53+leave*19)
      plate.alpha=guest.alpha
    }
  })
  host.append(app.view)
  let previous
  return kitchen=>{
    const reduced = motion.matches
    const state = kitchen.lanes.map(({active,queue,served,burn})=>[
      active?.id,queue.length,served?.id,kitchen.time-served?.time<.82,
      burn?.id,burn?.until>kitchen.time
    ].join(',')).join('|')
    const moving = !reduced && kitchen.lanes.some(({active,burn,served})=>
      active || burn?.until>kitchen.time || kitchen.time-served?.time<.82)
    const key = reduced+'|'+state
    if (!moving && previous===key) return
    previous=key
    lines.forEach((draw,i)=>draw(kitchen.lanes[i],kitchen.time,reduced))
    app.render()
  }
}
