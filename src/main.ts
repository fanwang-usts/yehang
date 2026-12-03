import Phaser from 'phaser'
import { AIRFRAMES, type AirframeId } from './airframes.ts'
import { FlightAudio } from './audio.ts'
import { ALLEY_ENTRY } from './river-flight.ts'
import { Chart } from './chart.ts'
import { DESTINATIONS, type Destination } from './destinations.ts'
import { FlightScene } from './FlightScene.ts'
import { PAINTING_FLIGHTS } from './painting-flights.ts'
import { isPaintingFlightId, STARRY_PLACES } from './painting-sky.ts'
import { markup } from './interface.ts'
import { ESCORT_RANGE, ESCORT_SECONDS, ESCORT_SPEED_TOLERANCE, FERRY_SPEED } from './harbour.ts'
import { isAvailable, nextFlight, readLogbook, recordFlight } from './logbook.ts'
import { SURVEY_REQUIRED, SURVEY_WIDTH, coastLine } from './coast-survey.ts'
import { DUNE_LIFTS } from './dune-glide.ts'
import { clamp, distance, flightBounds, FLIGHTS, HOLD_SECONDS, HOME, isWorldFlightId, LANDING_SPEED, RUNWAY, runwayPosition, WORLD_FLIGHT_IDS, wrapAngle, type FlightPlan, type Site, type WorldFlightId } from './route.ts'
import { WORLD_FLIGHTS } from './world-flights.ts'
import './style.css'

function element<T extends HTMLElement>(selector: string) {
  return document.querySelector<T>(selector)!
}

element('#app').innerHTML = markup

const start = element<HTMLButtonElement>('#start')
const paintingMenu = element<HTMLButtonElement>('#painting-routes')
const menu = element('#menu')
const hud = element('#hud')
const dialog = element<HTMLDialogElement>('#dialog')
const dialogTitle = element('#dialog-title')
const dialogTag = element('#dialog-tag')
const dialogBody = element('#dialog-body')
const dialogActions = element('#dialog-actions')
const dawn = element('#dawn')
const rainVeil = element('#rain-veil')
const radio = element('#radio')
const compass = element('#nav-arrow')
const mapCanvas = element<HTMLCanvasElement>('#mini-chart')
const capture = element('#capture')
const escortPanel = element('#escort')
const escortProgress = element<HTMLProgressElement>('#escort-progress')
const riverGuide = element('#river-guide')
const surveyGuide = element('#survey-guide')
const surveyProgress = element<HTMLProgressElement>('#survey-progress')
const glideGuide = element('#glide-guide')
const glideHeight = element<HTMLMeterElement>('#glide-height')
const riverSteps = element('#river-steps')
riverSteps.replaceChildren(...['上游', '河湾', '开阔地', '东山'].map(name => {
  const step = document.createElement('li')
  step.textContent = name
  return step
}))
const landingGuidance = element('#landing-guidance')
const progress = capture.querySelector('progress')!
const audio = new FlightAudio()
const chart = new Chart()
const motionPref = matchMedia('(prefers-reduced-motion: reduce)')
const flightKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'])
const fallbackCodes: Record<string, string> = { a: 'KeyA', d: 'KeyD', w: 'KeyW', s: 'KeyS', m: 'KeyM' }

let returnMode: 'flight' | 'free' = 'flight'
let modal: 'help' | 'logbook' | 'hangar' | 'atlas' | 'pause' | 'chart' | 'arrival' | 'world-record' | 'painting' | undefined
let paintingTicket: symbol | undefined
let lastFocus: HTMLElement | null = null
let messageTimer = 0
let lastDraw = -Infinity
let sunrise = 0
let lastDawnTime = 0
let sound = storageRead('sound') !== 'off'
let flightBook = readLogbook(storageRead('flight-book'), storageRead('last-flight'))
let explorationPlan: FlightPlan = FLIGHTS[0]
let explorationAirframe: AirframeId = 'tern'
let atlasSelection: Destination['id'] = 'sydney'
let unmountAtlas: (() => void) | undefined
const worldImages = new Map<WorldFlightId, Promise<HTMLImageElement>>()
const worldCompleted = new Set<WorldFlightId>(
  WORLD_FLIGHT_IDS.filter(id => storageRead(id + '-completed') === 'yes'),
)

function storageRead(key: string) {
  try { return localStorage.getItem('yehang.' + key) } catch { return null }
}
function storageWrite(key: string, value: string) {
  try { localStorage.setItem('yehang.' + key, value) } catch { /* Flight works without storage. */ }
}

const scene = new FlightScene({
  ready: () => { start.disabled = paintingMenu.disabled = false },
  update: updateInterface,
  record: receive,
  arrival: arrive,
  paintingVisit: (name, note, completed) => {
    audio.chime(completed)
    announce(name + ' · ' + (completed ? '三处地标都看过了。想继续飞，夜空还在。' : note), 4800)
  },
})
const game = new Phaser.Game({
  type: Phaser.CANVAS,
  parent: 'world',
  backgroundColor: '#0a1828',
  audio: { noAudio: true },
  input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  fps: { target: 60 },
  scene,
})

