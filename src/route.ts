import { SAINT_REMY_BOUNDS, SaintRemyTour, type SaintRemyPlace } from './saint-remy.ts'
import type { AirframeId } from './airframes.ts'
import { HarbourEscort } from './harbour.ts'
import { RiverFlight } from './river-flight.ts'
import { CoastSurvey, type SurveySite } from './coast-survey.ts'
import { DuneGlide, type DuneSite } from './dune-glide.ts'

export const WORLD = { width: 3200, height: 2400 }
// The expanded image retains the original 1448-pixel map at the same scale.
const WALVIS_WORLD = { width: WORLD.width * 2304 / 1448, height: WORLD.height }

export function flightBounds(id: FlightPlan['id']) {
  return id === 'walvis' ? WALVIS_WORLD : id === 'saint-remy' ? SAINT_REMY_BOUNDS : WORLD
}

export type Point = { x: number; y: number }

export const HOME = {
  id: 'home', name: '白堤机场', code: 'WT',
  x: 2240, y: 1810, radius: 166,
  note: '跑道边的灯还亮着。',
} as const

export const STATIONS = [
  { id: 'lighthouse', name: '雾角灯塔', code: 'LT', x: 990, y: 1320, radius: 160,
    note: '灯束掠过海面，替夜归的船留出方向。' },
  { id: 'harbor', name: '榆湾港', code: 'HB', x: 1960, y: 1120, radius: 175,
    note: '几条街还醒着。潮水把灯火拖得很长。' },
  { id: 'ridge', name: '北岭观测站', code: 'OR', x: 2380, y: 570, radius: 175,
    note: '圆顶上方的云散开了，露出一小片晴空。' },
] as const

export const RUNWAY = { x: HOME.x + 28, y: HOME.y - 30, heading: -Math.PI / 2 - 0.1 }
export const LANDING_SPEED = 100
const TOUCHDOWN_LINE = 94
const runwayPoint = (along: number) => ({
  x: RUNWAY.x - Math.cos(RUNWAY.heading) * along,
  y: RUNWAY.y - Math.sin(RUNWAY.heading) * along,
})
export const APPROACH = { id: 'approach', name: '南引导灯', code: 'APP', ...runwayPoint(375), radius: 95,
  note: '看见跑道后，沿引导灯朝北对正，按住减速。' } as const
export const TOUCHDOWN = { id: 'touchdown', name: '白堤跑道', code: 'RWY', ...RUNWAY, radius: 35, note: '' } as const

export const BUOYS = [
  { id: 'shelf', name: '外海浅滩', code: '01', x: 840, y: 850, radius: 115, note: '看标灯。下一盏在右侧的雨里。' },
  { id: 'squall', name: '雨心浮标', code: '02', x: 1265, y: 1485, radius: 120, note: '横风最强的地方过去了，沿灯驶出雨区。' },
  { id: 'breakwater', name: '南堤浮标', code: '03', x: 1620, y: 1840, radius: 120, note: '看见白堤的岸线了。' },
] as const
export const RIDGE_EXIT = { id: 'ridge-exit', name: '北岭下行点', code: 'N1', x: 2530, y: 940, radius: 150,
  note: '南边的灯亮了。先往机场南面绕，再向北进场。' } as const
export const SOUTH_BEND = { id: 'south-bend', name: '南湾外弯', code: 'S1', x: 2640, y: 2110, radius: 130,
  note: '右转，往南引导灯去。' } as const

export type Station = (typeof STATIONS)[number]
export type Checkpoint = Station | (typeof BUOYS)[number] | typeof RIDGE_EXIT | typeof SOUTH_BEND | typeof APPROACH
export type Site = Checkpoint | typeof HOME | typeof TOUCHDOWN | HarbourEscort['target'] | NonNullable<RiverFlight['target']> | SurveySite | DuneSite | SaintRemyPlace
export const SITES = [HOME, ...STATIONS, ...BUOYS, RIDGE_EXIT, SOUTH_BEND, APPROACH, TOUCHDOWN]
export const HOLD_SECONDS = 0.8

export const WORLD_FLIGHT_IDS = ['sydney', 'kyoto', 'vik', 'walvis', 'saint-remy'] as const
export type WorldFlightId = (typeof WORLD_FLIGHT_IDS)[number]
export const isWorldFlightId = (id: string): id is WorldFlightId => WORLD_FLIGHT_IDS.some(item => item === id)

export type FlightPlan = {
  id: 'coast' | 'rain' | 'dawn' | WorldFlightId
  name: string
  time: string
  airframe: AirframeId
  brief: string
  dispatch: string
  debrief: string
  start: Point & { heading: number }
  checkpoints: readonly Checkpoint[]
  ordered: boolean
  landing: boolean
}

