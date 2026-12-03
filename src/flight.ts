import { clamp, FLIGHTS, RUNWAY, WORLD, wrapAngle, type Point } from './route.ts'
import { AIRFRAMES, type AirframeId } from './airframes.ts'

export type Controls = { turn: number; throttle: number }
export const CRUISE = AIRFRAMES.tern.cruise
export const MIN_SPEED = AIRFRAMES.tern.minimum
export const MAX_SPEED = AIRFRAMES.tern.maximum
export const AIRSPACE_MARGIN = 115

export const follow = (current: number, target: number, rate: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-rate * dt))

export class Aircraft {
  x: number
  y: number
  heading: number
  yaw = 0
  speed: number
  vx: number
  vy: number
  bank = 0
  lift = 0
  edge = false
  airtime = 0

  readonly airframe: AirframeId
  private readonly bounds: Readonly<typeof WORLD>

  constructor(start = FLIGHTS[0].start, airframe: AirframeId = 'tern', bounds = WORLD) {
    this.airframe = airframe
    this.bounds = bounds
    this.speed = AIRFRAMES[airframe].cruise
    this.x = start.x
    this.y = start.y
    this.heading = start.heading
    this.vx = Math.cos(this.heading) * this.speed
    this.vy = Math.sin(this.heading) * this.speed
  }

  step(dt: number, input: Controls, gust = 0, airCurrent?: Point) {
    this.airtime += dt
    const frame = AIRFRAMES[this.airframe]
    const aim = input.throttle > 0 ? frame.maximum : input.throttle < 0 ? frame.minimum : frame.cruise
    this.speed = follow(this.speed, aim, 1.45, dt)

    const inset = AIRSPACE_MARGIN + 145
    const edgeX = clamp(this.x, inset, this.bounds.width - inset) - this.x
    const edgeY = clamp(this.y, inset, this.bounds.height - inset) - this.y
    this.edge = Math.hypot(edgeX, edgeY) > 65

    const turnForSpeed = frame.turn - 0.45 * (this.speed - frame.cruise) / (frame.maximum - frame.cruise)
    let yawTarget = input.turn * turnForSpeed
    if (this.edge) {
      const turnInward = wrapAngle(Math.atan2(edgeY, edgeX) - this.heading)
      // Preserve control if the player is already banking back into the map.
      if (Math.abs(turnInward) > 0.72 && input.turn * turnInward <= 0) {
        const strength = clamp((Math.hypot(edgeX, edgeY) - 65) / 75, 0, 1)
        const inwardYaw = Math.sign(turnInward) * 2.6
        yawTarget = follow(yawTarget, inwardYaw, 3.2, strength)
      }
    }

    this.yaw = follow(this.yaw, yawTarget, frame.yawResponse, dt)
    this.heading = wrapAngle(this.heading + this.yaw * dt)
    const windX = ((airCurrent?.x ?? gust * 23) + Math.sin(this.y * 0.004 + this.airtime * 0.62) * (12 + gust * 9)) * frame.wind
    const windY = ((airCurrent?.y ?? 0) + Math.cos(this.x * 0.003 - this.airtime * 0.5) * (9 + gust * 9)) * frame.wind
    this.vx = follow(this.vx, Math.cos(this.heading) * this.speed + windX, 4.3, dt)
    this.vy = follow(this.vy, Math.sin(this.heading) * this.speed + windY, 4.3, dt)
    this.x = clamp(this.x + this.vx * dt, AIRSPACE_MARGIN, this.bounds.width - AIRSPACE_MARGIN)
    this.y = clamp(this.y + this.vy * dt, AIRSPACE_MARGIN, this.bounds.height - AIRSPACE_MARGIN)
    this.bank = follow(this.bank, this.yaw / frame.turn, 5.1, dt)
    this.lift = follow(this.lift, input.throttle * 4 + Math.sin(this.airtime * 2.15) * 2.6, 3, dt)
  }

  rollOnRunway(dt: number) {
    this.speed = follow(this.speed, 0, 1.45, dt)
    if (this.speed < 4) this.speed = 0
    this.heading += wrapAngle(RUNWAY.heading - this.heading) * (1 - Math.exp(-4 * dt))
    this.vx = Math.cos(this.heading) * this.speed
    this.vy = Math.sin(this.heading) * this.speed
    this.x += this.vx * dt
    this.y += this.vy * dt
    this.lift = follow(this.lift, 0, 6, dt)
    this.bank = follow(this.bank, 0, 6, dt)
  }
}
