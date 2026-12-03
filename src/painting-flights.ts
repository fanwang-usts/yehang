import map from './assets/starry-night.webp'
import plane from './assets/starry-plane.svg'
import { STARRY_NIGHT, type FlightPlan } from './route.ts'
import { type PaintingFlightId } from './painting-sky.ts'

export const PAINTING_FLIGHTS: Record<PaintingFlightId, {
  plan: FlightPlan
  image: string
  plane: string
  aircraft: string
  chart: string
  radio: string
  artwork: string
  artist: string
  source: string
  caption: string
}> = {
  'starry-night': {
    plan: STARRY_NIGHT, image: map, plane, aircraft: '星燕',
    chart: '星月夜航图', radio: '画中电台', artwork: '星月夜',
    artist: '文森特·梵高 · 1889', source: 'https://www.moma.org/collection/works/79802?locale=en',
    caption: '从柏树上空起飞，穿过蓝白的涡旋，再转向月晕。没有倒计时，也不必按顺序飞。',
  },
}
