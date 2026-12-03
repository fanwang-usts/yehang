import { isPaintingFlightId, STARRY_PLACES, type PaintingFlightId, type PaintingTour } from './painting-sky.ts'
import { paintTerrain } from './art.ts'
import { type Aircraft } from './flight.ts'
import { HARBOUR_LANDMARKS } from './harbour.ts'
import { ICELAND_LANDMARKS, SHELTER, SURVEY_STRIPS, SURVEY_WIDTH } from './coast-survey.ts'
import { DUNE_LIFTS, LAGOON, PELICAN_LIGHT, WALVIS_EAST_LANDMARKS } from './dune-glide.ts'
import { ALLEY_ENTRY, ALLEY_LIGHTS, KYOTO_EXITS, PAGODA, RIVER_BRIDGES } from './river-flight.ts'
import { flightBounds, HOME, isWorldFlightId, TOUCHDOWN, type Journey, type WorldFlightId } from './route.ts'

export class Chart {
  private terrain = paintTerrain(true)
  private scenery: Journey['plan']['id'] = 'coast'
  readonly worldImages = new Map<WorldFlightId | PaintingFlightId, HTMLImageElement>()
  private readonly points: { x: number; y: number }[] = []
  private sample = -Infinity

  reset() {
    this.points.length = 0
    this.sample = -Infinity
  }

  draw(canvas: HTMLCanvasElement, plane: Aircraft, journey: Journey, large = false, painting?: PaintingTour) {
    if (this.scenery !== journey.plan.id) {
      this.scenery = journey.plan.id
      if (!isWorldFlightId(this.scenery) && !isPaintingFlightId(this.scenery)) this.terrain = paintTerrain(true, this.scenery)
    }
    const bounds = flightBounds(this.scenery)
    const width = canvas.width
    const height = Math.round(width * bounds.height / bounds.width)
    if (canvas.height !== height) canvas.height = height
    const ctx = canvas.getContext('2d')!
    const x = (worldX: number) => worldX / bounds.width * width
    const y = (worldY: number) => worldY / bounds.height * height
    if (plane.airtime - this.sample >= 0.42) {
      this.points.push({ x: plane.x, y: plane.y })
      if (this.points.length > 380) this.points.shift()
      this.sample = plane.airtime
    }

    const harbour = journey.escort
    const river = journey.river
    const survey = journey.survey
    const glide = journey.glide
    const mapImage = (isWorldFlightId(this.scenery) || isPaintingFlightId(this.scenery)) ? this.worldImages.get(this.scenery) : undefined
    ctx.drawImage(mapImage ?? this.terrain, 0, 0, width, height)
    if (harbour || river || survey || glide) {
      ctx.fillStyle = survey ? '#25262768' : glide ? '#56352d43' : '#12384a62'
      ctx.fillRect(0, 0, width, height)
    }
    ctx.strokeStyle = '#a9cbd31c'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let i = 1; i < 8; i++) {
      ctx.moveTo(width * i / 8, 0)
      ctx.lineTo(width * i / 8, height)
    }
    for (let i = 1; i < 6; i++) {
      ctx.moveTo(0, height * i / 6)
      ctx.lineTo(width, height * i / 6)
    }
    ctx.stroke()

    if (isPaintingFlightId(this.scenery)) {
      for (const place of STARRY_PLACES) {
        const visited = painting?.seen.has(place.id)
        ctx.beginPath()
        ctx.arc(x(place.x), y(place.y), large ? 6 : 3, 0, Math.PI * 2)
        ctx.fillStyle = visited ? '#c4eee2' : '#ffe5a5'
        ctx.strokeStyle = '#12234d'
        ctx.lineWidth = 2
        ctx.fill()
        ctx.stroke()
        if (large) {
          ctx.font = '13px system-ui, sans-serif'
          ctx.strokeText(place.name, x(place.x) + 10, y(place.y) + 4)
          ctx.fillText(place.name, x(place.x) + 10, y(place.y) + 4)
        }
      }
    }
    if (river && large) {
      const routes = [
        { branch: 'river', color: '#9bdce4', points: [...RIVER_BRIDGES, KYOTO_EXITS.river, PAGODA] },
        { branch: 'alley', color: '#ffd091', points: [RIVER_BRIDGES[0], ...ALLEY_LIGHTS, KYOTO_EXITS.alley, PAGODA] },
      ] as const
      for (const route of routes) {
        ctx.beginPath()
        ctx.setLineDash(route.branch === 'alley' ? [4, 4] : [])
        ctx.strokeStyle = route.color
        ctx.lineWidth = 2
        ctx.globalAlpha = river.route && river.route !== route.branch ? 0.4 : 0.9
        route.points.forEach((point, index) => index === 0 ? ctx.moveTo(x(point.x), y(point.y)) : ctx.lineTo(x(point.x), y(point.y)))
        ctx.stroke()
      }
      ctx.setLineDash([])
      ctx.globalAlpha = 1
    }

