import type Phaser from 'phaser'
import type { HarbourEscort } from './harbour.ts'

export type WakePoint = { x: number; y: number; heading: number; time: number }

export function drawFerry(
  hull: Phaser.GameObjects.Graphics,
  water: Phaser.GameObjects.Graphics,
  escort: HarbourEscort,
  trace: readonly WakePoint[],
  reducedMotion: boolean,
) {
  const { ferry, elapsed } = escort
  water.clear()
  if (!reducedMotion) {
    for (let i = 1; i < trace.length; i++) {
      const a = trace[i - 1]
      const b = trace[i]
      const age = elapsed - b.time
      const fade = Math.max(0, 1 - age / 3.35)
      const spread = 9 + age * 10
      const sx = -Math.sin(b.heading) * spread
      const sy = Math.cos(b.heading) * spread
      for (const side of [-1, 1]) {
        water.lineStyle(2 + age, 0xa6e7dd, 0.27 * fade)
          .lineBetween(a.x + sx * side, a.y + sy * side, b.x + sx * side, b.y + sy * side)
        if (i % 3 !== 0) water.lineStyle(1.5, 0xfff8d8, 0.62 * fade)
          .lineBetween(a.x + sx * side, a.y + sy * side, b.x + sx * side, b.y + sy * side)
      }
    }
  }

  hull.clear().setPosition(ferry.x, ferry.y).setRotation(ferry.heading)
  hull.fillStyle(0x07354d, 0.55).fillEllipse(-2, 6, 88, 36)
  hull.fillStyle(0x355847, 1).fillPoints([
    { x: 43, y: 0 }, { x: 27, y: -13 }, { x: -30, y: -13 }, { x: -43, y: -7 },
    { x: -43, y: 7 }, { x: -31, y: 13 }, { x: 27, y: 13 },
  ], true)
  hull.lineStyle(2, 0xf2d28b, 0.86).lineBetween(-36, -12, 28, -12).lineBetween(-36, 12, 28, 12)
  hull.fillStyle(0xf7de9c, 1).fillRoundedRect(-28, -9, 48, 18, 3)
  hull.fillStyle(0xc38e4e, 1).fillRoundedRect(-27, -8, 43, 3, 1)
  hull.fillStyle(0x45695f, 1).fillRect(9, -7, 5, 14)
  for (let x = -23; x < 8; x += 7) {
    hull.fillStyle(0x576d65, 0.85).fillRect(x, -6, 4, 3).fillRect(x, 3, 4, 3)
  }
  hull.fillStyle(0xfcebbd, 1).fillCircle(30, 0, 2.5)
  hull.fillStyle(0xfbc66f, 0.48).fillCircle(-38, 0, 3.8)
}
