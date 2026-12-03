import type Phaser from 'phaser'
import { Aircraft, AIRSPACE_MARGIN, follow, type Controls } from './flight.ts'
import { clamp, WORLD, wrapAngle, type Point } from './route.ts'

export const BALLOON_MIN_HEIGHT = 40
export const BALLOON_MAX_HEIGHT = 480
const DRIFT_SPEED = 56

/** Gas-balloon artwork and an arcade wind abstraction: steering biases the drift. */
export class Balloon extends Aircraft {
  height = 160
  private verticalSpeed = 0
  private readonly map: Readonly<typeof WORLD>

  constructor(start: Point & { heading: number }, map = WORLD) {
    super(start, 'gull', map)
    this.map = map
    this.speed = DRIFT_SPEED
    this.vx = Math.cos(this.heading) * DRIFT_SPEED
    this.vy = Math.sin(this.heading) * DRIFT_SPEED
  }

  override step(dt: number, input: Controls, gust = 0, airCurrent?: Point) {
    this.airtime += dt
    const targetClimb = clamp(input.throttle, -1, 1) * 32
    this.verticalSpeed = follow(this.verticalSpeed, targetClimb, 1.45, dt)
    this.height = clamp(this.height + this.verticalSpeed * dt, BALLOON_MIN_HEIGHT, BALLOON_MAX_HEIGHT)
    if ((this.height === BALLOON_MAX_HEIGHT && this.verticalSpeed > 0) ||
        (this.height === BALLOON_MIN_HEIGHT && this.verticalSpeed < 0)) this.verticalSpeed = 0

    const inset = AIRSPACE_MARGIN + 155
    const edgeX = clamp(this.x, inset, this.map.width - inset) - this.x
    const edgeY = clamp(this.y, inset, this.map.height - inset) - this.y
    const intoMap = Math.hypot(edgeX, edgeY)
    this.edge = intoMap > 12
    const turn = clamp(input.turn, -1, 1) * 0.58
    const steerHome = this.edge ? clamp(wrapAngle(Math.atan2(edgeY, edgeX) - this.heading) * 1.5, -1.05, 1.05) : 0
    const assistance = clamp((intoMap - 12) / 80, 0, 1)
    this.yaw = follow(this.yaw, turn * (1 - assistance) + steerHome * assistance, 2.2, dt)
    const windShear = Math.sin(this.height * 0.014 + this.airtime * 0.055) * 0.038
    this.heading = wrapAngle(this.heading + (this.yaw + windShear * (1 - assistance)) * dt)
    const drift = DRIFT_SPEED + (this.height - 160) * 0.022
    const windLimit = 18 * (1 - assistance)
    const wx = clamp((airCurrent?.x ?? gust * 13) + Math.sin(this.airtime * 0.5) * 5, -windLimit, windLimit)
    const wy = clamp((airCurrent?.y ?? 0) + Math.cos(this.airtime * 0.43) * 5, -windLimit, windLimit)
    this.vx = follow(this.vx, Math.cos(this.heading) * drift + wx, 1.8, dt)
    this.vy = follow(this.vy, Math.sin(this.heading) * drift + wy, 1.8, dt)
    this.speed = Math.hypot(this.vx, this.vy)
    this.x = clamp(this.x + this.vx * dt, AIRSPACE_MARGIN, this.map.width - AIRSPACE_MARGIN)
    this.y = clamp(this.y + this.vy * dt, AIRSPACE_MARGIN, this.map.height - AIRSPACE_MARGIN)
    this.lift = (this.height - BALLOON_MIN_HEIGHT) * 0.022 + Math.sin(this.airtime * 1.4) * 1.2
  }
}

export function drawBalloon(pen: Phaser.GameObjects.Graphics) {
  const outline = [
    { x: 0, y: -31 }, { x: 13, y: -29 }, { x: 21, y: -22 }, { x: 23, y: -12 },
    { x: 21, y: -3 }, { x: 13, y: 9 }, { x: 6, y: 14 }, { x: -6, y: 14 },
    { x: -13, y: 9 }, { x: -21, y: -3 }, { x: -23, y: -12 }, { x: -21, y: -22 },
    { x: -13, y: -29 },
  ]
  pen.fillStyle(0xaa713d).fillPoints(outline, true)
  pen.fillStyle(0x426286).fillEllipse(-11, -11, 15, 34).fillEllipse(12, -11, 12, 32)
  pen.fillStyle(0xe0b56e).fillEllipse(1, -12, 14, 37)
  pen.lineStyle(2.3, 0x1d2534).strokePoints(outline, true)
  pen.lineStyle(2, 0xf2ce84, 0.9)
    .lineBetween(-15, -22, -9, -24).lineBetween(-9, -11, -4, -15)
    .lineBetween(-15, -6, -10, -10).lineBetween(5, -23, 8, -19)
    .lineBetween(12, -6, 16, -10).lineBetween(-4, 1, 1, -3)
  pen.lineStyle(1.6, 0xe3bd84).lineBetween(-6, 12, -7, 22).lineBetween(6, 12, 7, 22)
  pen.fillStyle(0x30232d).fillRect(-8, 20, 16, 10)
  pen.fillStyle(0xb78350).fillRect(-6, 22, 12, 6)
  pen.lineStyle(1, 0xe4af69).lineBetween(-6, 25, 6, 25)
    .lineBetween(-3, 22, -3, 28).lineBetween(3, 22, 3, 28)
}