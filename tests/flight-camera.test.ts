import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flightAircraftScale, flightCameraBounds, flightCameraZoom } from '../src/flight-camera.ts'
import { flightBounds, FLIGHTS, STARRY_NIGHT, SYDNEY, KYOTO, VIK, WALVIS, isWorldFlightId } from '../src/route.ts'

const desktop = { width: 1440, height: 900 }
const mobile = { width: 390, height: 844 }
const displays = [desktop, mobile, { width: 3440, height: 1440 }, { width: 450, height: 1350 }]
const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, actual + ' != ' + expected)
const plans = [...FLIGHTS, SYDNEY, KYOTO, VIK, WALVIS, STARRY_NIGHT]

test('all eight maps show twice the previous width and height across displays', () => {
  for (const plan of plans) {
    const world = flightBounds(plan.id)
    const framing = plan.id === 'kyoto' ? 'kyoto' : isWorldFlightId(plan.id) || plan.id === 'starry-night' ? 'world' : 'coast'
    const beats = plan.id === 'kyoto' ? [1, 1.21, 0.85] : [plan.id === 'starry-night' ? 0.89 : 1]
    for (const view of displays) {
      const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
      const base = framing === 'coast' ? clamp(view.width / 1250, 0.69, 1.13)
        : clamp(view.width / (framing === 'kyoto' ? 1770 : 1550), 0.64, 0.96)
      for (const cinematic of beats) {
        const old = Math.max(view.width / world.width, view.height / world.height, base * 0.82 * cinematic)
        const zoom = flightCameraZoom(view, world, framing, cinematic)
        near((view.width / zoom) / (view.width / old), 2)
        near((view.height / zoom) / (view.height / old), 2)
      }
    }
  }
})

test('camera-only padding covers both axes, even when a display previously showed the whole map', () => {
  for (const plan of plans) {
    const world = flightBounds(plan.id)
    for (const view of displays) {
      const zoom = flightCameraZoom(view, world, 'world')
      const camera = flightCameraBounds(view, world, zoom)
      assert.ok(camera.width >= view.width / zoom && camera.height >= view.height / zoom)
      near(camera.width + camera.x * 2, world.width)
      near(camera.height + camera.y * 2, world.height)
      assert.ok(camera.x >= -world.width / 2 - 1 && camera.y >= -world.height / 2 - 1)
    }
  }
  const world = flightBounds('coast')
  const zoom = flightCameraZoom(desktop, world, 'coast')
  assert.deepEqual(flightCameraBounds(desktop, world, zoom), { x: 0, y: 0, ...world })
})

test('plane stays reduced at ordinary zoom but has a screen-size floor', () => {
  near(flightAircraftScale(0.5), 1)
  near(flightAircraftScale(0.2) * 60 * 0.2, 19)
})
