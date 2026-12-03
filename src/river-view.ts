import type Phaser from 'phaser'
import { ALLEY_LIGHTS, KYOTO_EXITS, KYOTO_REVEAL_SECONDS, PAGODA, RIVER_BRIDGES, type RiverFlight } from './river-flight.ts'

// The bank edges and bridge gaps follow the existing painted map in world coordinates.
const BANKS = [
  [0, 1280, 2190], [400, 1100, 2130], [580, 1080, 2070], [820, 930, 2040],
  [1050, 950, 1970], [1230, 1000, 1930], [1510, 875, 2020], [1740, 815, 2040],
  [1930, 835, 2050], [2190, 890, 2080], [2400, 805, 2090],
] as const

const wetGround = (y: number) => RIVER_BRIDGES.every(bridge => Math.abs(y - bridge.y) > 95)
const unit = (value: number) => Math.max(0, Math.min(1, value))

function banksAt(y: number) {
  const end = BANKS.findIndex(bank => bank[0] > y)
  if (end < 1) return BANKS.at(-1)!.slice(1)
  const [y0, left, right] = BANKS[end - 1]
  const [y1, nextLeft, nextRight] = BANKS[end]
  const span = (y - y0) / (y1 - y0)
  return [left + (nextLeft - left) * span, right + (nextRight - right) * span]
}

function lamp(pen: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number, size = 1) {
  pen.fillStyle(0xffab58, alpha * 0.14).fillEllipse(x, y, 46 * size, 34 * size)
  pen.fillStyle(0xf9b465, alpha * 0.24).fillEllipse(x, y, 24 * size, 19 * size)
  pen.fillStyle(0xffc878, alpha * 0.56).fillCircle(x, y, 7 * size)
  pen.fillStyle(0xffedb8, alpha).fillCircle(x, y, 3.5 * size)
}

export function drawKyotoGround(pen: Phaser.GameObjects.Graphics, river: RiverFlight, time: number, reducedMotion: boolean) {
  pen.clear()
  const dry = unit((river.revealTime ?? 0) / KYOTO_REVEAL_SECONDS)
  for (let i = 0; i < 78; i++) {
    const y = (i * 151.7 + time * (21 + i % 4 * 4)) % 2400
    if (!wetGround(y)) continue
    const [left, right] = banksAt(y)
    const fraction = 0.08 + (i * 0.618 % 1) * 0.84
    const x = left + (right - left) * fraction
    const length = 15 + i % 6 * 6
    const fade = Math.min(1, ...RIVER_BRIDGES.map(bridge => unit((Math.abs(y - bridge.y) - 95) / 55)))
    const opacity = (0.065 + 0.045 * (1 + Math.sin(time * 1.6 + i))) * fade
    pen.lineStyle(1.2, i % 5 ? 0x96bec8 : 0xe4c18d, opacity).lineBetween(x, y, x + length, y + 2)
    if (i % 3 === 0 && !reducedMotion) {
      const ring = (time * 0.66 + i * 0.31) % 1
      pen.lineStyle(1, 0xafcdd0, (1 - ring) * 0.26 * (1 - dry * 0.75) * fade)
        .strokeEllipse(x + 14, y + 10, 4 + ring * 26, 2 + ring * 11)
    }
  }

  if (river.crossed > 0 && !river.route) {
    const point = river.lantern
    if (wetGround(point.y)) {
      pen.lineStyle(1.5, 0xffbd65, 0.28).strokeEllipse(point.x, point.y + 10, 32, 15)
      lamp(pen, point.x, point.y, river.foundLantern ? 0.65 : 1, 1.3)
    }
  }

  if (river.crossed > 0) ALLEY_LIGHTS.forEach(({ x, y }, index) => {
    const active = !river.route && index === river.alleyProgress
    const passed = index < river.alleyProgress
    if (active) {
      const breath = reducedMotion ? 0.92 : 0.81 + 0.14 * Math.sin(time * 3)
      lamp(pen, x, y, breath, 1.7)
      pen.lineStyle(1.4, 0xffcd91, breath * 0.38).strokeEllipse(x, y + 4, 65, 35)
    } else if (passed) lamp(pen, x, y, 0.53, 1.1)
  })

  if (river.revealTime === undefined || !river.route) return
  const origin = KYOTO_EXITS[river.route]
  for (let i = 0; i < 29; i++) {
    const y = 145 + i * 76
    const [left, right] = banksAt(y)
    const side = i % 4 === 0 ? left : right
    const sign = side === right ? 1 : -1
    const glow = reducedMotion ? 1 : unit((river.revealTime - Math.abs(y - origin.y) / 1000) * 3.3 + 0.25)
    if (glow <= 0) continue
    lamp(pen, side + sign * (35 + i % 3 * 13), y, glow * 0.9, 1 + i % 3 * 0.18)
    if (!wetGround(y)) continue
    for (let j = 0; j < 4; j++) {
      const x = side - sign * (27 + j * 9) + Math.sin(time * 3 + i + j) * 7
      pen.lineStyle(2.1 - j * 0.36, 0xf6b460, glow * (0.46 - j * 0.085))
        .lineBetween(x - 6 - j * 2, y + j * 6, x + 6 + j * 2, y + j * 6)
    }
  }
  const towerGlow = reducedMotion ? 1 : dry
  for (const [dx, dy, width] of [[-5, -53, 48], [5, 4, 69], [-1, 103, 94]]) {
    const x = PAGODA.x + dx
    const y = PAGODA.y + dy
    pen.fillStyle(0xc9833e, towerGlow * 0.14).fillEllipse(x, y, width * 1.65, 39)
    pen.fillStyle(0xf0ac61, towerGlow * 0.26).fillEllipse(x, y, width, 15)
  }
}