export const FLIGHTS: readonly FlightPlan[] = [
  { id: 'coast', name: '沿岸巡查', time: '04:17', airframe: 'tern',
    brief: '从白堤起飞，按任意顺序记录三个沿岸信标。',
    dispatch: '在三个信标上空各停留片刻，随后飞回白堤。',
    debrief: '三处信标都已记录。外海的风在变，下一班需要去看看浮标。',
    start: { x: HOME.x + 20, y: HOME.y - 42, heading: -1.67 },
    checkpoints: STATIONS, ordered: false, landing: false },
  { id: 'rain', name: '雨线以西', time: '04:32', airframe: 'petrel',
    brief: '在能见度变差的外海，按顺序确认三盏浮标。',
    dispatch: '沿三盏浮标穿过雨线。雨里有横风，留心飞机的实际航迹。',
    debrief: '三盏浮标都亮着。雨往海上去了，北岭来报，东边开始泛白。',
    start: { x: 730, y: 440, heading: 1.31 },
    checkpoints: BUOYS, ordered: true, landing: false },
  { id: 'dawn', name: '拂晓进场', time: '04:48', airframe: 'skylark',
    brief: '从北岭接近机场，绕到跑道南侧，减速并沿引导灯向北落地。',
    dispatch: '从北岭下行。经过南引导灯后，对准跑道朝北飞，保持在 80 节以内。',
    debrief: '飞机停下了。堤岸已能看见第一线日光，跑道上的灯还亮着。',
    start: { x: 2390, y: 520, heading: 1.22 },
    checkpoints: [RIDGE_EXIT, SOUTH_BEND, APPROACH], ordered: true, landing: true },
]

export const SYDNEY: FlightPlan = {
  id: 'sydney', name: '最后一班渡轮', time: '18:35', airframe: 'gull',
  brief: '在悉尼港伴飞回港的渡轮。',
  dispatch: '找到渡轮，沿它的航向飞。把速度保持在约 70 节，累计伴飞 9 秒。',
  debrief: '渡轮靠上了环形码头，岸边有人抬头挥手。夕阳从歌剧院的白帆上滑过去。',
  start: { x: 3010, y: 840, heading: 2.94 },
  checkpoints: [], ordered: false, landing: false,
}

export const KYOTO: FlightPlan = {
  id: 'kyoto', name: '雨停见东山', time: '20:13', airframe: 'swift',
  brief: '从鸭川上游起飞，沿桥灯或东岸檐灯飞往八坂塔。',
  dispatch: '先飞过上游木桥。接下来沿河或转进东岸，都能到八坂塔。',
  debrief: '鸭川在身后亮了起来。雨散开时，能看见整片屋顶。',
  start: { x: 1740, y: 170, heading: 1.12 },
  checkpoints: [], ordered: false, landing: false,
}

export const VIK: FlightPlan = {
  id: 'vik', name: '黑岸来风', time: '19:05', airframe: 'fulmar',
  brief: '沿维克黑沙岸向西测风，再到岬角背风处。',
  dispatch: '在两排短线之间向西飞。阵风把飞机推向岸，机头稍微朝外海。',
  debrief: '飞机绕到岬角背风处，海面稳了一点。迪霍拉里的灯还亮着。',
  start: { x: 2940, y: 1172, heading: 2.82 },
  checkpoints: [], ordered: false, landing: false,
}

export const WALVIS: FlightPlan = {
  id: 'walvis', name: '雾尽沙海', time: '06:28', airframe: 'sandpiper',
  brief: '从鹈鹕角沿两道沙脊借风，滑翔抵达泻湖。',
  dispatch: '松开油门滑翔。沿发亮的沙脊借风抬升，余高不足时可以加油爬升。',
  debrief: '引擎安静下来。沙雾留在身后，泻湖的水亮成一小片青色。',
  start: { x: 405, y: 345, heading: 0.4 },
  checkpoints: [], ordered: false, landing: false,
}

export const SAINT_REMY: FlightPlan = {
  id: 'saint-remy', name: '圣雷米 · 星月夜', time: '03:40', airframe: 'skylark',
  brief: '在1889年的普罗旺斯乘气球夜游，从橄榄林漂向圣雷米旧城。',
  dispatch: '去橄榄林、圣保罗修道院和旧城上空看看。按 W/S 调高度，A/D 轻修航向。',
  debrief: '绕过三处地标，修道院与旧城的灯还没有熄。',
  start: { x: 620, y: 1620, heading: -0.874 },
  checkpoints: [], ordered: false, landing: false,
}

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const wrapAngle = (radians: number) => Math.atan2(Math.sin(radians), Math.cos(radians))
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function runwayPosition(at: Point) {
  const dx = at.x - RUNWAY.x
  const dy = at.y - RUNWAY.y
  return {
    along: -dx * Math.cos(RUNWAY.heading) - dy * Math.sin(RUNWAY.heading),
    across: -dx * Math.sin(RUNWAY.heading) + dy * Math.cos(RUNWAY.heading),
  }
}