motionPref.addEventListener('change', event => { scene.reducedMotion = event.matches })
setSound(sound)
refreshMenu()

function setText(selector: string, value: string) {
  const node = element(selector)
  if (node.textContent !== value) node.textContent = value
}

function flying() { return scene.mode === 'flight' || scene.mode === 'free' }

function setSound(value: boolean) {
  sound = value
  audio.setEnabled(sound)
  const toggle = element('#menu-sound')
  toggle.textContent = '声音 ' + (sound ? '开' : '关')
  toggle.setAttribute('aria-pressed', String(sound))
  storageWrite('sound', sound ? 'on' : 'off')
}

function refreshMenu() {
  const previous = element('#previous')
  const next = nextFlight(flightBook)
  const count = FLIGHTS.filter(plan => flightBook[plan.id] !== undefined).length
  previous.hidden = count === 0
  previous.textContent = next ? '下一航段 · ' + next.name : '航路簿 · 全部航段完成'
  start.firstChild!.textContent = count === 0 ? '开始巡航 ' : next ? '继续航程 ' : '重飞航段 '
}

function clearInput() {
  scene.keys.clear()
  scene.touch.turn = 0
  scene.touch.throttle = 0
  touchKeys.clear()
  document.querySelectorAll('.touch-controls .held').forEach(button => button.classList.remove('held'))
}

function announce(text: string, duration = 4900) {
  clearTimeout(messageTimer)
  radio.textContent = text
  messageTimer = window.setTimeout(() => { radio.textContent = '' }, duration)
}

function durationText(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return (minutes ? minutes + ' 分 ' : '') + Math.floor(seconds % 60) + ' 秒'
}

function begin(plan: FlightPlan, airframe = plan.airframe, exploring = false) {
  const world = isWorldFlightId(plan.id) ? WORLD_FLIGHTS[plan.id] : undefined
  const painting = isPaintingFlightId(plan.id) ? PAINTING_FLIGHTS[plan.id] : undefined
  if (start.disabled || (!world && !painting && !isAvailable(plan, flightBook))
    || (exploring && !painting && !FLIGHTS.some(leg => leg.airframe === airframe && isAvailable(leg, flightBook)))) return
  void audio.unlock()
  audio.resetScore()
  closeDialog()
  clearInput()
  chart.reset()
  sunrise = 0
  lastDawnTime = 0
  dawn.style.opacity = ''
  scene.startFlight(plan, airframe, exploring)
  setText('#aircraft-name', painting?.aircraft ?? AIRFRAMES[airframe].name)
  hud.classList.toggle('painting-hud', !!painting)
  rainVeil.style.opacity = ''
  element('#count').hidden = exploring || !!world
  element('#logs').hidden = exploring || !!world
  hud.classList.toggle('harbour-hud', plan.id === 'sydney')
  hud.classList.toggle('river-hud', plan.id === 'kyoto')
  hud.classList.toggle('survey-hud', plan.id === 'vik')
  hud.classList.toggle('dune-hud', plan.id === 'walvis')
  rainVeil.classList.toggle('dune-fog', plan.id === 'walvis')
  setText('#chart-title', painting?.chart ?? world?.chart ?? '沿岸航图')
  element('#logs').replaceChildren(...(exploring ? [] : plan.checkpoints).map(site => {
    const row = document.createElement('li')
    row.dataset.station = site.id
    const mark = document.createElement('i')
    mark.setAttribute('aria-hidden', 'true')
    row.append(mark, site.name)
    return row
  }))
  setText('#mission-name', painting ? plan.name + ' · 画中巡游' : exploring ? plan.name + ' · 巡游' : plan.name)
  menu.hidden = true
  hud.hidden = false
  start.blur()
  lastDraw = -Infinity
  updateInterface(scene)
  announce((painting?.radio ?? world?.radio ?? '白堤电台') + ' · ' + (exploring && !painting ? '没有指定航线，沿你想去的方向飞。' : plan.dispatch), 6600)
}

function openDialog(kind: NonNullable<typeof modal>, tag: string, title: string, body: string,
  buttons: { text: string; action: () => void; primary?: boolean }[]) {
  if (!dialog.open) lastFocus = document.activeElement as HTMLElement | null
  modal = kind
  dialog.dataset.kind = kind
  dialogTag.textContent = tag
  dialogTitle.textContent = title
  dialogBody.innerHTML = body
  dialogActions.replaceChildren()
  buttons.forEach(({ text, primary, action }) => {
    const button = document.createElement('button')
    button.className = primary ? 'primary' : 'quiet'
    button.textContent = text
    button.addEventListener('click', action)
    dialogActions.append(button)
  })
  if (!dialog.open) dialog.showModal()
  dialogActions.querySelector('button')?.focus()
}

