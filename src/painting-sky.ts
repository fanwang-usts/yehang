export const PAINTING_FLIGHT_IDS = ['starry-night'] as const
export type PaintingFlightId = (typeof PAINTING_FLIGHT_IDS)[number]
export const isPaintingFlightId = (id: string): id is PaintingFlightId => PAINTING_FLIGHT_IDS.some(item => item === id)

export const STARRY_BOUNDS = { width: 3600, height: 3600 * 1412 / 1788 }
export const STARRY_PLACES = [
  { id: 'cypress', name: '柏树剪影', x: 882, y: 682, radius: 185, note: '黑色的柏树从村边探进夜空。' },
  { id: 'swirl', name: '夜空的涡旋', x: 1890, y: 1038, radius: 225, note: '蓝白的笔触像风一样从机翼下绕过去。' },
  { id: 'moon', name: '金色月晕', x: 3276, y: 489, radius: 190, note: '月牙外面，一圈圈暖色把夜空照亮。' },
] as const

export class PaintingTour {
  readonly seen = new Set<(typeof STARRY_PLACES)[number]['id']>()

  visit(at: { x: number; y: number }) {
    const place = STARRY_PLACES.find(p => !this.seen.has(p.id) && Math.hypot(at.x - p.x, at.y - p.y) <= p.radius)
    if (place) this.seen.add(place.id)
    return place
  }
}
