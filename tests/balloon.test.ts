import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AIRSPACE_MARGIN, Aircraft } from '../src/flight.ts'
import { Balloon, BALLOON_MAX_HEIGHT, BALLOON_MIN_HEIGHT } from '../src/balloon.ts'

const start = { x: 1500, y: 1000, heading: 0 }
const advance = (balloon: Balloon, seconds: number, turn: number, throttle: number) => {
  for (let n = 0; n < seconds * 60; n++) balloon.step(1 / 60, { turn, throttle })
}

test('the gas balloon exposes Aircraft telemetry and drifts slower than a plane', () => {
  const balloon = new Balloon(start), aircraft = new Aircraft(start)
  advance(balloon, 2, 0, 0)
  assert.ok(balloon instanceof Aircraft)
  assert.ok(balloon.x > start.x + 80)
  assert.ok(balloon.speed < aircraft.speed * 0.7)
})

test('height responds to ascent and descent and stays in the playable band', () => {
  const balloon = new Balloon(start)
  advance(balloon, 12, 0, 1)
  assert.equal(balloon.height, BALLOON_MAX_HEIGHT)
  advance(balloon, 18, 0, -1)
  assert.equal(balloon.height, BALLOON_MIN_HEIGHT)
})

test('left and right gently bias the wind without banking', () => {
  const left = new Balloon(start), right = new Balloon(start)
  advance(left, 2, -1, 0)
  advance(right, 2, 1, 0)
  assert.ok(left.y < start.y && right.y > start.y)
  assert.equal(right.bank, 0)
})

test('edge assistance banks the drift inward without leaving the terrain', () => {
  const bounds = { width: 3200, height: 2400 }
  const balloon = new Balloon({ x: bounds.width - AIRSPACE_MARGIN - 5, y: 1200, heading: 0 }, bounds)
  for (let n = 0; n < 600; n++) {
    balloon.step(1 / 60, { turn: 1, throttle: 1 }, 1, { x: 400, y: 400 })
    assert.ok(balloon.x >= AIRSPACE_MARGIN && balloon.x <= bounds.width - AIRSPACE_MARGIN)
    assert.ok(balloon.y >= AIRSPACE_MARGIN && balloon.y <= bounds.height - AIRSPACE_MARGIN)
  }
  assert.ok(balloon.x < bounds.width - AIRSPACE_MARGIN - 50)
})