function closeDialog() {
  paintingTicket = undefined
  unmountAtlas?.()
  unmountAtlas = undefined
  modal = undefined
  if (dialog.open) {
    dialog.close()
    lastFocus?.focus()
  }
}

function help() {
  openDialog('help', '白堤电台 / 飞行说明', '沿海岸飞一趟',
    '<dl class="manual"><div><dt>A / D 或 ← / →</dt><dd>向左或向右转弯，松手后缓缓回正</dd></div><div><dt>W / S 或 ↑ / ↓</dt><dd>加速或减速，松手恢复巡航</dd></div><div><dt>M · Esc</dt><dd>查看航图 · 暂停飞行</dd></div></dl><p>飞入信标圆环并停留片刻即可记录。浮标须按航图指引依次经过。进场时从白堤南侧沿引导灯朝北飞，按住减速，把速度控制在 80 节以内。</p>',
    [{ text: '返回', primary: true, action: closeDialog }])
}

function openLogbook() {
  const next = nextFlight(flightBook)
  openDialog('logbook', '白堤电台 / 夜航记录', '航路簿',
    '<ol class="logbook">' + FLIGHTS.map(plan => {
      const time = flightBook[plan.id]
      const status = time !== undefined ? '已完成 · ' + durationText(time) : plan === next ? '可起飞' : '完成上一航段后开放'
      const aircraft = AIRFRAMES[plan.airframe]
      return '<li><div><small class="mono">' + plan.time + ' · ' + status + '</small><strong>'
        + plan.name + '</strong><p>' + plan.brief + '</p><p class="airframe-note">'
        + aircraft.name + ' / ' + aircraft.type + '</p></div><button class="glass" type="button" data-flight="'
        + plan.id + '"' + (isAvailable(plan, flightBook) ? '' : ' disabled') + ' aria-label="' + plan.name + '">'
        + (time !== undefined ? '重飞' : '起飞') + '</button></li>'
    }).join('') + '</ol>',
    [{ text: '返回', action: closeDialog }])
  dialogBody.querySelectorAll<HTMLButtonElement>('[data-flight]').forEach(button => {
    button.addEventListener('click', () => {
      const plan = FLIGHTS.find(item => item.id === button.dataset.flight)
      if (plan) begin(plan)
    })
  })
  dialogBody.querySelector<HTMLButtonElement>('[data-flight]:enabled')?.focus()
}

function hangar() {
  const choices = FLIGHTS.filter(plan => isAvailable(plan, flightBook))
  const sceneNames = { coast: '白堤沿岸', rain: '灰绿外海', dawn: '拂晓平原', sydney: '悉尼港', kyoto: '京都', vik: '冰岛维克', walvis: '鲸湾港', 'starry-night': '星月夜' }
  openDialog('hangar', '白堤机场 / 机棚', '自由巡游',
    '<div class="hangar-options"><label>场景<select id="hangar-scene">' + choices.map(plan =>
      '<option value="' + plan.id + '">' + sceneNames[plan.id] + '</option>').join('')
    + '</select></label><label>飞机<select id="hangar-airframe">' + choices.map(plan =>
      '<option value="' + plan.airframe + '">' + AIRFRAMES[plan.airframe].name + ' · '
      + AIRFRAMES[plan.airframe].type + '</option>').join('')
    + '</select></label></div><p id="hangar-description"></p>',
    [{ text: '起飞', action: () => begin(explorationPlan, explorationAirframe, true), primary: true },
      { text: '返回', action: closeDialog }])
  const sceneSelect = element<HTMLSelectElement>('#hangar-scene')
  const frameSelect = element<HTMLSelectElement>('#hangar-airframe')
  const aircraftNotes: Record<AirframeId, string> = {
    tern: '白燕的转向和速度适中，适合贴着海岸慢慢看。',
    petrel: '海燕换向较慢，在横风里比较稳。',
    skylark: '云雀转向灵敏，能以更低的速度飞过地标。',
    gull: '银鸥适合低速伴飞。',
    swift: '雨燕短翼灵活，适合沿河转弯。',
    fulmar: '海鸌是高翼双发观测机，转向较稳。',
    sandpiper: '云鸻长翼适合借风滑翔。',
  }
  sceneSelect.value = explorationPlan.id
  frameSelect.value = explorationAirframe
  const changed = () => {
    explorationPlan = choices.find(plan => plan.id === sceneSelect.value) ?? choices[0]
    explorationAirframe = choices.find(plan => plan.airframe === frameSelect.value)?.airframe ?? choices[0].airframe
    const locked = choices.length < FLIGHTS.length ? ' 完成航段会开放更多场景和飞机。' : ''
    setText('#hangar-description', aircraftNotes[explorationAirframe] + locked)
  }
  sceneSelect.addEventListener('change', changed)
  frameSelect.addEventListener('change', changed)
  changed()
}
function resume() {
  closeDialog()
  clearInput()
  scene.mode = returnMode
  void audio.unlock()
}

