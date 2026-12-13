const stations = [
  {name:'Grill', min:1.5, max:3.5, burn:.12},
  {name:'Drinks', min:.4, max:1, burn:.05},
  {name:'Dessert', min:.8, max:2, burn:.08}
]
const menu = ['burger','steak','fries','coffee','soda','smoothie','cake','ice-cream','pie']
const icons = [...'🍔🥩🍟☕🥤🍹🍰🍦🥧']

class Kitchen {
  constructor(random = Math.random) {
    this.random = random
    this.time = this.credit = this.total = this.ready = this.burnt = this.discarded = 0
    this.lanes = stations.map(() => ({queue:[], active:null}))
    this.retry = []
    this.events = []
  }

  log(order, topic) {
    this.events.unshift({...order, topic, time:this.time})
    this.events.length = Math.min(20, this.events.length)
  }

  enqueue(order) {
    const i = Math.floor(order.item / 3)
    this.lanes[i].queue.push(order)
    this.log(order,'station.' + stations[i].name.toLowerCase())
  }

  place(item = Math.floor(this.random()*menu.length)) {
    const order = {id:++this.total, item, attempt:1}
    this.log(order,'orders.incoming')
    this.enqueue(order)
  }

  tick(dt, rate, burnOverride) {
    this.time += dt
    this.credit += dt * rate
    while (this.credit >= 1) {
      this.credit--
      this.place()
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
          lane.flash = this.time + .6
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
  }
}
if (typeof module !== 'undefined') module.exports = Kitchen
