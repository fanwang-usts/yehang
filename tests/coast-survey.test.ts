import assert from 'node:assert/strict'
import { test } from 'node:test'
import { coastalWind, SHELTER, SURVEY_REQUIRED, SURVEY_STRIPS, SURVEY_WIDTH, CoastSurvey } from '../src/coast-survey.ts'
import { Aircraft } from '../src/flight.ts'
import { Journey, VIK } from '../src/route.ts'

test('a survey strip counts once at the interpolated crossing, in either direction', () => {
  const strip = SURVEY_STRIPS[0]
  const survey = new CoastSurvey()
  survey.step({ x: strip.x + 40, y: strip.y - SURVEY_WIDTH - 5 })
  survey.step({ x: strip.x - 40, y: strip.y + SURVEY_WIDTH + 5 })
  assert.deepEqual([...survey.measured], [0])
  survey.step({ x: strip.x + 40, y: strip.y })
  assert.deepEqual([...survey.measured], [0])

  const reverse = new CoastSurvey()
  reverse.step({ x: strip.x - 1, y: strip.y })
  reverse.step({ x: strip.x + 1, y: strip.y })
  assert.deepEqual([...reverse.measured], [0])
})

test('out-of-track strips and arriving at the shelter early do not complete the flight', () => {
  const survey = new CoastSurvey()
  const strip = SURVEY_STRIPS[0]
  survey.step({ x: strip.x + 30, y: strip.y + SURVEY_WIDTH + 2 })
  survey.step({ x: strip.x - 30, y: strip.y + SURVEY_WIDTH + 2 })
  assert.equal(survey.measured.size, 0)
  assert.equal(survey.step(SHELTER), undefined)
  assert.equal(survey.finished, false)
})

test('ten different strips are enough, but finishing requires entering the lee', () => {
  const journey = new Journey(VIK)
  const survey = journey.survey!
  for (const { x, y } of SURVEY_STRIPS.slice(0, SURVEY_REQUIRED)) {
    journey.step({ x: x + 18, y }, 0.05)
    journey.step({ x: x - 18, y }, 0.05)
  }
  assert.equal(survey.measured.size, SURVEY_REQUIRED)
  assert.equal(journey.finished, false)
  assert.equal(journey.target(VIK.start), SHELTER)
  assert.equal(journey.step(SHELTER, 0.05), SHELTER)
  assert.equal(journey.finished, true)
})

test('open-water wind moves the aircraft and the cape shelters it', () => {
  const exposed = coastalWind(VIK.start, 0)
  const sheltered = coastalWind(SHELTER, 0)
  assert.ok(exposed.y < -35)
  assert.ok(Math.hypot(sheltered.x, sheltered.y) < Math.hypot(exposed.x, exposed.y) / 3)

  const flown = new Aircraft(VIK.start, VIK.airframe)
  const calm = new Aircraft(VIK.start, VIK.airframe)
  for (let i = 0; i < 45; i++) {
    flown.step(1 / 60, { turn: 0, throttle: 0 }, 0, exposed)
    calm.step(1 / 60, { turn: 0, throttle: 0 })
  }
  assert.equal(flown.heading, calm.heading)
  assert.ok(flown.y < calm.y - 19)
})