function openWorld() {
  openDialog('atlas', '白堤电台 / 世界航线', '世界航线',
    '<p class="world-progress mono">完成航线 ' + worldCompleted.size + ' / ' + WORLD_FLIGHT_IDS.length
    + '</p><div id="atlas-root" class="atlas-root"><p role="status">正在展开地球仪…</p></div>',
    [...(worldCompleted.size === WORLD_FLIGHT_IDS.length ? [{ text: '查看环航日志', action: () => { closeDialog(); showWorldRecord() }, primary: true }] : []),
      { text: '飞白堤练习航线', action: () => { closeDialog(); openLogbook() }, primary: worldCompleted.size < WORLD_FLIGHT_IDS.length },
      { text: '返回', action: closeDialog }])
  dialogTitle.tabIndex = -1
  dialogTitle.focus({ preventScroll: true })
  dialog.scrollTop = 0
  const root = element('#atlas-root')
  void import('./atlas.ts').then(({ mountAtlas }) => {
    if (modal === 'atlas' && root.isConnected) {
      unmountAtlas = mountAtlas(root, atlasSelection, {
        onSelect: id => { atlasSelection = id },
        completed: id => worldCompleted.has(id),
        depart: async id => {
          void audio.unlock()
          let map = worldImages.get(id)
          const route = WORLD_FLIGHTS[id]
          if (!map) {
            const image = new Image()
            image.src = route.image
            map = image.decode().then(() => image).catch(error => {
              worldImages.delete(id)
              throw error
            })
            worldImages.set(id, map)
          }
          const image = await map
          if (modal !== 'atlas' || !root.isConnected || atlasSelection !== id) return
          scene.prepareWorldScenery(id, image)
          chart.worldImages.set(id, image)
          begin(route.plan)
        },
      })
    }
  }).catch(() => {
    if (root.isConnected) root.innerHTML = '<p role="status">地球仪加载失败。关闭后可以重新打开。</p>'
  })
}

function loadPaintingImage(url: string) {
  const image = new Image()
  image.src = url
  return image.decode().then(() => image)
}

function openPaintings() {
  const paintings = Object.entries(PAINTING_FLIGHTS)
  openDialog('painting', '白堤航空电台 / 名画航线', '名画航线',
    '<div class="painting-cards">' + paintings.map(([id, art]) =>
      '<article class="painting-card"><img src="' + art.image + '" alt="画作：钴蓝的星涡、金色月晕与柏树下的村落">'
      + '<div class="painting-caption"><small class="mono">画中飞行 / 首航</small><h3>' + art.artwork + '</h3>'
      + '<a href="' + art.source + '" target="_blank" rel="noopener noreferrer">' + art.artist + ' ↗</a>'
      + '<p>' + art.caption + '</p><button type="button" class="primary" data-painting="' + id + '">飞进《' + art.artwork + '》</button>'
      + '<p class="painting-status" role="status" aria-live="polite"></p></div></article>').join('') + '</div>',
    [{ text: '返回', action: closeDialog }])
  for (const button of dialogBody.querySelectorAll<HTMLButtonElement>('[data-painting]')) {
    button.addEventListener('click', async () => {
      const id = button.dataset.painting
      if (!id || !isPaintingFlightId(id)) return
      const art = PAINTING_FLIGHTS[id]
      const ticket = paintingTicket = Symbol(id)
      const status = button.parentElement!.querySelector<HTMLElement>('.painting-status')!
      button.disabled = true
      status.textContent = '正在展开画布…'
      void audio.unlock()
      try {
        const [landscape, aircraft] = await Promise.all([loadPaintingImage(art.image), loadPaintingImage(art.plane)])
        if (modal !== 'painting' || paintingTicket !== ticket) return
        scene.preparePaintingScenery(id, landscape, aircraft)
        chart.worldImages.set(id, landscape)
        begin(art.plan, art.plan.airframe, true)
      } catch {
        if (paintingTicket !== ticket || modal !== 'painting') return
        button.disabled = false
        status.textContent = '画布没有载入，请重试。'
      }
    })
  }
  dialogBody.querySelector<HTMLButtonElement>('[data-painting]')?.focus()
}

function showWorldRecord() {
  openDialog('world-record', '世界航线 / 环航日志', '四站都飞过了。',
    '<p>从悉尼的暮色到鲸湾港的清晨，四趟航程已经记下。</p><ul class="world-record">'
    + DESTINATIONS.map(place => '<li><span>' + place.city + '</span><strong>' + place.route + '</strong></li>').join('')
    + '</ul>',
    [{ text: '回到世界航线', primary: true, action: () => { closeDialog(); openWorld() } },
      { text: '返回主界面', action: closeDialog }])
}

function pause() {
  if (!flying()) return
  returnMode = scene.mode === 'free' ? 'free' : 'flight'
  scene.mode = 'pause'
  clearInput()
  pauseDialog()
}

