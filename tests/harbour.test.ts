import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ESCORT_RANGE, ESCORT_SECONDS, FERRY_SPEED, HarbourEscort } from '../src/harbour.ts'
import { Aircraft } from '../src/flight.ts'
import { Journey, SYDNEY } from '../src/route.ts'

const dt = 0.05

function sameCourse(escort: HarbourEscort) {
  return { ...escort.ferry, speed: FERRY_SPEED }
}

test('escort time only counts at a compatible range, speed and heading', () => {
  const escort = new HarbourEscort()
  const plane = sameCourse(escort)
  escort.step({ ...plane, x: plane.x + ESCORT_RANGE + 1 }, dt)
  escort.step({ ...sameCourse(escort), speed: FERRY_SPEED + 75 }, dt)
  escort.step({ ...sameCourse(escort), heading: escort.ferry.heading + Math.PI }, dt)
  assert.equal(escort.matched, 0)
  escort.step(sameCourse(escort), dt)
  assert.equal(escort.matching, true)
  assert.equal(escort.matched, dt)
  escort.step({ ...sameCourse(escort), speed: FERRY_SPEED + 75 }, dt)
  assert.equal(escort.matching, false)
  assert.equal(escort.matched, dt)
})

test('an unescorted ferry stays in the harbour loop and can be rejoined for a full arrival', () => {
  const journey = new Journey(SYDNEY)
  const escort = journey.escort!
  const lost = { x: 3020, y: 240, heading: 0, speed: 80 }
  const start = escort.ferry
  for (let i = 0; i < 1260; i++) journey.step(lost, dt)
  assert.equal(escort.phase, 'escort')
  assert.equal(escort.matched, 0)
  assert.notDeepEqual(escort.ferry, start)
  assert.equal(journey.finished, false)

  for (let i = 0; i < 1800 && !journey.finished; i++) journey.step(sameCourse(escort), dt)
  assert.equal(escort.matched, ESCORT_SECONDS)
  assert.equal(escort.phase, 'arrived')
  assert.equal(escort.speed, 0)
  assert.equal(journey.finished, true)
  assert.equal(journey.target(escort.ferry), undefined)
})

test('qualifying escort time without the aircraft at the harbour turn does not dock the ferry', () => {
  const escort = new HarbourEscort()
  for (let i = 0; i < 200; i++) escort.step(sameCourse(escort), dt)
  assert.equal(escort.matched, ESCORT_SECONDS)
  for (let i = 0; i < 700; i++) escort.step({ x: 3020, y: 240, heading: 0, speed: 80 }, dt)
  assert.equal(escort.phase, 'escort')
})

test('letting the seaplane cruise without controlling the throttle does not advance the escort', () => {
  const plane = new Aircraft(SYDNEY.start, SYDNEY.airframe)
  const journey = new Journey(SYDNEY)
  for (let i = 0; i < 720; i++) {
    plane.step(dt, { turn: 0, throttle: 0 })
    journey.step(plane, dt)
  }
  assert.equal(journey.escort?.matched, 0)
  assert.equal(journey.finished, false)
})
