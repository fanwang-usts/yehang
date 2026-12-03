import type { Point } from './route.ts'

export const DUNE_LIFTS = [
  { id: 'north-lift', name: '雾边沙脊', code: 'N', x: 1110, y: 648, radius: 244, across: 192, angle: 0.81, note: '沙脊上升气流。' },
  { id: 'south-lift', name: '泻湖沙脊', code: 'S', x: 1510, y: 1290, radius: 283, across: 210, angle: 1.06, note: '泻湖上游的上升气流。' },
] as const

export const PELICAN_LIGHT = { id: 'pelican-light', name: '鹈鹕角灯塔', code: 'PP', x: 590, y: 181 } as const
export const LAGOON = { id: 'lagoon', name: '桑威奇港泻湖', code: 'SH', x: 1130, y: 1850, radius: 184, note: '滑翔抵达泻湖。' } as const
export const WALVIS_EAST_LANDMARKS = [
  { id: 'dry-channel', name: '干河床', code: '河', x: 3900, y: 1530 },
  { id: 'salt-pans', name: '粉盐田', code: '盐', x: 4590, y: 1090 },
] as const
export const DUNE_BORROW = 7
export const DUNE_SINK = 5.6
const MIN_HEIGHT = 16
const CLEAR_HEIGHT = 32
const LAGOON_COAST = 1.3
type Lift = (typeof DUNE_LIFTS)[number]
export type DuneSite = Lift | typeof LAGOON

export function liftAt(at: Point, lift: Lift) {
  const dx = at.x - lift.x
  const dy = at.y - lift.y
  const along = dx * Math.cos(lift.angle) + dy * Math.sin(lift.angle)
  const across = -dx * Math.sin(lift.angle) + dy * Math.cos(lift.angle)
  const reach = Math.hypot(along / lift.radius, across / lift.across)
  return Math.max(0, 1 - reach ** 2)
}

export class DuneGlide {
  height = 68
  borrowed = 0
  reached = 0
  powered = false
  assist = false
  finished = false
  lift = 0
  private coastTime = 0

  get target(): DuneSite | undefined {
    if (this.finished) return undefined
    return DUNE_LIFTS[this.reached] ?? LAGOON
  }

  powerFor(throttle: number) { return this.assist || throttle > 0 }

  step(at: Point, dt: number, powered: boolean): DuneSite | undefined {
    if (this.finished) return
    this.powered = powered
    const strengths = DUNE_LIFTS.map(lift => liftAt(at, lift))
    this.lift = Math.max(...strengths)
    const rate = (powered ? 20 : 0) + this.lift * 24 - DUNE_SINK
    this.height = Math.max(0, Math.min(100, this.height + rate * dt))
    this.coastTime = powered ? 0 : this.coastTime + dt
    this.assist = this.height <= MIN_HEIGHT || (this.assist && this.height < CLEAR_HEIGHT)

    const active = DUNE_LIFTS[this.reached]
    if (active) {
      if (!powered) this.borrowed += Math.max(0, strengths[this.reached] * 24 - DUNE_SINK) * dt
      if (this.borrowed < DUNE_BORROW) return
      this.reached++
      this.borrowed = 0
      return active
    }

    if (!powered && this.coastTime >= LAGOON_COAST && Math.hypot(at.x - LAGOON.x, at.y - LAGOON.y) <= LAGOON.radius) {
      this.finished = true
      return LAGOON
    }
  }
}
