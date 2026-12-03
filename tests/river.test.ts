import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ALLEY_LIGHTS, KYOTO_EXITS, KYOTO_REVEAL_SECONDS, PAGODA, RIVER_BRIDGES, RiverFlight } from '../src/river-flight.ts'
import { Journey, KYOTO } from '../src/route.ts'

test('bridge progress checks the interpolated crossing of both reflected lights', () => {
  const flight = new RiverFlight()
  const first = RIVER_BRIDGES[0]
  flight.step({ x: first.x - first.radius - 25, y: first.y - 10 })
  assert.equal(flight.step({ x: first.x + first.radius + 25, y: first.y + 10 }), first)
  assert.equal(flight.crossed, 1)
  assert.equal(flight.target, RIVER_BRIDGES[1])
})

test('missing a bridge preserves progress and northbound return never counts as a crossing', () => {
  const flight = new RiverFlight()
  const first = RIVER_BRIDGES[0]
  const later = RIVER_BRIDGES[1]
  flight.step({ x: first.x + first.radius + 1, y: first.y - 70 })
  flight.step({ x: first.x + first.radius + 1, y: first.y + 10 })
  assert.equal(flight.missed, true)
  assert.equal(flight.crossed, 0)
  assert.equal(flight.step({ x: later.x, y: later.y + 10 }), undefined)
  flight.step({ x: first.x, y: first.y - 10 })
  assert.equal(flight.crossed, 0)
  assert.equal(flight.missed, true)
  flight.step({ x: first.x, y: first.y - 75 })
  assert.equal(flight.missed, false)
  assert.equal(flight.step({ x: first.x, y: first.y + 10 }), first)
})

test('river route waits for a forward-facing exit and finishes at the tower after the camera reveal', () => {
  const journey = new Journey(KYOTO)
  for (const bridge of RIVER_BRIDGES) {
    journey.step({ x: bridge.x, y: bridge.y - 20 }, 0.05)
    assert.equal(journey.step({ x: bridge.x, y: bridge.y + 20 }, 0.05), bridge)
  }
  assert.equal(journey.river?.route, 'river')
  assert.equal(journey.finished, false)
  const exit = KYOTO_EXITS.river
  assert.equal(journey.target(KYOTO.start), exit)
  journey.step({ ...exit, heading: Math.PI }, 0.05)
  assert.equal(journey.river?.revealTime, undefined)
  journey.step({ ...exit, heading: 0 }, 0.05)
  assert.equal(journey.river?.revealTime, 0)
  journey.step(PAGODA, 0.05)
  assert.equal(journey.finished, false)
  journey.step(PAGODA, KYOTO_REVEAL_SECONDS)
  assert.equal(journey.finished, true)
  assert.equal(journey.returning, false)
  assert.equal(journey.target(KYOTO.start), undefined)
})

test('alley lamps offer an independent route and the tower bell is optional', () => {
  const journey = new Journey(KYOTO)
  const first = RIVER_BRIDGES[0]
  journey.step({ ...first, y: first.y - 20 }, 0.05)
  journey.step({ ...first, y: first.y + 20 }, 0.05)
  journey.step(ALLEY_LIGHTS[1], 0.05)
  assert.equal(journey.river?.alleyProgress, 0)
  for (const lamp of ALLEY_LIGHTS) journey.step(lamp, 0.05)
  assert.equal(journey.river?.crossed, 1)
  assert.equal(journey.river?.route, 'alley')
  journey.step({ ...KYOTO_EXITS.alley, heading: 0 }, 0.05)
  assert.equal(journey.river?.revealTime, 0)
  journey.step({ x: PAGODA.x - 180, y: PAGODA.y - 165 }, KYOTO_REVEAL_SECONDS)
  assert.equal(journey.river?.heardBell, true)
  assert.equal(journey.finished, false)
  journey.step(PAGODA, 0.05)
  assert.equal(journey.finished, true)
})

test('the lantern keeps its discovery after the aircraft leaves the current', () => {
  const flight = new RiverFlight()
  const first = RIVER_BRIDGES[0]
  flight.step({ ...first, y: first.y - 20 })
  flight.step({ ...first, y: first.y + 20 })
  for (let i = 0; i < 30; i++) flight.step(flight.lantern, 0.05)
  assert.equal(flight.foundLantern, true)
  flight.step(ALLEY_LIGHTS[0], 0.05)
  assert.equal(flight.foundLantern, true)
})
