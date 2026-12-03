import type { Point } from './route.ts'

export const RIVER_BRIDGES = [
  { id: 'upper-bridge', name: '上游木桥', code: '01', x: 1910, y: 448, radius: 184, bank: '靠东岸',
    note: '沿河去三条大桥，或转向东岸跟着檐灯飞。' },
  { id: 'stone-bridge', name: '三条大桥', code: '02', x: 1135, y: 1115, radius: 190, bank: '靠西岸',
    note: '石桥已越过。下一座朱栏桥的灯在河心偏东。' },
  { id: 'red-bridge', name: '朱栏桥', code: '03', x: 1740, y: 1870, radius: 193, bank: '河心偏东',
    note: '桥下水面打开了。向东转，去看东山。' },
] as const
export const PAGODA = { id: 'pagoda', name: '八坂塔', code: 'YT', x: 2895, y: 1590, radius: 115,
  note: '绕到塔前，鸭川和城灯都在身后。' } as const
export type RiverBridge = (typeof RIVER_BRIDGES)[number]

export const ALLEY_LIGHTS = [
  { x: 2240, y: 822 }, { x: 2216, y: 1135 }, { x: 2175, y: 1438 },
] as const

export const KYOTO_EXITS = {
  river: { id: 'river-exit', name: '河湾出口', code: '河', x: 2205, y: 1850, radius: 150, note: '沿亮起的河岸飞向东山。' },
  alley: { id: 'alley-exit', name: '灯巷出口', code: '巷', x: 2390, y: 1565, radius: 125, note: '飞出屋顶之间，东山就在前方。' },
} as const

export const ALLEY_ENTRY = { id: 'alley-entry', name: '东岸灯巷', code: '巷', ...ALLEY_LIGHTS[0], radius: 118,
  note: '沿东岸亮起的檐灯飞。' } as const

export const KYOTO_REVEAL_SECONDS = 2.1
const range = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export class RiverFlight {
  crossed = 0
  missed = false
  alleyProgress = 0
  route?: keyof typeof KYOTO_EXITS
  revealTime?: number
  foundLantern = false
  heardBell = false
  finished = false
  private clock = 0
  private lanternFollow = 0
  private last?: Point

  get bridge(): RiverBridge | undefined { return this.route ? undefined : RIVER_BRIDGES[this.crossed] }
  get target() {
    if (this.route) return this.revealTime === undefined ? KYOTO_EXITS[this.route] : PAGODA
    const lamp = ALLEY_LIGHTS[this.alleyProgress]
    return this.alleyProgress && lamp ? { ...ALLEY_ENTRY, ...lamp } : this.bridge
  }

  get lantern() {
    const phase = this.clock % 20 / 20 * Math.PI * 2
    return { x: 1405 + Math.cos(phase) * 125, y: 655 + Math.sin(phase) * 95 }
  }

  step(at: Point & { heading?: number }, dt = 0): RiverBridge | undefined {
    if (this.finished) return
    this.clock += dt
    const last = this.last
    this.last = { x: at.x, y: at.y }

    if (this.route) {
      if (this.revealTime !== undefined) {
        this.revealTime += dt
        const towerRange = range(at, PAGODA)
        if (towerRange < 380 && at.y < PAGODA.y - 75) this.heardBell = true
        this.finished = towerRange < PAGODA.radius && this.revealTime >= KYOTO_REVEAL_SECONDS
        return
      }
      const exit = KYOTO_EXITS[this.route]
      const heading = at.heading ?? (last ? Math.atan2(at.y - last.y, at.x - last.x) : Math.PI)
      const towardTower = Math.atan2(PAGODA.y - at.y, PAGODA.x - at.x)
      if (range(at, exit) < exit.radius && Math.cos(heading - towardTower) > 0.48) this.revealTime = 0
      return
    }

    if (this.crossed > 0) {
      if (!this.foundLantern) {
        this.lanternFollow = range(at, this.lantern) < 125 ? this.lanternFollow + dt : 0
        this.foundLantern = this.lanternFollow >= 1.2
      }
      const lamp = ALLEY_LIGHTS[this.alleyProgress]
      if (lamp && range(at, lamp) < ALLEY_ENTRY.radius) {
        this.alleyProgress++
        this.missed = false
        if (this.alleyProgress === ALLEY_LIGHTS.length) this.route = 'alley'
        return
      }
    }

    const bridge = this.bridge
    if (!bridge) return
    if (at.y < bridge.y - 50) this.missed = false
    if (!last || last.y >= bridge.y || at.y < bridge.y) return
    const progress = (bridge.y - last.y) / (at.y - last.y)
    const bridgeX = last.x + (at.x - last.x) * progress
    if (Math.abs(bridgeX - bridge.x) > bridge.radius) {
      this.missed = this.alleyProgress === 0
      return
    }
    this.crossed++
    this.missed = false
    if (this.crossed === RIVER_BRIDGES.length) this.route = 'river'
    return bridge
  }
}