export function drawRiverLights(pen: Phaser.GameObjects.Graphics, river: RiverFlight, time: number, reducedMotion: boolean) {
  if (river.route && river.revealTime === undefined) {
    const exit = KYOTO_EXITS[river.route]
    const toward = Math.atan2(PAGODA.y - exit.y, PAGODA.x - exit.x)
    pen.lineStyle(2.5, 0xffdc9e, 0.76)
    for (const offset of [-26, 0, 26]) {
      const x = exit.x + Math.cos(toward) * offset
      const y = exit.y + Math.sin(toward) * offset
      pen.lineBetween(x - 8, y - 9, x + 5, y).lineBetween(x + 5, y, x - 8, y + 9)
    }
  }
  RIVER_BRIDGES.forEach((bridge, index) => {
    if (index > river.crossed) return
    const active = bridge === river.bridge
    const breath = reducedMotion ? 0.83 : 0.74 + Math.sin(time * 2.1) * 0.22
    const glow = active ? 0xfbc582 : 0xe5cbb2
    const width = bridge.radius
    const opacity = active ? breath * (river.alleyProgress ? 0.58 : 1) : 0.32

    // Two reflections frame the flyable opening on the bridge deck.
    for (const side of [-1, 1]) {
      const x = bridge.x + width * side
      pen.fillStyle(glow, opacity * 0.075).fillEllipse(x, bridge.y - 18, 74, 118)
      pen.fillStyle(glow, opacity * 0.16).fillEllipse(x, bridge.y - 12, 43, 81)
      pen.fillStyle(0xffe8b7, opacity).fillCircle(x, bridge.y - 8, 6)
      if (active) {
        pen.lineStyle(2, 0xffdeb0, opacity).lineBetween(x, bridge.y - 32, x, bridge.y - 6)
        pen.lineBetween(x, bridge.y - 32, x - side * 20, bridge.y - 32)
      }
      for (let i = 0; i < 8; i++) {
        const spread = 10 + (i * 7 % 19)
        const drift = reducedMotion ? 0 : Math.sin(time * 3 + i * 1.6) * 5
        pen.fillStyle(glow, opacity * (1 - i / 9) * 0.45)
          .fillRect(x + drift - spread / 2, bridge.y - 24 - i * 8, spread, i % 3 === 0 ? 2.5 : 1.2)
      }
    }

    if (active) {
      pen.lineStyle(1.6, 0xf9d09a, opacity * 0.72)
      for (let x = bridge.x - width + 22; x < bridge.x + width - 22; x += 22) {
        pen.lineBetween(x, bridge.y - 32, x + 11, bridge.y - 32)
      }
      for (let i = -1; i <= 1; i++) {
        const cx = bridge.x + i * 32
        pen.lineBetween(cx - 4, bridge.y - 70, cx, bridge.y - 65)
        pen.lineBetween(cx, bridge.y - 65, cx + 4, bridge.y - 70)
      }
    }
  })
}
