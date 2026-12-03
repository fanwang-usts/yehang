import Phaser from 'phaser'
import { AIRFRAMES, drawAirframe, type AirframeId } from './airframes.ts'
import { paintBeam, paintCloud, paintTerrain, seededRandom } from './art.ts'
import { flightAircraftScale, flightCameraBounds, flightCameraZoom } from './flight-camera.ts'
import { paintTerrainBackdrop } from './terrain-backdrop.ts'
import { isPaintingFlightId, PaintingTour, STARRY_PLACES, type PaintingFlightId } from './painting-sky.ts'
import { Aircraft, follow, type Controls } from './flight.ts'
import { drawFerry, type WakePoint } from './harbour-view.ts'
import { HARBOUR_LANDMARKS } from './harbour.ts'
import { KYOTO_REVEAL_SECONDS, PAGODA } from './river-flight.ts'
import { drawKyotoGround, drawRiverLights } from './river-view.ts'
import { ICELAND_LANDMARKS, coastalWind } from './coast-survey.ts'
import { drawCoastSurvey } from './coast-view.ts'
import { LAGOON, PELICAN_LIGHT, WALVIS_EAST_LANDMARKS } from './dune-glide.ts'
import { drawDuneGlide } from './dune-view.ts'
import { drawHarbourShimmer, drawSeaWaves } from './water-view.ts'
import { APPROACH, clamp, distance, flightBounds, FLIGHTS, HOME, isWorldFlightId, Journey, RUNWAY, SITES, STATIONS, TOUCHDOWN, WORLD, type FlightPlan, type Point, type Site, type WorldFlightId } from './route.ts'

export type Mode = 'menu' | 'flight' | 'pause' | 'rollout' | 'arrival' | 'free'
type Hooks = {
  ready: () => void
  update: (scene: FlightScene) => void
  record: (site: Site) => void
  arrival: (seconds: number) => void
  paintingVisit: (name: string, note: string, completed: boolean) => void
}

export class FlightScene extends Phaser.Scene {
  plane = new Aircraft()
  journey = new Journey()
  mode: Mode = 'menu'
  readonly touch: Controls = { turn: 0, throttle: 0 }
  readonly keys = new Set<string>()
  reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  private aircraft!: Phaser.GameObjects.Graphics
  private paintingAircraft!: Phaser.GameObjects.Image
  paintingTour?: PaintingTour
  private shadow!: Phaser.GameObjects.Graphics
  private markers!: Phaser.GameObjects.Graphics
  private kyotoGround!: Phaser.GameObjects.Graphics
  private water!: Phaser.GameObjects.Graphics
  private rain!: Phaser.GameObjects.Graphics
  private streaks!: Phaser.GameObjects.Graphics
  private beam!: Phaser.GameObjects.Image
  private beamLamp!: Phaser.GameObjects.Arc
  private ferry!: Phaser.GameObjects.Graphics
  private wake!: Phaser.GameObjects.Graphics
  private wakeTrace: WakePoint[] = []
  private harbourLabels: Phaser.GameObjects.Text[] = []
  private icelandLabels: Phaser.GameObjects.Text[] = []
  private duneLabels: Phaser.GameObjects.Text[] = []
  private pagodaLabel!: Phaser.GameObjects.Text
  private terrain!: Phaser.GameObjects.Image
  private backdrop!: Phaser.GameObjects.Image
  private backdropMap?: FlightPlan['id']
  private previousCameraBounds?: { x: number; y: number; width: number; height: number }
  private scenery: FlightPlan['id'] = 'coast'
  private clouds: { sprite: Phaser.GameObjects.Image; x: number; y: number; wind: number }[] = []
  private labels: { site: (typeof SITES)[number]; text: Phaser.GameObjects.Text }[] = []
  private trail: { x: number; y: number; t: number }[] = []
  private trailClock = 0
  private weatherClock = 0
  private rolloutTime = 0
  weather = 0
  airCurrent?: Point
  private rainSeeds: { x: number; y: number; speed: number }[] = []
  private cameraX = 1660
  private cameraY = 1135
  private kyotoZoom = 1

