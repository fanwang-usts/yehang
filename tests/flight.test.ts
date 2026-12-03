import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Aircraft, AIRSPACE_MARGIN, CRUISE, MAX_SPEED, MIN_SPEED } from '../src/flight.ts'
import { APPROACH, BUOYS, flightBounds, FLIGHTS, HOLD_SECONDS, HOME, Journey, RIDGE_EXIT, RUNWAY, SOUTH_BEND, STATIONS, WALVIS, WORLD } from '../src/route.ts'

const step = 1 / 60

test('starts moving, accelerates and brakes smoothly toward bounded speeds', () => {
  const plane = new Aircraft()
  const initialY = plane.y
  plane.step(step, { turn: 0, throttle: 1 })
  assert.ok(plane.y < initialY)
  assert.ok(plane.speed > CRUISE && plane.speed < MAX_SPEED)
  for (let i = 0; i < 240; i++) plane.step(step, { turn: 1, throttle: 1 })
  assert.ok(plane.speed > MAX_SPEED - 1 && plane.speed <= MAX_SPEED)
  for (let i = 0; i < 240; i++) plane.step(step, { turn: -1, throttle: -1 })
  assert.ok(plane.speed >= MIN_SPEED && plane.speed < MIN_SPEED + 1)
})

test('heading follows turn input with inertia and settles after release', () => {
  const plane = new Aircraft()
  const start = plane.heading
  for (let i = 0; i < 24; i++) plane.step(step, { turn: 1, throttle: 0 })
  assert.ok(plane.heading > start && plane.bank > 0)
  const release = plane.heading
  plane.step(step, { turn: 0, throttle: 0 })
  assert.ok(plane.heading > release)
  for (let i = 0; i < 90; i++) plane.step(step, { turn: 0, throttle: 0 })
  assert.ok(Math.abs(plane.yaw) < 0.01)
})

test('the floatplane banks more gradually and the taildragger can fly the slowest approach', () => {
  const start = FLIGHTS[0].start
  const floatplane = new Aircraft(start, 'petrel')
  const taildragger = new Aircraft(start, 'skylark')
  for (let i = 0; i < 42; i++) {
    floatplane.step(step, { turn: 1, throttle: -1 })
    taildragger.step(step, { turn: 1, throttle: -1 })
  }
  assert.ok(taildragger.heading > floatplane.heading + 0.25)
  assert.ok(taildragger.speed < floatplane.speed - 15)
})

test('an outbound aircraft banks back at the world edge', () => {
  const plane = new Aircraft()
  plane.x = WORLD.width - AIRSPACE_MARGIN - 80
  plane.heading = 0
  plane.vx = CRUISE
  for (let i = 0; i < 240; i++) {
    plane.step(step, { turn: 0, throttle: 1 })
    assert.ok(plane.x <= WORLD.width - AIRSPACE_MARGIN)
  }
  assert.ok(plane.x < WORLD.width - AIRSPACE_MARGIN - 160)
})

test('Walvis aircraft can cross the original east edge and turn back at the expanded edge', () => {
  const bounds = flightBounds(WALVIS.id)
  const plane = new Aircraft({ x: WORLD.width - 170, y: 1200, heading: 0 }, WALVIS.airframe, bounds)
  for (let i = 0; i < 180; i++) plane.step(step, { turn: 0, throttle: 1 })
  assert.ok(plane.x > WORLD.width && !plane.edge)
  plane.x = bounds.width - AIRSPACE_MARGIN - 80
  for (let i = 0; i < 240; i++) {
    plane.step(step, { turn: 0, throttle: 1 })
    assert.ok(plane.x <= bounds.width - AIRSPACE_MARGIN)
  }
  assert.ok(plane.x < bounds.width - AIRSPACE_MARGIN - 160)
})

test('stations can be recorded out of order, once each, then return completes exactly once', () => {
  const route = new Journey()
  assert.equal(route.step(HOME, 1), undefined)
  const last = STATIONS[2]
  route.step(last, HOLD_SECONDS / 2)
  route.step(HOME, 0.1)
  assert.equal(route.step(last, HOLD_SECONDS / 2), undefined)
  assert.equal(route.step(last, HOLD_SECONDS / 2), last)
  assert.equal(route.step(last, 1), undefined)
  for (const site of [STATIONS[0], STATIONS[1]]) assert.equal(route.step(site, HOLD_SECONDS), site)
  assert.equal(route.target(last), HOME)
  assert.equal(route.step(HOME, HOLD_SECONDS), HOME)
  const elapsed = route.elapsed
  assert.equal(route.step(HOME, 3), undefined)
  assert.equal(route.elapsed, elapsed)
  assert.equal(route.recorded.size, 3)
  assert.equal(route.finished, true)
})

test('rain route only receives the next buoy and requires a return to Whitebank', () => {
  const route = new Journey(FLIGHTS[1])
  assert.equal(route.target(BUOYS[2]), BUOYS[0])
  assert.equal(route.step(BUOYS[2], HOLD_SECONDS), undefined)
  for (const buoy of BUOYS) assert.equal(route.step(buoy, HOLD_SECONDS), buoy)
  assert.equal(route.target(BUOYS[2]), HOME)
  assert.equal(route.step(HOME, HOLD_SECONDS), HOME)
})

test('landing requires a northbound, slow, centered runway crossing and allows a retry', () => {
  const route = new Journey(FLIGHTS[2])
  const above = (along: number, cross = 0, heading = RUNWAY.heading, speed = 85) => ({
    x: RUNWAY.x - Math.cos(RUNWAY.heading) * along - Math.sin(RUNWAY.heading) * cross,
    y: RUNWAY.y - Math.sin(RUNWAY.heading) * along + Math.cos(RUNWAY.heading) * cross,
    heading, speed,
  })
  route.step(RIDGE_EXIT, HOLD_SECONDS)
  route.step(SOUTH_BEND, HOLD_SECONDS)
  route.step(APPROACH, HOLD_SECONDS)
  assert.equal(route.step(above(80), step), undefined)
  for (const bad of [above(90, 30), above(90, 0, 0), above(90, 0, RUNWAY.heading, 122)]) {
    route.step(above(340), step)
    assert.equal(route.missedLanding, false)
    assert.equal(route.step(bad, step), undefined)
    assert.equal(route.missedLanding, true)
  }
  route.step(above(340), step)
  assert.equal(route.step(above(90), step), HOME)
  assert.equal(route.finished, true)
})
