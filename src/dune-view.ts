import type Phaser from 'phaser'
import { DUNE_LIFTS, LAGOON, type DuneGlide } from './dune-glide.ts'

export function drawDuneGlide(pen: Phaser.GameObjects.Graphics, glide: DuneGlide, time: number, reduced: boolean) {
  if (glide.finished) return
  const lift = DUNE_LIFTS[glide.reached]
  if (!lift) {
    pen.lineStyle(1.5, 0xffeacc, 0.64).strokeCircle(LAGOON.x, LAGOON.y, LAGOON.radius)
    pen.fillStyle(0xffeacc, 0.9).fillCircle(LAGOON.x, LAGOON.y, 4)
    return
  }
  const cos = Math.cos(lift.angle)
  const sin = Math.sin(lift.angle)
  for (let strand = -1; strand <= 1; strand++) {
    for (let i = 0; i < 22; i++) {
      const progress = i / 22
      const along = (progress - 0.5) * lift.radius * 1.75
      const across = strand * 35 + Math.sin(progress * 6) * 15
      const x = lift.x + along * cos - across * sin
      const y = lift.y + along * sin + across * cos
      const alpha = reduced ? 0.66 : 0.48 + Math.sin(time * 2.8 - progress * 9) * 0.18
      const span = strand === 0 ? 13 : 8
      pen.lineStyle(strand === 0 ? 2 : 1, 0xffffdd, alpha)
        .lineBetween(x, y, x + cos * span, y + sin * span)
    }
  }
}