  constructor(private readonly hooks: Hooks) { super('flight') }

  create() {
    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height)
    this.textures.addCanvas('terrain-coast', paintTerrain())
    this.textures.addCanvas('light-beam', paintBeam())
    this.backdrop = this.add.image(0, 0, '__WHITE').setOrigin(0).setDepth(-1).setVisible(false)
    this.terrain = this.add.image(0, 0, 'terrain-coast').setOrigin(0)
    this.water = this.add.graphics().setDepth(0.5).setScale(WORLD.width / 900).setVisible(false)
    const tower = STATIONS[0]
    this.beam = this.add.image(tower.x, tower.y, 'light-beam').setOrigin(0, 0.5).setDepth(1)
    this.beamLamp = this.add.circle(tower.x, tower.y, 4, 0xffe9c0).setDepth(1)
    this.wake = this.add.graphics().setDepth(1)
    this.ferry = this.add.graphics().setDepth(2)
    for (const place of HARBOUR_LANDMARKS) {
      this.harbourLabels.push(this.add.text(place.x, place.y, place.name, {
        color: '#fff3ce', fontFamily: 'system-ui, sans-serif', fontSize: 15, letterSpacing: 1,
        stroke: '#173a46', strokeThickness: 4, shadow: { offsetY: 2, blur: 4, fill: true, color: '#173340' },
      }).setOrigin(0.5, 1).setDepth(10))
    }
    for (const place of ICELAND_LANDMARKS) {
      this.icelandLabels.push(this.add.text(place.x, place.y, place.name, {
        color: '#f1dfce', fontFamily: 'system-ui, sans-serif', fontSize: 15, letterSpacing: 1,
        stroke: '#2e3032', strokeThickness: 4,
      }).setOrigin(0.5, 1).setDepth(10))
    }
    for (const place of [PELICAN_LIGHT, LAGOON, ...WALVIS_EAST_LANDMARKS]) {
      this.duneLabels.push(this.add.text(place.x, place.y, place.name, {
        color: '#fff1c9', fontFamily: 'system-ui, sans-serif', fontSize: 15, letterSpacing: 1,
        stroke: '#473731', strokeThickness: 4,
      }).setOrigin(0.5, 1).setDepth(10))
    }
    this.pagodaLabel = this.add.text(PAGODA.x, PAGODA.y, PAGODA.name, {
      color: '#f8deb1', fontFamily: 'system-ui, sans-serif', fontSize: 16, letterSpacing: 2,
      stroke: '#17212a', strokeThickness: 4,
    }).setOrigin(0.5, 1).setDepth(10)
    this.streaks = this.add.graphics().setDepth(6)
    this.shadow = this.add.graphics().setDepth(2)
    this.aircraft = this.add.graphics().setDepth(7)
    this.paintingAircraft = this.add.image(0, 0, '__WHITE').setDepth(7).setVisible(false)
    this.markers = this.add.graphics().setDepth(9)
    this.kyotoGround = this.add.graphics().setDepth(1)
    this.rain = this.add.graphics().setScrollFactor(0).setDepth(8)

