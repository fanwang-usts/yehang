import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DUNE_LIFTS, DuneGlide, LAGOON, liftAt, type DuneSite } from '../src/dune-glide.ts'
import { Journey, WALVIS } from '../src/route.ts'

test('sand ridge air lifts an unpowered glider and engine climb does not count', () => {
  const glide = new DuneGlide()
  const ridge = DUNE_LIFTS[0]
  assert.equal(liftAt(ridge, ridge), 1)
  assert.equal(liftAt(LAGOON, ridge), 0)
  glide.step(ridge, 0.4, true)
  assert.equal(glide.reached, 0)
  assert.equal(glide.borrowed, 0)
  const height = glide.height
  assert.equal(glide.step(ridge, 0.44, false), ridge)
  assert.equal(glide.reached, 1)
  assert.ok(glide.height > height)
})

test('at low height the safety engine climbs and returns to glide automatically', () => {
  const glide = new DuneGlide()
  const away = WALVIS.start
  for (let i = 0; i < 195 && !glide.assist; i++) glide.step(away, 0.05, glide.powerFor(0))
  assert.equal(glide.assist, true)
  assert.equal(glide.powerFor(0), true)
  for (let i = 0; i < 60 && glide.assist; i++) glide.step(away, 0.05, glide.powerFor(0))
  assert.equal(glide.assist, false)
  assert.ok(glide.height >= 32)
  assert.equal(glide.powerFor(0), false)
})

test('both ridges must be flown, then the lagoon accepts only a sustained glide', () => {
  const journey = new Journey(WALVIS)
  let site: DuneSite | undefined
  journey.step(LAGOON, 0.05, false)
  assert.equal(journey.finished, false)
  for (const ridge of DUNE_LIFTS) {
    for (let i = 0; i < 10; i++) journey.step(ridge, 0.05, false)
  }
  assert.equal(journey.glide?.reached, 2)
  assert.equal(journey.target(WALVIS.start), LAGOON)
  journey.step(LAGOON, 0.05, true)
  assert.equal(journey.finished, false)
  for (let i = 0; i < 30 && !journey.finished; i++) {
    const result = journey.step(LAGOON, 0.05, false)
    if (result?.id === 'lagoon') site = result
  }
  assert.equal(site, LAGOON)
  assert.equal(journey.finished, true)
  assert.equal(journey.target(WALVIS.start), undefined)
})
