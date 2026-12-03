import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { PaintingTour, STARRY_BOUNDS, STARRY_PLACES, isPaintingFlightId } from '../src/painting-sky.ts'
import { flightBounds, isWorldFlightId, Journey, STARRY_NIGHT } from '../src/route.ts'

test('painting route has its own world and never counts as a geographical route', () => {
  assert.ok(isPaintingFlightId(STARRY_NIGHT.id))
  assert.equal(isWorldFlightId(STARRY_NIGHT.id), false)
  assert.equal(flightBounds(STARRY_NIGHT.id), STARRY_BOUNDS)
  const flight = new Journey(STARRY_NIGHT, true)
  assert.equal(flight.target(STARRY_NIGHT.start), undefined)
  assert.equal(flight.returning, false)
  assert.ok(STARRY_PLACES.every(p => p.x > p.radius && p.x + p.radius < STARRY_BOUNDS.width && p.y > p.radius && p.y + p.radius < STARRY_BOUNDS.height))
})

test('landmarks can be found in any order and are not awarded twice', () => {
  const tour = new PaintingTour()
  assert.equal(tour.visit(STARRY_NIGHT.start), undefined)
  assert.equal(tour.visit(STARRY_PLACES[2])?.id, 'moon')
  assert.equal(tour.visit(STARRY_PLACES[2]), undefined)
  for (const p of STARRY_PLACES.slice(0, 2)) assert.equal(tour.visit(p)?.id, p.id)
  assert.equal(tour.seen.size, 3)
  assert.equal(new PaintingTour().seen.size, 0)
})