function pauseDialog() {
  const id = scene.journey.plan.id
  const world = isWorldFlightId(id) ? WORLD_FLIGHTS[id] : undefined
  const painting = isPaintingFlightId(id) ? PAINTING_FLIGHTS[id] : undefined
  openDialog('pause', (painting?.radio ?? world?.radio ?? '白堤电台') + ' / 暂停', '巡航暂停',
    '<p><kbd>A</kbd> <kbd>D</kbd> 转向 · <kbd>W</kbd> <kbd>S</kbd> 油门 · <kbd>M</kbd> 航图</p>',
    [
      { text: '继续飞行', action: resume, primary: true },
      { text: '声音 ' + (sound ? '开' : '关'), action: () => {
        setSound(!sound)
        if (sound) void audio.unlock()
        pauseDialog()
      } },
      ...(world ? [{ text: '回到世界航线', action: () => { toMenu(); openWorld() } }] : []),
      ...(painting ? [{ text: '回到名画航线', action: () => { toMenu(); openPaintings() } }] : []),
      { text: '返回主界面', action: toMenu },
    ])
  const soundButton = dialogActions.children[1]
  soundButton.setAttribute('aria-pressed', String(sound))
}

function openChart() {
  if (!flying()) return
  returnMode = scene.mode === 'free' ? 'free' : 'flight'
  scene.mode = 'pause'
  clearInput()
  const id = scene.journey.plan.id
  const title = isWorldFlightId(id) ? WORLD_FLIGHTS[id].chart : isPaintingFlightId(id) ? PAINTING_FLIGHTS[id].chart : '沿岸航图'
  const cue = isPaintingFlightId(id) ? '金点是还没飞近的画中地标，青点是已到访的地方。' : scene.journey.river ? '飞过木桥后任选一条路。蓝线沿河穿过桥灯，金线跟着东岸檐灯。两条路都通向八坂塔。'
    : scene.journey.glide ? '沿两道上升气流滑翔到泻湖，也可以向东绕飞干河床和粉盐田。'
    : scene.journey.survey ? '图上的短线标出测风带。浅青色是已测岸段。' : '虚线指向当前引导目标。'
  openDialog('chart', '航路记录 / 航图', title,
    '<canvas id="large-chart" width="560" height="420" aria-label="北向上的航图，标有当前航段的目标"></canvas><p>'
    + cue + '查看航图时，飞机会暂停。</p>',
    [{ text: '继续飞行', action: resume, primary: true }])
  chart.draw(element('#large-chart'), scene.plane, scene.journey, true, scene.paintingTour)
}

function toMenu() {
  closeDialog()
  clearInput()
  clearTimeout(messageTimer)
  radio.textContent = ''
  scene.mode = 'menu'
  scene.showScenery('coast')
  hud.hidden = true
  menu.hidden = false
  dawn.style.opacity = ''
  rainVeil.style.opacity = ''
  refreshMenu()
  start.focus()
}

function receive(site: Site) {
  if (scene.journey.river) audio.riverCrossing(scene.journey.river.crossed)
  else audio.chime(false)
  const firstWords = scene.journey.returning && !scene.journey.plan.landing ? '信标齐了，沿航图回白堤。' : site.note
  announce(site.name + ' · ' + firstWords)
}

function arrive(seconds: number) {
  const { plan, river } = scene.journey
  clearInput()
  clearTimeout(messageTimer)
  radio.textContent = ''
  if (isWorldFlightId(plan.id)) {
    if (river) audio.river(scene.journey.elapsed, river)
    const lastWorldFlight = !worldCompleted.has(plan.id) && worldCompleted.size === WORLD_FLIGHT_IDS.length - 1
    worldCompleted.add(plan.id)
    storageWrite(plan.id + '-completed', 'yes')
    const world = WORLD_FLIGHTS[plan.id]
    const result = river ? '<span>航线 <b>' + (river.route === 'alley' ? '东岸灯巷' : '沿河桥灯') + '</b></span>'
      + (river.foundLantern ? '<span>见闻 <b>回水漂灯</b></span>' : '')
      + (river.heardBell ? '<span>见闻 <b>东山钟声</b></span>' : '')
      : scene.journey.survey ? '<span>测风 <b>' + SURVEY_REQUIRED + ' 段岸线</b></span>'
        : scene.journey.glide ? '<span>借风 <b>2 道沙脊</b></span>' : '<span>伴飞 <b>9 秒</b></span>'
    audio.chime(true)
    openDialog('arrival', plan.name + ' / 航路记录', world.arrival,
      '<p>' + plan.debrief + '</p><div class="summary mono"><span>航段用时 <b>' + durationText(seconds)
      + '</b></span>' + result + '</div>',
      [{ text: lastWorldFlight ? '查看环航日志' : '回到世界航线', primary: true, action: () => {
        toMenu()
        if (lastWorldFlight) showWorldRecord()
        else openWorld()
      } },
        { text: '重飞本段', action: () => begin(plan) }])
    return
  }
  flightBook = recordFlight(plan, seconds, flightBook)
  storageWrite('flight-book', JSON.stringify(flightBook))
  audio.chime(true)
  const next = nextFlight(flightBook)
  const totals = FLIGHTS.map(item => flightBook[item.id]).filter((value): value is number => value !== undefined)
  const primary = next ? { text: '下一航段 · ' + next.name, primary: true, action: () => begin(next) }
    : { text: '查看航路簿', primary: true, action: () => { toMenu(); openLogbook() } }
  openDialog('arrival', plan.name + ' / ' + (plan.landing ? '停稳' : '归航'), plan.landing ? '夜航结束。' : '白堤，收到。',
    '<p>' + plan.debrief + '</p><div class="summary mono"><span>航段用时 <b>' + durationText(seconds)
    + '</b></span><span>航路簿 <b>' + totals.length + ' / ' + FLIGHTS.length + '</b></span></div>',
    [primary, { text: '重飞本段', action: () => begin(plan) },
      ...(plan.landing ? [] : [{ text: '继续自由飞行', action: () => {
        closeDialog()
        scene.mode = 'free'
        announce('白堤电台 · 本段结束，你可以继续沿海飞行。')
      } }]),
      { text: '返回主界面', action: toMenu }])
}

