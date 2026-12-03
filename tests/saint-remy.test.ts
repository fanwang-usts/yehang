import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { SAINT_REMY_BOUNDS, SAINT_REMY_PLACES } from '../src/saint-remy.ts'
import { flightBounds, isWorldFlightId, Journey, SAINT_REMY, WORLD_FLIGHT_IDS } from '../src/route.ts'

test('Saint-Rémy belongs to the world itinerary and its waypoints are inside the authored map', () => {
  assert.ok(isWorldFlightId(SAINT_REMY.id))
  assert.equal(WORLD_FLIGHT_IDS.length, 5)
  assert.equal(flightBounds(SAINT_REMY.id), SAINT_REMY_BOUNDS)
  const tour = new Journey(SAINT_REMY)
  assert.equal(tour.returning, false)
  assert.ok(tour.target(SAINT_REMY.start))
  assert.ok(SAINT_REMY_PLACES.every(p => p.x > p.radius && p.x + p.radius < SAINT_REMY_BOUNDS.width && p.y > p.radius && p.y + p.radius < SAINT_REMY_BOUNDS.height))
})

test('the three landmarks can be recorded in any order, count once, and complete the route', () => {
  const flight = new Journey(SAINT_REMY)
  assert.equal(flight.step(SAINT_REMY.start, .1), undefined)
  assert.equal(flight.step(SAINT_REMY_PLACES[2], .1)?.id, 'old-town')
  assert.equal(flight.step(SAINT_REMY_PLACES[2], .1), undefined)
  assert.equal(flight.finished, false)
  for (const p of SAINT_REMY_PLACES.slice(0, 2)) assert.equal(flight.step(p, .1)?.id, p.id)
  assert.equal(flight.saintRemy?.seen.size, 3)
  assert.ok(flight.finished)
  assert.equal(flight.target(SAINT_REMY.start), undefined)
})
