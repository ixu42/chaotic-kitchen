const stations = [
  {name:'Grill', min:1.5, max:3.5, burn:.12},
  {name:'Drinks', min:.4, max:1, burn:.05},
  {name:'Dessert', min:.8, max:2, burn:.08}
]
const menu = ['burger','steak','fries','coffee','soda','smoothie','cake','ice-cream','pie']
const icons = [...'🍔🥩🍟☕🥤🍹🍰🍦🥧']

class Kitchen {
  constructor(random = Math.random, capacity = 100) {
    this.capacity = capacity
    this.resumeAt = Math.floor(capacity * .9)
    this.throttled = false
    this.random = random
    this.time = this.credit = this.total = this.ready = this.burnt = this.discarded = 0
    this.lanes = stations.map(() => ({queue:[], active:null}))
    this.retry = []
    this.events = []
    this.offsets = {}
    this.samples = []
    this.lastSample = {total:0, ready:0}
  }

  log(order, topic) {
    // Stable demo routing across retries. Each topic partition owns its offsets.
    const partition = order.id % 3
    const offsets = this.offsets[topic] ??= [0,0,0]
    const offset = offsets[partition]++
    this.events.unshift({...order, topic, partition, offset, time:this.time})
    this.events.length = Math.min(20, this.events.length)
  }

  enqueue(order) {
    const i = Math.floor(order.item / 3)
    this.lanes[i].queue.push(order)
    this.log(order,'station.' + stations[i].name.toLowerCase())
  }

  get open() {
    return this.total - this.ready - this.discarded
  }

  get full() {
    return this.open >= this.capacity
  }

  place(item) {
    if (this.full) return false
    item ??= Math.floor(this.random()*menu.length)
    const order = {id:++this.total, item, attempt:1}
    this.log(order,'orders.incoming')
    this.enqueue(order)
    if (this.full) this.throttled = true
    return true
  }

  tick(dt, rate, burnOverride) {
    this.time += dt
    this.credit = this.throttled ? 0 : this.credit + dt * rate
    while (this.credit >= 1) {
      this.credit--
      if (!this.place()) this.credit = 0
    }
    // A single retry worker handles the dead-letter queue in order.
    while (this.retry.length) {
      const order = this.retry[0]
      if (order.attempt >= 3) {
        this.discarded++
        this.log(order,'orders.discarded')
      } else {
        order.due ??= this.time + 1.5
        if (order.due > this.time) break
        order.attempt++
        delete order.due
        this.enqueue(order)
      }
      this.retry.shift()
    }
    this.lanes.forEach((lane,i) => {
      const cfg = stations[i]
      if (lane.active && this.time >= lane.end) {
        const order = lane.active
        lane.active = null
        if (this.random() < (burnOverride ?? cfg.burn)) {
          this.burnt++
          this.log(order,'orders.burnt')
          this.retry.push(order)
          lane.burn = {id:order.id, until:this.time + .6}
        } else {
          this.ready++
          this.log(order,'orders.ready')
          lane.served = {...order, time:this.time}
        }
      }
      if (!lane.active && lane.queue.length) {
        lane.active = lane.queue.shift()
        lane.start = this.time
        lane.end = this.time + cfg.min + this.random()*(cfg.max-cfg.min)
      }
    })
    if (this.open <= this.resumeAt) this.throttled = false
    const second = Math.floor(this.time + 1e-8)
    if (second > (this.samples.at(-1)?.second ?? 0)) {
      this.samples.push({
        second,
        incoming:this.total-this.lastSample.total,
        ready:this.ready-this.lastSample.ready,
        lag:this.lanes.map(lane=>lane.queue.length)
      })
      if (this.samples.length > 30) this.samples.shift()
      this.lastSample = {total:this.total, ready:this.ready}
    }
  }
}
if (typeof module !== 'undefined') module.exports = Kitchen