function updateInterface({ plane, journey, mode, weather, airCurrent }: FlightScene) {
  const now = performance.now()
  if (journey.river && flying()) audio.river(journey.elapsed, journey.river)
  if (journey.plan.landing && mode !== 'menu') {
    if (lastDawnTime === 0) lastDawnTime = now
    if (journey.finished && mode !== 'pause') sunrise = clamp(sunrise + (now - lastDawnTime) / 5300, 0, 1)
    else if (!journey.finished) sunrise = Math.min(0.43, 0.2 + journey.elapsed * 0.006)
    lastDawnTime = now
    dawn.style.opacity = String(scene.reducedMotion && journey.finished ? 1 : sunrise)
  }
  if (now - lastDraw < 95) return
  lastDraw = now
  audio.mix(plane.speed, weather, flying() || mode === 'rollout', journey.glide?.powered ?? true, journey.river && mode !== 'menu' ? plane : undefined)
  if (journey.escort && flying()) audio.harbour(journey.escort.elapsed, journey.escort.phase === 'docking')
  if (journey.survey && flying()) audio.coast(journey.elapsed, weather)
  if (journey.glide && flying()) audio.dunes(journey.elapsed, journey.glide.lift, journey.glide.powered)
  if (mode === 'menu') return
  rainVeil.style.opacity = journey.glide ? String(clamp((875 - plane.x) / 510, 0, 0.62))
    : journey.plan.id === 'rain' ? String(weather * 0.68) : ''

  const target = journey.target(plane)
  const count = journey.recorded.size
  const heading = ((plane.heading * 180 / Math.PI + 90) % 360 + 360) % 360
  const [baseHours, baseMinutes] = journey.plan.time.split(':').map(Number)
  const minutes = journey.plan.landing && journey.finished ? 58 + Math.floor(sunrise * 5)
    : baseMinutes + Math.min(13, count * 3 + Math.floor(journey.elapsed / 7))
  setText('#clock', String(baseHours + Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0'))
  setText('#speed', String(Math.round(plane.speed * 0.8)))
  setText('#heading', String(Math.round(heading) % 360).padStart(3, '0'))
  setText('#count', count + ' / ' + journey.plan.checkpoints.length)
  setText('#nav-label', scene.paintingTour ? '画中漫游' : journey.exploring ? '自由巡游' : mode === 'rollout' ? '已接地' : journey.finished ? '航段结束'
    : journey.escort ? '伴飞目标' : journey.survey ? '岸线测风' : journey.glide ? '滑翔目标' : journey.landing
    ? '进场指引' : journey.returning ? '返回机场' : journey.plan.ordered ? '下一航点' : '最近信标')
  setText('#target', scene.paintingTour ? '地标 ' + scene.paintingTour.seen.size + ' / ' + STARRY_PLACES.length : target?.name ?? (journey.exploring ? AIRFRAMES[plane.airframe].name
    : journey.escort ? '环形码头' : journey.survey ? '岬角背风处' : journey.glide ? '泻湖' : journey.plan.landing ? '白堤跑道' : '自由飞行'))
  setText('#target-distance', scene.paintingTour ? '自由飞行 · M 看画布' : target ? (distance(target, plane) / 280).toFixed(1) + ' 海里' : '')
  compass.hidden = !target
  if (target) compass.style.transform = 'rotate(' + (Math.atan2(target.y - plane.y, target.x - plane.x) + Math.PI / 2) + 'rad)'
  document.querySelectorAll<HTMLElement>('[data-station]').forEach((row, i) => {
    row.classList.toggle('found', journey.recorded.has(journey.plan.checkpoints[i].id))
  })
  landingGuidance.hidden = !journey.landing
  if (journey.landing) {
    const { across } = runwayPosition(plane)
    const aligned = Math.abs(across) <= 26 && Math.abs(wrapAngle(plane.heading - RUNWAY.heading)) <= 0.25
    landingGuidance.textContent = journey.missedLanding ? '绕飞重试 · 回到南引导灯外侧'
      : target?.id === 'approach' ? '进场 · 从南引导灯朝北飞'
      : (aligned ? '已对准跑道' : '沿引导灯对准跑道') + ' · ' + (plane.speed <= LANDING_SPEED ? '速度合适' : '减速至 80 节以内')
    landingGuidance.classList.toggle('aligned', aligned && plane.speed <= LANDING_SPEED)
  }
  capture.hidden = !journey.within
  const escort = journey.escort
  escortPanel.hidden = !escort || journey.finished
  if (escort) {
    const inRange = distance(plane, escort.ferry) <= ESCORT_RANGE
    const cue = escort.phase === 'docking' ? '渡轮正在靠岸'
      : escort.matched >= ESCORT_SECONDS ? '记录齐了 · 跟到码头'
        : !inRange ? '靠近渡轮'
          : escort.matching ? '保持伴飞'
            : Math.abs(plane.speed - FERRY_SPEED) > ESCORT_SPEED_TOLERANCE ? '调节油门 · 约 70 节' : '沿渡轮航向飞'
    setText('#escort-cue', cue)
    setText('#escort-count', escort.matched.toFixed(1) + ' / ' + ESCORT_SECONDS + ' 秒')
    escortProgress.value = escort.matched
    escortPanel.classList.toggle('matching', escort.matching || escort.phase === 'docking')
  }
  const river = journey.river
  riverGuide.hidden = !river || journey.finished
  if (river) {
    const stage = river.revealTime !== undefined ? 3 : river.route ? 2 : river.crossed > 0 ? 1 : 0
    for (const [index, step] of [...riverSteps.children].entries()) {
      if (index === stage) step.setAttribute('aria-current', 'step')
      else step.removeAttribute('aria-current')
      step.classList.toggle('crossed', index < stage)
    }
    const cue = stage === 0 ? (river.missed ? '错过木桥灯影 · 绕回桥北再飞一次' : '从木桥的两束灯影之间飞过')
      : stage === 3 ? '飞往塔前，也可以先绕个弯看城'
        : stage === 2 ? '从亮灯的出口转向东山'
          : river.alleyProgress > 0 ? '顺着下一盏檐灯飞，也可以转回河道'
            : river.missed ? '错过桥灯 · 绕回桥北，或改走东岸檐灯'
              : river.crossed > 1 ? '下一座朱栏桥 · 飞河心偏东'
                : '沿河找三条大桥，或转向东岸的檐灯'
    setText('#river-hint', cue)
    riverGuide.classList.toggle('missed', stage <= 1 && river.missed)
  }
  const survey = journey.survey
  surveyGuide.hidden = !survey || journey.finished
  if (survey) {
    const difference = plane.y - coastLine(plane.x)
    const count = Math.min(SURVEY_REQUIRED, survey.measured.size)
    const cue = survey.ready ? '测完了 · 到岬角背风处'
      : difference < -SURVEY_WIDTH * 0.83 ? '偏向岸 · 朝海面修一点'
        : difference > SURVEY_WIDTH * 0.83 ? '偏外海 · 朝岸边修一点'
          : '保持在两排短线之间'
    setText('#survey-status', cue)
    setText('#survey-count', count + ' / ' + SURVEY_REQUIRED)
    setText('#wind-word', airCurrent && Math.hypot(airCurrent.x, airCurrent.y) < 37 ? '岬角风弱' : '风由海向岸')
    surveyProgress.value = count
    element('#wind-heading').style.transform = 'rotate(' + (plane.heading + Math.PI / 2) + 'rad)'
    element('#wind-track').style.transform = 'rotate(' + (Math.atan2(plane.vy, plane.vx) + Math.PI / 2) + 'rad)'
  }
  if (journey.within) {
    progress.value = journey.dwell / HOLD_SECONDS
    setText('#capture-label', journey.within.id === HOME.id ? '正在确认归航' : '正在接收 · ' + journey.within.name)
  }
  element('#edge').hidden = !plane.edge
  const glide = journey.glide
  glideGuide.hidden = !glide || journey.finished
  if (glide) {
    const cue = glide.assist ? '余高偏低 · 正在补动力'
      : glide.reached === DUNE_LIFTS.length ? '收油滑翔至泻湖'
        : glide.lift > 0.28 ? '在风带里 · 松开油门借风' : '沿发亮的沙脊借风'
    setText('#glide-cue', cue)
    setText('#glide-ridges', glide.reached + ' / ' + DUNE_LIFTS.length)
    setText('#glide-mode', glide.powered ? '爬升 · 余高' : '滑翔 · 余高')
    glideHeight.value = glide.height
  }
  chart.draw(mapCanvas, plane, journey, false, scene.paintingTour)
}

const touchKeys = new Map<number, string>()
function syncTouch() {
  const held = [...touchKeys.values()]
  scene.touch.turn = Number(held.includes('ArrowRight')) - Number(held.includes('ArrowLeft'))
  scene.touch.throttle = Number(held.includes('ArrowUp')) - Number(held.includes('ArrowDown'))
  document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(button =>
    button.classList.toggle('held', held.includes(button.dataset.key!)))
}

document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(button => {
  button.addEventListener('pointerdown', event => {
    event.preventDefault()
    button.setPointerCapture(event.pointerId)
    touchKeys.set(event.pointerId, button.dataset.key!)
    syncTouch()
  })
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(eventName, event => {
      touchKeys.delete((event as PointerEvent).pointerId)
      syncTouch()
    })
  }
})

start.addEventListener('click', () => {
  const next = nextFlight(flightBook)
  if (next) begin(next)
  else openLogbook()
})
element('#logbook').addEventListener('click', openLogbook)
element('#hangar').addEventListener('click', hangar)
element('#world-routes').addEventListener('click', openWorld)
paintingMenu.addEventListener('click', openPaintings)
element('#help').addEventListener('click', help)
element('#menu-sound').addEventListener('click', () => setSound(!sound))
element('#pause').addEventListener('click', pause)
element('#map').addEventListener('click', openChart)
element('#chart-button').addEventListener('click', openChart)
dialog.addEventListener('cancel', event => {
  event.preventDefault()
  if (modal === 'pause' || modal === 'chart') resume()
  if (modal === 'help' || modal === 'logbook' || modal === 'hangar' || modal === 'atlas' || modal === 'painting' || modal === 'world-record') closeDialog()
})
function keyCode(event: KeyboardEvent) {
  return event.code || fallbackCodes[event.key?.toLowerCase()] || event.key
}

window.addEventListener('keydown', event => {
  const code = keyCode(event)
  if (event.altKey || event.ctrlKey || event.metaKey) return
  if (flightKeys.has(code) && flying()) {
    event.preventDefault()
    scene.keys.add(code)
  }
  if (event.repeat) return
  if (code === 'Escape' && flying()) { event.preventDefault(); pause() }
  if (code === 'KeyM' && (flying() || modal === 'chart')) {
    event.preventDefault()
    if (modal === 'chart') resume()
    else openChart()
  }
})
window.addEventListener('keyup', event => { scene.keys.delete(keyCode(event)) })
window.addEventListener('blur', () => { if (flying()) pause(); else clearInput() })
document.addEventListener('visibilitychange', () => { if (document.hidden && flying()) pause() })

if (import.meta.env.DEV && new URLSearchParams(location.search).has('diagnostics')) {
  Object.defineProperty(window, 'flightDiagnostics', { value: () => ({
    mode: scene.mode, x: scene.plane.x, y: scene.plane.y, heading: scene.plane.heading,
    yaw: scene.plane.yaw, speed: scene.plane.speed, airtime: scene.plane.airtime,
    recorded: [...scene.journey.recorded], target: scene.journey.target(scene.plane),
    plan: scene.journey.plan.id, airframe: scene.plane.airframe, exploring: scene.journey.exploring,
    landing: scene.journey.landing, missedLanding: scene.journey.missedLanding,
    escort: scene.journey.escort ? {
      phase: scene.journey.escort.phase, matched: scene.journey.escort.matched, matching: scene.journey.escort.matching,
      ferry: scene.journey.escort.ferry, lead: scene.journey.escort.lead,
    } : undefined,
    river: scene.journey.river ? {
      crossed: scene.journey.river.crossed, missed: scene.journey.river.missed,
      alleyEntry: ALLEY_ENTRY,
      alleyProgress: scene.journey.river.alleyProgress, route: scene.journey.river.route,
      revealTime: scene.journey.river.revealTime, heardBell: scene.journey.river.heardBell,
      foundLantern: scene.journey.river.foundLantern, lantern: scene.journey.river.lantern,
      zoom: scene.cameras.main.zoom, weather: scene.weather,
    } : undefined,
    survey: scene.journey.survey ? {
      measured: [...scene.journey.survey.measured], ready: scene.journey.survey.ready,
      wind: scene.airCurrent, vx: scene.plane.vx, vy: scene.plane.vy,
      lookAheadY: coastLine(scene.plane.x - 160),
    } : undefined,
    glide: scene.journey.glide ? {
      height: scene.journey.glide.height, reached: scene.journey.glide.reached,
      lift: scene.journey.glide.lift, powered: scene.journey.glide.powered, assist: scene.journey.glide.assist,
    } : undefined,
    view: { zoom: scene.cameras.main.zoom, width: scene.cameras.main.width / scene.cameras.main.zoom, height: scene.cameras.main.height / scene.cameras.main.zoom },
    painting: scene.paintingTour ? { visited: [...scene.paintingTour.seen] } : undefined,
    fps: game.loop.actualFps, world: flightBounds(scene.journey.plan.id),
  }) })
}
