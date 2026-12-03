import { geoDistance, geoGraticule10, geoOrthographic, geoPath, type GeoPermissibleObjects } from 'd3-geo'
import worldLand from './data/world-land.json?raw'
import { DESTINATIONS, type Destination } from './destinations.ts'
import { isWorldFlightId, type WorldFlightId } from './route.ts'
import { WORLD_FLIGHTS } from './world-flights.ts'

const land = JSON.parse(worldLand) as GeoPermissibleObjects
const graticule = geoGraticule10()
const sphere = { type: 'Sphere' } as const
const coordinates = (destination: Destination): [number, number] => [...destination.position]

export function mountAtlas(
  root: HTMLElement,
  initial: Destination['id'],
  options: {
    onSelect: (id: Destination['id']) => void
    depart: (id: WorldFlightId) => Promise<void>
    completed: (id: WorldFlightId) => boolean
  },
) {
  root.innerHTML = `
    <div class="atlas-stage">
      <canvas aria-hidden="true"></canvas>
      <div class="atlas-pins"></div>
      <div class="atlas-credit mono">Natural Earth <span>·</span> 拖动地球仪</div>
    </div>
    <div class="atlas-side">
      <nav class="atlas-destinations" aria-label="世界航线地点"></nav>
      <section class="atlas-brief" aria-live="polite"></section>
    </div>
  `
  const stage = root.querySelector<HTMLElement>('.atlas-stage')!
  const canvas = root.querySelector('canvas')!
  const pinsHost = root.querySelector<HTMLElement>('.atlas-pins')!
  const listHost = root.querySelector<HTMLElement>('.atlas-destinations')!
  const brief = root.querySelector<HTMLElement>('.atlas-brief')!
  const context = canvas.getContext('2d')
  const initialDestination = DESTINATIONS.find(destination => destination.id === initial) ?? DESTINATIONS[0]
  let center = coordinates(initialDestination)
  const projection = geoOrthographic().clipAngle(90)
  const path = context ? geoPath(projection, context) : undefined
  const pins = new Map<Destination['id'], HTMLButtonElement>()
  const rows = new Map<Destination['id'], HTMLButtonElement>()
  let frame = 0
  let pointer: { id: number; x: number; y: number; center: [number, number] } | undefined

  function render() {
    frame = 0
    if (!context || !path) { stage.hidden = true; return }
    const width = stage.clientWidth
    const height = stage.clientHeight
    if (!width || !height) return
    const ratio = Math.min(devicePixelRatio || 1, 1.65)
    const desiredWidth = Math.round(width * ratio)
    const desiredHeight = Math.round(height * ratio)
    if (canvas.width !== desiredWidth || canvas.height !== desiredHeight) {
      canvas.width = desiredWidth
      canvas.height = desiredHeight
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, width, height)
    const cx = width / 2
    const cy = height / 2 - 8
    const radius = Math.min(width, height) * 0.435
    projection.translate([cx, cy]).scale(radius).rotate([-center[0], -center[1], 0])
    const ocean = context.createRadialGradient(cx - radius / 3, cy - radius / 3, 0, cx, cy, radius)
    ocean.addColorStop(0, '#214b64')
    ocean.addColorStop(0.75, '#123047')
    ocean.addColorStop(1, '#0a1f32')

    context.beginPath()
    path(sphere)
    context.fillStyle = ocean
    context.fill()
    context.strokeStyle = '#86b9cb92'
    context.lineWidth = 1.2
    context.stroke()

    context.beginPath()
    path(land)
    context.fillStyle = '#9cbbae'
    context.globalAlpha = 0.59
    context.fill()
    context.globalAlpha = 1
    context.strokeStyle = '#aac9c470'
    context.lineWidth = 0.65
    context.stroke()

    context.beginPath()
    path(graticule)
    context.lineWidth = 0.6
    context.strokeStyle = '#b7d7df34'
    context.stroke()

    for (const destination of DESTINATIONS) {
      const pin = pins.get(destination.id)!
      const point = coordinates(destination)
      const visible = geoDistance(center, point) < Math.PI / 2 - 0.035
      pin.hidden = !visible
      if (visible) {
        const projected = projection(point)!
        pin.style.left = projected[0] + 'px'
        pin.style.top = projected[1] + 'px'
      }
    }
  }

  function redraw() {
    if (!frame) frame = requestAnimationFrame(render)
  }

  function select(destination: Destination) {
    center = coordinates(destination)
    options.onSelect(destination.id)
    for (const item of DESTINATIONS) {
      const active = item.id === destination.id
      rows.get(item.id)?.setAttribute('aria-pressed', String(active))
      pins.get(item.id)?.setAttribute('aria-pressed', String(active))
    }
    const id = destination.id
    const route = isWorldFlightId(id) ? WORLD_FLIGHTS[id] : undefined
    const status = isWorldFlightId(id) ? options.completed(id) ? '已完成 · 可重飞' : '可起飞' : '航线筹备中'
    brief.innerHTML = `<p class="mono atlas-status">${status}</p><h3>${destination.route}</h3>
      <p>${destination.brief}</p><dl>
      <dt>天气</dt><dd>${destination.condition}</dd>
      <dt>美术</dt><dd>${destination.art}</dd>
      <dt>机型</dt><dd>${destination.aircraft}</dd></dl>
      ${route?.artwork ? '<p><a href="' + route.artwork.url + '" target="_blank" rel="noopener noreferrer">' + route.artwork.name + ' ↗</a></p>' : ''}
      ${route ? '<button type="button" class="primary atlas-depart">' + route.depart + '</button><p class="atlas-load-note" role="status"></p>' : ''}`
    const depart = brief.querySelector<HTMLButtonElement>('.atlas-depart')
    depart?.addEventListener('click', async () => {
      if (!isWorldFlightId(id)) return
      const note = brief.querySelector<HTMLElement>('.atlas-load-note')!
      depart.disabled = true
      note.textContent = '正在加载航线…'
      try {
        await options.depart(id)
        note.textContent = ''
      } catch {
        note.textContent = '航线加载失败。可以再试一次。'
      } finally {
        depart.disabled = false
      }
    })
    redraw()
  }

  for (const destination of DESTINATIONS) {
    const pin = document.createElement('button')
    pin.type = 'button'
    pin.className = 'atlas-pin'
    pin.hidden = true
    pin.setAttribute('aria-label', '地球仪地点：' + destination.city)
    pin.addEventListener('click', () => {
      select(destination)
      rows.get(destination.id)?.focus()
    })
    pins.set(destination.id, pin)
    pinsHost.append(pin)

    const row = document.createElement('button')
    row.type = 'button'
    row.textContent = destination.city
    row.addEventListener('click', () => select(destination))
    rows.set(destination.id, row)
    listHost.append(row)
  }

  canvas.addEventListener('pointerdown', event => {
    if (pointer || event.button !== 0) return
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, center: [...center] }
    canvas.setPointerCapture(event.pointerId)
    stage.classList.add('dragging')
  })
  canvas.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return
    const dx = event.clientX - pointer.x
    const dy = event.clientY - pointer.y
    if (Math.hypot(dx, dy) < 5 && !stage.classList.contains('moved')) return
    stage.classList.add('moved')
    const movement = Math.min(stage.clientWidth, stage.clientHeight) / 169
    center = [
      ((pointer.center[0] - dx / movement + 540) % 360 + 360) % 360 - 180,
      Math.max(-83, Math.min(83, pointer.center[1] + dy / movement)),
    ]
    redraw()
  })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, event => {
      if (pointer?.id !== (event as PointerEvent).pointerId) return
      pointer = undefined
      stage.classList.remove('dragging', 'moved')
    })
  }

  const resize = new ResizeObserver(redraw)
  resize.observe(stage)
  select(initialDestination)
  return () => {
    if (frame) cancelAnimationFrame(frame)
    resize.disconnect()
  }
}
