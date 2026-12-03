import type { Point } from './route.ts'

export const SURVEY_WIDTH = 139
export const SURVEY_REQUIRED = 10
export const ICELAND_LANDMARKS = [
  { id: 'dyrholaey', name: '迪霍拉里灯塔', code: 'DH', x: 580, y: 660 },
  { id: 'reynisdrangar', name: '雷尼斯海蚀柱', code: 'RS', x: 2650, y: 920 },
  { id: 'reynisfjara', name: '黑沙滩', code: 'RB', x: 1750, y: 685 },
] as const

const COAST_PROFILE: readonly Point[] = [
  { x: 2920, y: 1170 }, { x: 2490, y: 1160 }, { x: 2140, y: 1060 },
  { x: 1740, y: 1080 }, { x: 1350, y: 1180 }, { x: 1010, y: 1330 }, { x: 890, y: 1370 },
]

export const SHELTER = {
  id: 'shelter', name: '岬角背风处', code: 'LEE', x: 1030, y: 961, radius: 145,
  note: '海风在岬角边转弱。',
} as const

export function coastLine(x: number) {
  const index = COAST_PROFILE.findIndex(point => x >= point.x)
  if (index === 0) return COAST_PROFILE[0].y
  if (index < 0) return COAST_PROFILE[COAST_PROFILE.length - 1].y
  const east = COAST_PROFILE[index - 1]
  const west = COAST_PROFILE[index]
  return west.y + (east.y - west.y) * ((x - west.x) / (east.x - west.x))
}

export const SURVEY_STRIPS = Array.from({ length: 12 }, (_, index) => {
  const x = 2760 - index * 159
  return { id: 'survey' as const, name: '岸线未测区', code: 'SUR', index, x, y: coastLine(x), radius: SURVEY_WIDTH, note: '' }
})
export type SurveySite = (typeof SURVEY_STRIPS)[number] | typeof SHELTER

export function coastalWind(at: Point, time: number) {
  const leeDistance = Math.hypot((at.x - SHELTER.x) / 440, (at.y - SHELTER.y) / 315)
  const lee = 1 - Math.min(1, leeDistance)
  const gust = 0.71 + 0.29 * Math.sin(time * 1.05 + at.x * 0.0026)
  return { x: (18 + gust * 14) * (1 - lee * 0.80), y: -(35 + gust * 38) * (1 - lee * 0.85) }
}

export class CoastSurvey {
  readonly measured = new Set<number>()
  private previous?: Point
  finished = false

  get ready() { return this.measured.size >= SURVEY_REQUIRED }

  target(at: Point): SurveySite | undefined {
    if (this.finished) return undefined
    if (this.ready) return SHELTER
    let nearest: (typeof SURVEY_STRIPS)[number] | undefined
    for (const strip of SURVEY_STRIPS) {
      if (this.measured.has(strip.index)) continue
      if (!nearest || Math.abs(strip.x - at.x) < Math.abs(nearest.x - at.x)) nearest = strip
    }
    return nearest
  }

  step(at: Point): SurveySite | undefined {
    if (this.finished) return
    const previous = this.previous
    this.previous = { x: at.x, y: at.y }
    if (!this.ready && previous && at.x !== previous.x) {
      for (const strip of SURVEY_STRIPS) {
        if (this.measured.has(strip.index)) continue
        const part = (strip.x - previous.x) / (at.x - previous.x)
        if (part <= 0 || part > 1) continue
        const crossingY = previous.y + (at.y - previous.y) * part
        if (Math.abs(crossingY - strip.y) <= SURVEY_WIDTH) this.measured.add(strip.index)
      }
    }
    if (this.ready && Math.hypot(at.x - SHELTER.x, at.y - SHELTER.y) <= SHELTER.radius) {
      this.finished = true
      return SHELTER
    }
  }
}
