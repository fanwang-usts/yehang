import type { Point } from './route.ts'

type TrackPoint = Point & { heading: number }
type TrackSample = TrackPoint & { along: number }

export const HARBOUR_LANDMARKS = [
  { id: 'bridge', name: '港湾大桥', code: 'HB', x: 247, y: 785 },
  { id: 'opera', name: '悉尼歌剧院', code: 'OH', x: 724, y: 1350 },
  { id: 'quay', name: '环形码头', code: 'CQ', x: 920, y: 1765 },
] as const

export const ESCORT_SECONDS = 9
export const ESCORT_RANGE = 320
export const FERRY_SPEED = 90
export const ESCORT_SPEED_TOLERANCE = 32
const FERRY_LOOP = [
  { x: 2820, y: 910 }, { x: 2310, y: 910 }, { x: 1790, y: 1040 },
  { x: 1350, y: 1190 }, { x: 1100, y: 1425 }, { x: 1125, y: 1240 },
  { x: 1180, y: 900 }, { x: 1650, y: 680 }, { x: 2210, y: 640 },
  { x: 2670, y: 675 }, { x: 2820, y: 910 },
]
const QUAY_ROUTE = [FERRY_LOOP[4], { x: 1082, y: 1570 }, { x: 965, y: 1695 }, { x: 880, y: 1702 }]
const TURN_INDEX = 4 * 24

function makeTrack(points: readonly Point[]) {
  const result: TrackSample[] = []
  const closed = points[0] === points.at(-1) || (points[0].x === points.at(-1)?.x && points[0].y === points.at(-1)?.y)
  let along = 0
  for (let i = 0; i < points.length - 1; i++) {
    const a = i === 0 && closed ? points[points.length - 2] : points[Math.max(0, i - 1)]
    const b = points[i]
    const c = points[i + 1]
    const d = i === points.length - 2 && closed ? points[1] : points[Math.min(i + 2, points.length - 1)]
    const end = i === points.length - 2 ? 24 : 23
    for (let j = 0; j <= end; j++) {
      const t = j / 24
      const curve = (p: number, q: number, r: number, s: number) =>
        q + t * 0.5 * ((r - p) + t * ((2 * p - 5 * q + 4 * r - s) + t * (3 * (q - r) + s - p)))
      const x = curve(a.x, b.x, c.x, d.x)
      const y = curve(a.y, b.y, c.y, d.y)
      const previous = result.at(-1)
      const heading = previous ? Math.atan2(y - previous.y, x - previous.x) : Math.atan2(c.y - a.y, c.x - a.x)
      if (previous) along += Math.hypot(x - previous.x, y - previous.y)
      result.push({ x, y, along, heading })
    }
  }
  return result
}

const outward = makeTrack(FERRY_LOOP)
const docking = makeTrack(QUAY_ROUTE)
const quayTurn = outward[TURN_INDEX].along

function pointOn(track: readonly TrackSample[], along: number): TrackPoint {
  const next = track.findIndex(point => point.along >= along)
  if (next <= 0) return next === 0 ? track[0] : track[track.length - 1]
  const a = track[next - 1]
  const b = track[next]
  const mix = (along - a.along) / (b.along - a.along)
  return { x: a.x + (b.x - a.x) * mix, y: a.y + (b.y - a.y) * mix, heading: b.heading }
}

export function harbourDistance(a: Point, b: Point) { return Math.hypot(a.x - b.x, a.y - b.y) }

export class HarbourEscort {
  ferry = pointOn(outward, 0)
  speed = FERRY_SPEED
  elapsed = 0
  matched = 0
  matching = false
  phase: 'escort' | 'docking' | 'arrived' = 'escort'
  private along = 0

  step(plane: Point & { speed: number; heading: number }, dt: number) {
    if (this.phase === 'arrived') return
    this.elapsed += dt

    const range = harbourDistance(plane, this.ferry)
    const delta = plane.heading - this.ferry.heading
    this.matching = range <= ESCORT_RANGE && Math.cos(delta) > 0.64
      && Math.abs(plane.speed - FERRY_SPEED) <= ESCORT_SPEED_TOLERANCE
    if (this.phase === 'escort' && this.matching) this.matched = Math.min(ESCORT_SECONDS, this.matched + dt)

    if (this.phase === 'escort') {
      const before = this.along
      this.along += this.speed * dt
      if (before <= quayTurn && this.along > quayTurn && this.matched >= ESCORT_SECONDS && range < 395) {
        this.phase = 'docking'
        this.along = 0
        this.ferry = pointOn(docking, 0)
      } else {
        const total = outward[outward.length - 1].along
        this.along %= total
        this.ferry = pointOn(outward, this.along)
      }
      return
    }

    const end = docking[docking.length - 1].along
    this.speed = Math.min(this.speed, 22 + Math.max(0, end - this.along) * 0.36)
    this.along += this.speed * dt
    this.ferry = pointOn(docking, this.along)
    if (this.along >= end) {
      this.phase = 'arrived'
      this.speed = 0
    }
  }

  get target() {
    return { ...this.ferry, id: 'ferry' as const, name: '回港渡轮', code: 'F1', radius: ESCORT_RANGE, note: '' }
  }

  get lead() {
    const path = this.phase === 'escort' ? outward : docking
    return pointOn(path, this.along + this.speed * 1.65)
  }

}