    ctx.beginPath()
    this.points.forEach((point, i) => i === 0 ? ctx.moveTo(x(point.x), y(point.y)) : ctx.lineTo(x(point.x), y(point.y)))
    ctx.strokeStyle = '#a8d5dd6b'
    ctx.lineWidth = large ? 2 : 1.4
    ctx.stroke()

    const target = journey.target(plane)
    if (target && !river) {
      ctx.setLineDash([3, 5])
      ctx.strokeStyle = '#eec4918a'
      ctx.beginPath()
      ctx.moveTo(x(plane.x), y(plane.y))
      ctx.lineTo(x(target.x), y(target.y))
      ctx.stroke()
      ctx.setLineDash([])
    }

    if (survey) {
      for (const strip of SURVEY_STRIPS) {
        const px = x(strip.x)
        ctx.strokeStyle = survey.measured.has(strip.index) ? '#a4d1cd84' : '#fee4bf9c'
        ctx.lineWidth = large ? 2 : 1
        ctx.beginPath()
        ctx.moveTo(px, y(strip.y - SURVEY_WIDTH))
        ctx.lineTo(px, y(strip.y + SURVEY_WIDTH))
        ctx.stroke()
      }
    }

    const marks = harbour ? [...HARBOUR_LANDMARKS, harbour.target] : river ? [...RIVER_BRIDGES, ALLEY_ENTRY, PAGODA]
      : survey ? [...ICELAND_LANDMARKS, SHELTER]
        : glide ? [PELICAN_LIGHT, ...DUNE_LIFTS, LAGOON, ...WALVIS_EAST_LANDMARKS]
      : [...journey.plan.checkpoints, target?.id === 'touchdown' ? TOUCHDOWN : HOME]
    for (const site of marks) {
      const riverIndex = RIVER_BRIDGES.findIndex(bridge => bridge.id === site.id)
      const duneIndex = DUNE_LIFTS.findIndex(lift => lift.id === site.id)
      const found = riverIndex >= 0 ? !!river && riverIndex < river.crossed
        : duneIndex >= 0 ? !!glide && duneIndex < glide.reached
        : site.id === 'home' || site.id === 'touchdown' || site.id === 'ferry' || site.id === 'shelter' || site.id === 'lagoon' ? journey.finished
          : journey.plan.checkpoints.some(checkpoint => checkpoint.id === site.id && journey.recorded.has(checkpoint.id))
      const isTarget = site.id === target?.id
      const px = x(site.x)
      const py = y(site.y)
      const size = site.id === HOME.id ? 4.4 : 4
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(Math.PI / 4)
      ctx.strokeStyle = found ? '#a3d8cf' : '#e6bb8d'
      ctx.fillStyle = found || isTarget ? ctx.strokeStyle : '#203343'
      ctx.lineWidth = 1.3
      ctx.fillRect(-size, -size, size * 2, size * 2)
      ctx.strokeRect(-size, -size, size * 2, size * 2)
      ctx.restore()
      ctx.font = large ? '500 15px system-ui' : '10px monospace'
      ctx.fillStyle = found ? '#b6d3ce' : '#f1d1ad'
      ctx.fillText(large ? site.name : site.code, px + 10, py + 3)
    }

    ctx.save()
    ctx.translate(x(plane.x), y(plane.y))
    ctx.rotate(plane.heading)
    ctx.fillStyle = '#f9f3df'
    ctx.beginPath()
    ctx.moveTo(8, 0)
    ctx.lineTo(-4, -4.8)
    ctx.lineTo(-2.8, 0)
    ctx.lineTo(-4, 4.8)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
}
