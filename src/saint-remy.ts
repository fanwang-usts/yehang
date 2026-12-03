export const SAINT_REMY_BOUNDS = { width: 3600, height: 2700 }
export const SAINT_REMY_PLACES = [
  { id: 'olive-grove', name: '橄榄林', x: 846, y: 1350, radius: 225, note: '树冠在月光里泛出银绿，田埂像一笔未干的颜料。' },
  { id: 'saint-paul', name: '圣保罗修道院', x: 1854, y: 1415, radius: 225, note: '梵高在这里住过；他从圣雷米的窗边望向夜色。' },
  { id: 'old-town', name: '圣雷米旧城', x: 2678, y: 502, radius: 225, note: '赭瓦、石屋和街灯，把普罗旺斯的夜色收进了巷子。' },
] as const

export type SaintRemyPlace = (typeof SAINT_REMY_PLACES)[number]

export class SaintRemyTour {
  readonly seen = new Set<SaintRemyPlace['id']>()

  get finished() { return this.seen.size === SAINT_REMY_PLACES.length }

  next(at: { x: number; y: number }) {
    return SAINT_REMY_PLACES.filter(place => !this.seen.has(place.id))
      .reduce<SaintRemyPlace | undefined>((nearest, place) =>
        !nearest || Math.hypot(at.x - place.x, at.y - place.y) < Math.hypot(at.x - nearest.x, at.y - nearest.y) ? place : nearest, undefined)
  }

  visit(at: { x: number; y: number }) {
    const place = SAINT_REMY_PLACES.find(p => !this.seen.has(p.id) && Math.hypot(at.x - p.x, at.y - p.y) <= p.radius)
    if (place) this.seen.add(place.id)
    return place
  }
}