    const random = seededRandom(2518)
    const droplets = seededRandom(521)
    this.rainSeeds = Array.from({ length: 110 }, () => ({ x: droplets(), y: droplets(), speed: 0.48 + droplets() * 0.7 }))
    for (let i = 0; i < 5; i++) this.textures.addCanvas('cloud-' + i, paintCloud(i + 927))
    const swaths = [
      [1360, 566, 8, 2.05, 570, 320], [1280, 1690, 11, 2.1, 890, 490],
      [2260, 390, 9, 1.48, 795, 380], [2670, 1155, 7, 1.45, 710, 460],
      [1705, 1025, 5, 1.06, 545, 270], [2510, 1990, 8, 1.6, 960, 360],
    ]
    for (const [cx, cy, count, size, across, down] of swaths) {
      for (let i = 0; i < count; i++) {
        const x = cx + (random() - 0.5) * across
        const y = cy + (random() - 0.5) * down
        const sprite = this.add.image(x, y, 'cloud-' + i % 5).setScale(size * (0.66 + random() * 0.65))
          .setAlpha(0.48 + random() * 0.47).setDepth(i % 6 === 0 ? 8 : 4)
          .setRotation((random() - 0.5) * 0.7)
        this.clouds.push({ sprite, x, y, wind: 3 + random() * 8 })
      }
    }
    for (const site of SITES) {
      this.labels.push({ site, text: this.add.text(site.x, site.y - 19, site.name, {
        color: '#f1dbc3', fontFamily: 'system-ui, sans-serif', fontSize: 14,
        letterSpacing: 2, stroke: '#102031', strokeThickness: 4,
      }).setOrigin(0.5, 1).setDepth(10) })
    }
    this.hooks.ready()
  }

  startFlight(plan: FlightPlan = FLIGHTS[0], airframe: AirframeId = plan.airframe, exploring = false) {
    this.plane = new Aircraft(plan.start, airframe, flightBounds(plan.id))
    this.journey = new Journey(plan, exploring)
    this.cameraX = this.plane.x
    this.cameraY = this.plane.y - 75
    this.kyotoZoom = 1
    this.trail = []
    this.trailClock = 0
    this.weather = 0
    this.airCurrent = undefined
    this.rolloutTime = 0
    this.wakeTrace = []
    this.paintingTour = isPaintingFlightId(plan.id) ? new PaintingTour() : undefined
    this.mode = exploring ? 'free' : 'flight'
    this.showScenery(plan.id)
  }

  showScenery(next: FlightPlan['id']) {
    if (next === this.scenery) return
    const texture = 'terrain-' + next
    if (!isWorldFlightId(next) && !isPaintingFlightId(next) && !this.textures.exists(texture)) this.textures.addCanvas(texture, paintTerrain(false, next))
    const bounds = flightBounds(next)
    this.terrain.setTexture(texture).setDisplaySize(bounds.width, bounds.height)
    if (this.scenery !== 'coast') this.textures.remove('terrain-' + this.scenery)
    this.scenery = next
    if (!isPaintingFlightId(next)) this.paintingTour = undefined
  }

  preparePaintingScenery(id: PaintingFlightId, map: HTMLImageElement, aircraft: HTMLImageElement) {
    const texture = 'terrain-' + id
    const frame = 'aircraft-' + id
    if (!this.textures.exists(texture)) this.textures.addImage(texture, map)
    if (!this.textures.exists(frame)) this.textures.addImage(frame, aircraft)
    this.paintingAircraft.setTexture(frame)
  }

  prepareWorldScenery(id: WorldFlightId, image: HTMLImageElement) {
    const texture = 'terrain-' + id
    if (!this.textures.exists(texture)) this.textures.addImage(texture, image)
  }

  update(_time: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000)
    const flying = this.mode === 'flight' || this.mode === 'free'
    const plane = this.plane
    const escort = this.journey.escort
    const river = this.journey.river
    const inSydney = this.scenery === 'sydney'
    const inKyoto = this.scenery === 'kyoto'
    const inVik = this.scenery === 'vik'
    const inWalvis = this.scenery === 'walvis'
    const inWorld = isWorldFlightId(this.scenery)
    const inPainting = isPaintingFlightId(this.scenery)
    if (flying || this.mode === 'menu') this.weatherClock += dt
    if (flying) {
      const turn = Number(this.keys.has('ArrowRight') || this.keys.has('KeyD'))
        - Number(this.keys.has('ArrowLeft') || this.keys.has('KeyA'))
      const keyThrottle = Number(this.keys.has('ArrowUp') || this.keys.has('KeyW'))
        - Number(this.keys.has('ArrowDown') || this.keys.has('KeyS'))
      const throttle = clamp(keyThrottle + this.touch.throttle, -1, 1)
      const gliderPower = this.journey.glide?.powerFor(throttle) ?? false
      const rainFlight = this.journey.plan.id === 'rain'
      const rainAt = rainFlight ? { x: 1135, y: 1455 } : { x: 1230, y: 1640 }
      this.airCurrent = inVik ? coastalWind(plane, plane.airtime) : undefined
      const clearing = clamp((river?.revealTime ?? 0) / KYOTO_REVEAL_SECONDS, 0, 1)
      this.weather = inSydney || inPainting ? 0 : inKyoto ? 0.55 - clearing * 0.47 : inWalvis ? 0.25 : this.airCurrent ? Math.hypot(this.airCurrent.x, this.airCurrent.y) / 90
        : follow(this.weather, clamp(((rainFlight ? 950 : 690) - distance(plane, rainAt)) / 510, 0, 1), 2.1, dt)
      plane.step(dt, {
        turn: clamp(turn + this.touch.turn, -1, 1),
        throttle: gliderPower ? 1 : throttle,
      }, inSydney ? 0.12 + Math.max(0, Math.sin(plane.airtime * 0.35)) * 0.19 : rainFlight ? this.weather : 0, this.airCurrent)
      const seen = this.paintingTour?.visit(plane)
      if (seen) this.hooks.paintingVisit(seen.name, seen.note, this.paintingTour?.seen.size === STARRY_PLACES.length)
      if (this.mode === 'flight') {
        const site = this.journey.step(plane, dt, gliderPower)
        if (this.journey.finished) {
          if (this.journey.plan.landing) {
            this.mode = 'rollout'
            this.trail = []
          } else {
            this.mode = 'arrival'
            this.hooks.arrival(this.journey.elapsed)
          }
        } else if (site) {
          this.hooks.record(site)
        }
      }
      if (escort && escort.speed > 0 && escort.elapsed - (this.wakeTrace.at(-1)?.time ?? -1) > 0.075) {
        this.wakeTrace.push({ ...escort.ferry, time: escort.elapsed })
        if (this.wakeTrace.length > 45) this.wakeTrace.shift()
      }
      const kyotoMotion = inKyoto && river && !this.reducedMotion
      const near = kyotoMotion && river.crossed > 0 && river.revealTime === undefined && plane.y > 515
      const reveal = kyotoMotion && river.revealTime !== undefined
      const wide = reveal ? Math.min(1, (river.revealTime ?? 0) / KYOTO_REVEAL_SECONDS) : 0
      const easing = wide * wide * (3 - 2 * wide)
      this.kyotoZoom = follow(this.kyotoZoom, near ? 1.21 : reveal ? 1.21 - 0.36 * easing : 1, reveal ? 5 : 2.5, dt)
      const lead = near ? 1.05 : 0.34
      const peekX = reveal ? clamp((2150 - plane.x) * 0.53, -310, 65) * easing : 0
      const peekY = reveal ? clamp((PAGODA.y - plane.y) * 0.35, -105, 85) * easing : 0
      this.cameraX = follow(this.cameraX, plane.x + plane.vx * lead + peekX, 3.1, dt)
      this.cameraY = follow(this.cameraY, plane.y + plane.vy * lead + peekY, 3.1, dt)
      this.trailClock += dt
      if (this.trailClock >= 0.032) {
        this.trail.push({ x: plane.x - Math.cos(plane.heading) * 20, y: plane.y - Math.sin(plane.heading) * 20, t: plane.airtime })
        if (this.trail.length > 56) this.trail.shift()
        this.trailClock = 0
      }
    }
    if (inKyoto && this.mode === 'arrival' && !this.reducedMotion) {
      this.cameraX = follow(this.cameraX, (plane.x + PAGODA.x) / 2, 1.2, dt)
      this.cameraY = follow(this.cameraY, (plane.y + PAGODA.y) / 2, 1.2, dt)
    }
    if (this.mode === 'rollout') {
      this.rolloutTime += dt
      plane.rollOnRunway(dt)
      this.cameraX = follow(this.cameraX, plane.x, 2.4, dt)
      this.cameraY = follow(this.cameraY, plane.y - 28, 2.4, dt)
      if (this.rolloutTime > 2.25) {
        plane.speed = 0
        this.mode = 'arrival'
        this.hooks.arrival(this.journey.elapsed)
      }
    }
    const camera = this.cameras.main
    const inMenu = this.mode === 'menu'
    const bounds = flightBounds(this.scenery)
    const zoom = inMenu ? Math.max(camera.width / 2110, camera.height / 1540)
      : flightCameraZoom(camera, bounds, inKyoto ? 'kyoto' : inWorld || inPainting ? 'world' : 'coast', inPainting ? 0.89 : inKyoto && !this.reducedMotion ? this.kyotoZoom : 1)
    this.updateCameraBounds(inMenu, bounds, zoom)
    camera.setZoom(zoom)
    camera.centerOn(inMenu ? (camera.width < 680 ? 1710 : 1500) : this.cameraX, inMenu ? 1055 : this.cameraY)
    const time = this.reducedMotion ? 0 : this.weatherClock
    const animateWater = !this.reducedMotion && (inSydney || inVik || inWalvis)
    this.water.setVisible(animateWater)
    if (animateWater) {
      this.water.clear()
      if (inSydney) drawHarbourShimmer(this.water, time)
      else drawSeaWaves(this.water, inVik ? 'vik' : 'walvis', time)
    }
    this.kyotoGround.setVisible(inKyoto)
    if (inKyoto && river) drawKyotoGround(this.kyotoGround, river, time, this.reducedMotion)
    this.beam.rotation = time * 0.28 - 0.28
    this.beam.setVisible(!inWorld && !inPainting)
    this.beamLamp.setVisible(!inWorld && !inPainting)
    this.beam.setAlpha(this.scenery === 'dawn' ? 0.38 : 1)
    this.clouds.forEach(({ sprite, x, y, wind }, index) => {
      sprite.setPosition(x + Math.sin(time * 0.042 + y) * wind * 5, y + Math.cos(time * 0.055 + x) * wind * 1.7)
      sprite.setVisible((!inWorld && !inPainting) || (inSydney && index % 5 === 0 && !this.reducedMotion))
    })
    this.ferry.setVisible(inSydney)
    this.wake.setVisible(inSydney)
    this.harbourLabels.forEach(label => label.setVisible(inSydney && distance(label, plane) < 670))
    this.icelandLabels.forEach(label => label.setVisible(inVik && distance(label, plane) < 740))
    this.duneLabels.forEach(label => label.setVisible(inWalvis && distance(label, plane) < 760))
    this.pagodaLabel.setVisible(inKyoto && (river?.revealTime !== undefined || distance(this.pagodaLabel, plane) < 420))
    if (inSydney && escort) drawFerry(this.ferry, this.wake, escort, this.wakeTrace, this.reducedMotion)
    this.aircraft.setVisible(!inMenu && !inPainting)
    this.paintingAircraft.setVisible(!inMenu && inPainting)
    this.shadow.setVisible(!inMenu && !inPainting)
    this.streaks.setVisible(!inMenu)
    this.drawMarkers(inMenu, time)
    if (!inMenu) this.drawAircraft(inPainting)
    this.drawRain(inMenu || inVik || inWalvis, time)
    this.hooks.update(this)
  }

  private updateCameraBounds(inMenu: boolean, bounds: { width: number; height: number }, zoom: number) {
    const camera = this.cameras.main
    const next = inMenu ? { x: 0, y: 0, ...bounds } : flightCameraBounds(camera, bounds, zoom)
    const previous = this.previousCameraBounds
    if (!previous || next.x !== previous.x || next.y !== previous.y || next.width !== previous.width || next.height !== previous.height) {
      camera.setBounds(next.x, next.y, next.width, next.height)
      this.previousCameraBounds = next
    }

    const needsBackdrop = next.x !== 0 || next.y !== 0
    this.backdrop.setVisible(needsBackdrop)
    if (!needsBackdrop || this.backdropMap === this.scenery) return
    const source = this.terrain.texture.getSourceImage()
    if (!(source instanceof HTMLCanvasElement || source instanceof HTMLImageElement)) return
    const key = 'wide-camera-backdrop'
    this.backdrop.setTexture('__WHITE')
    if (this.textures.exists(key)) this.textures.remove(key)
    this.textures.addCanvas(key, paintTerrainBackdrop(source))
    this.backdrop.setTexture(key).setPosition(-bounds.width, -bounds.height).setDisplaySize(bounds.width * 3, bounds.height * 3)
    this.backdropMap = this.scenery
  }

  private drawMarkers(inMenu: boolean, time: number) {
    const pen = this.markers.clear()
    const target = this.journey.target(this.plane)
    if (isPaintingFlightId(this.scenery)) {
      this.labels.forEach(({ text }) => text.setVisible(false))
      for (const place of STARRY_PLACES) {
        if (distance(place, this.plane) > 520 || this.paintingTour?.seen.has(place.id)) continue
        const breath = 0.5 + Math.sin(time * 1.45 + place.x) * 0.5
        pen.lineStyle(1.3, 0xffe5a5, 0.28 + breath * 0.18).strokeCircle(place.x, place.y, 14 + breath * 5)
        pen.fillStyle(0xffefc8, 0.82).fillCircle(place.x, place.y, 2.6)
      }
      return
    }
    if (this.scenery === 'walvis' && this.journey.glide) {
      this.labels.forEach(({ text }) => text.setVisible(false))
      drawDuneGlide(pen, this.journey.glide, time, this.reducedMotion)
      return
    }
    if (this.scenery === 'vik' && this.journey.survey) {
      this.labels.forEach(({ text }) => text.setVisible(false))
      drawCoastSurvey(pen, this.journey.survey, this.plane, time, this.reducedMotion)
      return
    }
    if (this.scenery === 'kyoto' && this.journey.river) {
      this.labels.forEach(({ text }) => text.setVisible(false))
      drawRiverLights(pen, this.journey.river, time, this.reducedMotion)
      return
    }
    if (this.scenery === 'sydney') {
      this.labels.forEach(({ text }) => text.setVisible(false))
      if (target?.id === 'ferry') {
        const color = this.journey.escort?.matching ? 0xa8efd3 : 0xffdfa0
        pen.lineStyle(1.25, color, 0.7).strokeCircle(target.x, target.y, 62)
        pen.lineStyle(1, color, 0.21).strokeCircle(target.x, target.y, target.radius)
      }
      return
    }
    for (const { site, text } of this.labels) {
      const visibleForPlan = inMenu ? site.id === HOME.id || STATIONS.some(station => station.id === site.id)
        : site.id === HOME.id || (site.id === TOUCHDOWN.id && this.journey.landing)
          || this.journey.plan.checkpoints.some(checkpoint => checkpoint.id === site.id)
      if (!visibleForPlan) { text.setVisible(false); continue }
      const active = target?.id === site.id
      const found = site.id === 'home' || site.id === 'touchdown' ? this.journey.finished : this.journey.recorded.has(site.id)
      const color = found ? 0xb8d9d4 : site.id === 'ridge' ? 0xb8d8e9 : 0xf4bb82
      const pulse = (Math.sin(time * 2.1 + site.x) + 1) * 0.5
      const strong = (active && !inMenu) || (inMenu && site.id !== 'home')
      const visible = inMenu ? this.cameras.main.width > 680 : distance(site, this.plane) < 570
      text.setVisible(visible).setAlpha(inMenu ? 0.76 : strong ? 1 : 0.58)
      pen.lineStyle(1, color, found ? 0.16 : strong ? 0.43 : 0.24)
        .strokeCircle(site.x, site.y, (inMenu ? 13 : 8) + pulse * 5)
      if ((strong || this.journey.within?.id === site.id) && !found) {
        pen.lineStyle(1, color, 0.16 + pulse * 0.15).strokeCircle(site.x, site.y, inMenu ? 30 : site.radius)
      }
      pen.fillStyle(color, 0.75).fillCircle(site.x, site.y, inMenu ? 2.8 : 2.4)
      if (!inMenu && this.journey.plan.id === 'rain' && site.id !== 'home' && site.id !== 'touchdown') {
        pen.fillStyle(color, 0.12 + pulse * 0.14).fillCircle(site.x, site.y, 10 + pulse * 9)
        pen.fillStyle(0xffe9b1, 0.9).fillCircle(site.x, site.y, 3.5)
      }
    }
    if (!inMenu && this.journey.plan.landing && this.journey.recorded.has('ridge-exit')) {
      for (let along = 146; along < 410; along += 20) {
        const x = RUNWAY.x - Math.cos(RUNWAY.heading) * along
        const y = RUNWAY.y - Math.sin(RUNWAY.heading) * along
        const blink = 0.35 + 0.52 * (0.5 + 0.5 * Math.sin(time * 4 + along * 0.035))
        pen.fillStyle(0xffeed0, blink).fillCircle(x, y, 2.8)
      }
    }
  }

  private drawRain(inMenu: boolean, time: number) {
    const pen = this.rain.clear()
    if (inMenu || this.weather < 0.03 || this.reducedMotion) return
    const camera = this.cameras.main
    const width = camera.width / camera.zoom
    const height = camera.height / camera.zoom
    const left = (camera.width - width) / 2
    const top = (camera.height - height) / 2
    pen.lineStyle(1, this.scenery === 'rain' ? 0xc2dbcb : 0xc2dced, this.weather * (this.scenery === 'rain' ? 0.34 : 0.21))
    for (const drop of this.rainSeeds) {
      const x = left + ((drop.x + time * 0.08 * drop.speed) % 1) * width
      const y = top + ((drop.y + time * 0.68 * drop.speed) % 1) * height
      pen.lineBetween(x, y, x + (this.scenery === 'rain' ? 12 : 5), y + 16 * drop.speed)
    }
  }

  private drawAircraft(inPainting: boolean) {
    const plane = this.plane
    const angle = plane.heading + Math.PI / 2
    const grounded = this.journey.plan.landing && this.journey.finished
    const lift = this.reducedMotion ? 0 : plane.lift
    const bank = clamp(plane.bank, -1, 1)
    const speedStretch = 1 + lift * 0.011
    const modelScale = flightAircraftScale(this.cameras.main.zoom)
    const shade = this.shadow.clear().setPosition(plane.x + (grounded ? 4 : 23), plane.y + (grounded ? 6 : 25)).setRotation(angle)
    if (!inPainting) shade.fillStyle(0x050c17, 0.34).fillEllipse(0, 4, 16, 59).fillEllipse(0, 1, plane.airframe === 'petrel' ? 84 : 64, 11)

    const trail = this.streaks.clear()
    for (let i = 1; i < this.trail.length; i++) {
      const previous = this.trail[i - 1]
      const current = this.trail[i]
      const alpha = Math.max(0, 1 - (plane.airtime - current.t) / 1.65)
      trail.lineStyle(1 + (1 - alpha) * 5, inPainting ? (i % 3 === 0 ? 0xffd988 : 0x96b9f0) : 0xa3c4d9, alpha * (plane.speed > AIRFRAMES[plane.airframe].cruise * 1.23 ? 0.31 : 0.15))
        .lineBetween(previous.x, previous.y, current.x, current.y)
    }
    if (inPainting) {
      this.paintingAircraft.setPosition(plane.x, plane.y - lift).setRotation(angle)
        .setDisplaySize(60 * modelScale * (1 - Math.abs(bank) * 0.22), 60 * modelScale * speedStretch)
      return
    }
    const pen = this.aircraft.clear().setPosition(
      plane.x + Math.cos(plane.heading) * lift * 0.7,
      plane.y + Math.sin(plane.heading) * lift * 0.7 - lift,
    ).setRotation(angle)
      .setScale(modelScale * (1 - Math.abs(bank) * 0.26), modelScale * speedStretch)
    pen.fillStyle(0x06121e, 0.63).fillEllipse(0, 3, 18, 67)
    const prop = this.reducedMotion ? 0.35 : 0.28 + Math.sin((plane.airtime + this.rolloutTime) * 74) * 0.22
    drawAirframe(pen, plane.airframe, bank, (grounded && this.mode === 'arrival') || this.journey.glide?.powered === false ? 0.13 : prop)
  }
}
