import type Phaser from 'phaser'
import { SHELTER, SURVEY_STRIPS, SURVEY_WIDTH, coastLine, coastalWind, type CoastSurvey } from './coast-survey.ts'
import type { Point } from './route.ts'

export function drawCoastSurvey(pen: Phaser.GameObjects.Graphics, survey: CoastSurvey, plane: Point, time: number, reduced: boolean) {
  if (!survey.ready) {
    for (const strip of SURVEY_STRIPS) {
      const nearby = Math.abs(strip.x - plane.x) < 640
      if (!nearby) continue
      const measured = survey.measured.has(strip.index)
      const color = measured ? 0xa0c5c5 : 0xf8d8b4
      const x = strip.x
      for (const side of [-1, 1]) {
        const y = strip.y + side * SURVEY_WIDTH
        pen.lineStyle(1.4, color, measured ? 0.29 : 0.64)
          .lineBetween(x - 10, y, x + 10, y)
        pen.lineBetween(x, y, x, y - side * 8)
      }
    }
  } else {
    pen.lineStyle(1.25, 0xf5d3ab, 0.64).strokeCircle(SHELTER.x, SHELTER.y, 23)
    pen.lineStyle(1, 0xf5d3ab, 0.30).strokeCircle(SHELTER.x, SHELTER.y, SHELTER.radius)
    pen.fillStyle(0xffd4a9, 0.74).fillCircle(SHELTER.x, SHELTER.y, 3.5)
  }

  if (!reduced) {
    for (let i = 0; i < 30; i++) {
      const x = 460 + (i * 167 + Math.floor(time * 0.28) * 19) % 2590
      const y = coastLine(x) + 48 + (i * 191 % 680)
      if (Math.abs(x - plane.x) > 1100 || Math.abs(y - plane.y) > 900) continue
      const wind = coastalWind({ x, y }, time)
      const fade = (time * 0.72 + i * 0.231) % 1
      const sx = x + wind.x * fade
      const sy = y + wind.y * fade
      pen.lineStyle(1.4, 0xc0cdd2, Math.sin(fade * Math.PI) * 0.34)
        .lineBetween(sx, sy, sx + wind.x * 0.39, sy + wind.y * 0.39)
    }
  }
}
