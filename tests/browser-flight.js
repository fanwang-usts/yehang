// Paste into the Console on the development URL with ?diagnostics.
// It steers through the normal keyboard handlers and reads only flight telemetry.
(() => {
  const read = window.flightDiagnostics
  if (!read || read().mode !== 'flight') throw new Error('Start a fresh flight on the diagnostics URL first.')
  const report = { state: 'running', visits: [], fps: [], finalApproach: [], escort: [], river: [], survey: [], glide: [], lostEscort: false, rejoinedEscort: false, missedBridge: false, recoveredBridge: false }
  let divertAt
  let returnUpstream = false
  let returnSide = 1
  window.browserFlightResult = report
  const held = new Set()
  const set = (code, down) => {
    if (held.has(code) === down) return
    if (down) held.add(code)
    else held.delete(code)
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }))
  }
  const finish = (state, detail) => {
    clearInterval(loop)
    for (const code of held) set(code, false)
    report.state = state
    report.detail = detail
    report.flight = read()
  }
  const started = performance.now()
  let lastSample = started
  const loop = setInterval(() => {
    const state = read()
    if (state.recorded.length > report.visits.length) report.visits = [...state.recorded]
    if (performance.now() - lastSample >= 1000) {
      report.fps.push(Math.round(state.fps))
      if (state.landing) report.finalApproach.push([Math.round(state.x), Math.round(state.y), state.heading.toFixed(2), state.target?.id, state.missedLanding])
      if (state.escort) report.escort.push({ seconds: Math.round(state.airtime), phase: state.escort.phase, matching: state.escort.matching, matched: Number(state.escort.matched.toFixed(1)) })
      if (state.river) report.river.push({ seconds: Math.round(state.airtime), ...state.river })
      if (state.glide) report.glide.push({ seconds: Math.round(state.airtime), height: Math.round(state.glide.height), reached: state.glide.reached, powered: state.glide.powered })
      if (state.survey) {
        const { measured, vx, vy, wind } = state.survey
        const delta = Math.atan2(vy, vx) - state.heading
        report.survey.push({ seconds: Math.round(state.airtime), measured: measured.length,
          gust: Math.round(Math.hypot(wind?.x ?? 0, wind?.y ?? 0)),
          drift: Math.round(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) * 180 / Math.PI) })
      }
      lastSample = performance.now()
    }
    if (state.mode === 'arrival') return finish('passed', document.querySelector('#dialog-title')?.textContent)
    if (state.mode === 'rollout' || state.mode === 'pause') {
      for (const code of held) set(code, false)
      return
    }
    if (state.mode !== 'flight') return finish('stopped', state.mode)
    if (performance.now() - started > 105000) return finish('timed out', state.target)
    const target = state.target
    if (state.glide) {
      const delta = Math.atan2(target.y - state.y, target.x - state.x) - state.heading
      const error = Math.atan2(Math.sin(delta), Math.cos(delta)) - state.yaw * 0.34
      const earlyPower = window.browserFlightGlidePower && state.airtime < 2.4
      const shouldClimb = state.glide.height < 28 && state.glide.lift < 0.12 && Math.hypot(target.x - state.x, target.y - state.y) > 390
      set('ArrowRight', error > 0.095)
      set('ArrowLeft', error < -0.095)
      set('ArrowUp', !!earlyPower || shouldClimb)
      set('ArrowDown', !earlyPower && !shouldClimb && (Math.abs(error) > 0.72 || state.glide.lift > 0.28))
      return
    }
    if (state.survey) {
      const { wind, lookAheadY, ready } = state.survey
      const aim = ready ? target : state.x > 880 ? { x: state.x - 160, y: lookAheadY } : target
      const course = Math.atan2(aim.y - state.y, aim.x - state.x)
      const crosswind = -(wind?.x ?? 0) * Math.sin(course) + (wind?.y ?? 0) * Math.cos(course)
      const correction = Math.asin(Math.max(-0.8, Math.min(0.8, crosswind * 0.88 / state.speed)))
      const delta = course - correction - state.heading
      const error = Math.atan2(Math.sin(delta), Math.cos(delta)) - state.yaw * 0.34
      set('ArrowLeft', error < -0.10)
      set('ArrowRight', error > 0.10)
      set('ArrowUp', false)
      set('ArrowDown', Math.abs(error) > 0.72)
      return
    }
    if (state.river) {
      const { crossed, missed, route, alleyProgress, alleyEntry } = state.river
      const useAlley = window.browserFlightKyotoAlley && crossed >= 1 && !alleyProgress
      const waypoint = useAlley ? alleyEntry : target
      if (missed && !report.missedBridge) {
        report.missedBridge = true
        returnUpstream = true
        returnSide = state.x < target.x ? -1 : 1
      }
      if (returnUpstream && state.y < target.y - 230) returnUpstream = false
      if (report.missedBridge && crossed >= 2) report.recoveredBridge = true
      const divert = window.browserFlightMissBridge && crossed === 1 && !report.missedBridge
      const aimX = waypoint.x + (returnUpstream ? 200 * returnSide : divert ? target.radius + 185 : 0)
      const aimY = waypoint.y + (returnUpstream ? -330 : route || useAlley || alleyProgress ? 0 : 80)
      const bearing = Math.atan2(aimY - state.y, aimX - state.x) - state.heading
      const error = Math.atan2(Math.sin(bearing), Math.cos(bearing)) - state.yaw * 0.34
      set('ArrowLeft', error < -0.095)
      set('ArrowRight', error > 0.095)
      set('ArrowUp', false)
      set('ArrowDown', Math.abs(error) > 0.48)
      return
    }
    if (state.escort) {
      const { ferry, lead, phase } = state.escort
      const forward = [Math.cos(ferry.heading), Math.sin(ferry.heading)]
      const along = (state.x - ferry.x) * forward[0] + (state.y - ferry.y) * forward[1]
      const range = Math.hypot(state.x - ferry.x, state.y - ferry.y)
      if (window.browserFlightDropEscort && divertAt === undefined && state.escort.matched >= 2) divertAt = state.airtime
      if (divertAt !== undefined && range > 325) report.lostEscort = true
      if (divertAt !== undefined && state.airtime < divertAt + 4.3) {
        set('ArrowLeft', false)
        set('ArrowRight', state.airtime < divertAt + 0.96)
        set('ArrowUp', true)
        set('ArrowDown', false)
        return
      }
      if (report.lostEscort && state.escort.matching && phase === 'escort') report.rejoinedEscort = true
      const offset = phase === 'docking' ? 52 : 88
      const bearing = Math.atan2(lead.y + forward[0] * offset - state.y, lead.x - forward[1] * offset - state.x) - state.heading
      const error = Math.atan2(Math.sin(bearing), Math.cos(bearing)) - state.yaw * 0.38
      const targetSpeed = phase === 'docking' ? 73 : Math.min(158, Math.max(75, 90 - along * 0.42))
      set('ArrowLeft', error < -0.095)
      set('ArrowRight', error > 0.095)
      set('ArrowUp', phase === 'escort' && Math.abs(error) < 0.4 && range > 225 && targetSpeed > 138)
      set('ArrowDown', phase === 'docking' || Math.abs(error) > 0.75 || state.speed > targetSpeed + 1.5)
      return
    }
    let aim = target
    if (target.id === 'touchdown') {
      const dx = Math.cos(target.heading)
      const dy = Math.sin(target.heading)
      const distanceFromCenter = -(state.x - target.x) * dx - (state.y - target.y) * dy
      const lead = Math.max(0, distanceFromCenter - 145)
      aim = { x: target.x - dx * lead, y: target.y - dy * lead }
    }
    const bearing = Math.atan2(aim.y - state.y, aim.x - state.x) - state.heading
    const error = Math.atan2(Math.sin(bearing), Math.cos(bearing)) - state.yaw * 0.35
    const range = Math.hypot(state.x - target.x, state.y - target.y)
    const turn = range < 45 ? 0 : error
    const tolerance = target.id === 'touchdown' ? 0.065 : 0.13
    set('ArrowLeft', turn < -tolerance)
    set('ArrowRight', turn > tolerance)
    set('ArrowUp', target.id !== 'touchdown' && Math.abs(turn) < 0.24 && range > 420)
    set('ArrowDown', target.id === 'touchdown' || Math.abs(turn) > 0.67 || range < 160)
  }, 24)
  return 'Started browser circuit'
})()
