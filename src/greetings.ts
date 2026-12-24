import type { Speaker } from './dialogue.ts'
import { entrance, shopAt, type Shop } from './layout.ts'
import { distance, type Point } from './routes.ts'

// This runs on walking time. A greeting belongs to a doorway crossing or
// an encounter, never a roll of the dice on each animation frame.
export class Greetings {
  private time = 0
  private inside?: Shop
  private passing?: Point & { speaker: Speaker }
  private nextPass = 0
  private missed = 0
  private last = new Map<Speaker, number>()
  private random: () => number

  constructor(random = Math.random) {
    this.random = random
  }

  afterConversation() {
    this.nextPass = Math.max(this.nextPass, this.time + 7)
  }

  update(dt: number, p: Point & { moving: boolean }, near?: Point & { speaker: Speaker }) {
    this.time += dt
    const shop = p.layer ? undefined : shopAt(p.x < 0 ? -1 : 1, p.s)
    const depth = shop ? Math.abs(p.x) - entrance(shop) : -Infinity
    if (this.inside && (this.inside !== shop || depth < -0.8)) this.inside = undefined
    if (shop && depth > 0.16 && depth <= shop.depth && !this.inside) {
      this.inside = shop
      this.nextPass = this.time + 7
      // Keep the welcome from repeating if the player dithers at the door.
      if (this.time - (this.last.get(shop.id) ?? -Infinity) > 8) {
        this.last.set(shop.id, this.time)
        return shop.id
      }
    }

    if (this.passing && distance(p, this.passing) > 3.5) this.passing = undefined
    if (!near || this.inside || !p.moving || this.passing === near) return
    // 'near' is already checked for distance and line of sight in Neighbours.
    this.passing = near
    if (this.time < this.nextPass || this.time - (this.last.get(near.speaker) ?? -Infinity) < 50) return
    if (this.missed < 2 && this.random() >= 0.4) {
      this.missed++
      return
    }
    this.missed = 0
    this.nextPass = this.time + 14
    this.last.set(near.speaker, this.time)
    return near.speaker
  }
}