export class Journey {
  readonly recorded = new Set<Checkpoint['id']>()
  elapsed = 0
  dwell = 0
  within: Site | undefined
  finished = false
  missedLanding = false
  private previousAlong?: number
  readonly plan: FlightPlan
  readonly exploring: boolean
  readonly escort?: HarbourEscort
  readonly river?: RiverFlight
  readonly survey?: CoastSurvey
  readonly glide?: DuneGlide
  readonly saintRemy?: SaintRemyTour

  constructor(plan: FlightPlan = FLIGHTS[0], exploring = false) {
    this.plan = plan
    this.exploring = exploring
    if (plan.id === 'sydney') this.escort = new HarbourEscort()
    if (plan.id === 'kyoto') this.river = new RiverFlight()
    if (plan.id === 'vik') this.survey = new CoastSurvey()
    if (plan.id === 'walvis') this.glide = new DuneGlide()
    if (plan.id === 'saint-remy') this.saintRemy = new SaintRemyTour()
  }

  get returning() { return !isWorldFlightId(this.plan.id) && this.recorded.size === this.plan.checkpoints.length }
  get landing() { return this.plan.landing && this.returning && !this.finished }

  target(at: Point): Site | undefined {
    if (this.finished || this.exploring) return undefined
    if (this.escort) return this.escort.target
    if (this.river) return this.river.target
    if (this.survey) return this.survey.target(at)
    if (this.glide) return this.glide.target
    if (this.saintRemy) return this.saintRemy.next(at)
    if (this.landing) {
      const { along, across } = runwayPosition(at)
      return !this.missedLanding && along > TOUCHDOWN_LINE && Math.abs(across) < 195 && along < 650 ? TOUCHDOWN : APPROACH
    }
    if (this.plan.ordered) return this.plan.checkpoints.find(site => !this.recorded.has(site.id)) ?? HOME
    let nearest: Site = HOME
    let closest = Infinity
    for (const site of this.plan.checkpoints) {
      if (this.recorded.has(site.id)) continue
      const range = distance(site, at)
      if (range < closest) {
        nearest = site
        closest = range
      }
    }
    return nearest
  }

  step(at: Point & { heading?: number; speed?: number }, dt: number, powered = false): Site | undefined {
    if (this.finished || this.exploring) return
    this.elapsed += dt
    if (this.escort && at.speed !== undefined && at.heading !== undefined) {
      this.escort.step({ ...at, speed: at.speed, heading: at.heading }, dt)
      if (this.escort.phase === 'arrived') {
        this.finished = true
        return this.escort.target
      }
      return
    }
    if (this.river) {
      const crossing = this.river.step(at, dt)
      this.finished = this.river.finished
      return crossing
    }
    if (this.survey) {
      const shelter = this.survey.step(at)
      this.finished = this.survey.finished
      return shelter
    }
    if (this.glide) {
      const site = this.glide.step(at, dt, powered)
      this.finished = this.glide.finished
      return site
    }
    if (this.saintRemy) {
      const place = this.saintRemy.visit(at)
      this.finished = this.saintRemy.finished
      return place
    }
    if (this.landing) {
      const { along, across } = runwayPosition(at)
      const crossed = this.previousAlong !== undefined && this.previousAlong >= TOUCHDOWN_LINE && along < TOUCHDOWN_LINE
      this.previousAlong = along
      if (along > 300) this.missedLanding = false
      if (crossed && Math.abs(across) < 195) {
        if (Math.abs(across) <= 26 && at.speed !== undefined && at.speed <= LANDING_SPEED
          && Math.abs(wrapAngle((at.heading ?? 0) - RUNWAY.heading)) <= 0.25) {
          this.finished = true
          return HOME
        }
        this.missedLanding = true
      }
      return
    }
    const pending = this.plan.checkpoints.filter(site => !this.recorded.has(site.id))
    const inside = this.returning
      ? distance(at, HOME) <= HOME.radius ? HOME : undefined
      : (this.plan.ordered ? pending.slice(0, 1) : pending).find(site => distance(at, site) <= site.radius)

    if (inside?.id !== this.within?.id) this.dwell = 0
    this.within = inside
    if (!inside) return
    this.dwell += dt
    if (this.dwell < HOLD_SECONDS) return
    this.dwell = 0
    this.within = undefined
    if (inside.id === 'home') {
      this.finished = true
    } else {
      this.recorded.add(inside.id)
    }
    return inside
  }
}
