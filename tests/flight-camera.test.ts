import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flightCameraZoom } from '../src/flight-camera.ts'

const world = { width: 3200, height: 2400 }
const desktop = { width: 1440, height: 900 }
const mobile = { width: 390, height: 844 }
const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9)

test('gameplay zooms out by 18 percent on standard desktop and mobile', () => {
  near(flightCameraZoom(desktop, world, 'coast') / 1.13, 0.82)
  near(flightCameraZoom(desktop, world, 'world') / (1440 / 1550), 0.82)
  near(flightCameraZoom(mobile, world, 'coast') / 0.69, 0.82)
  near(flightCameraZoom(mobile, world, 'world') / 0.64, 0.82)
})

test('Kyoto retains the relative push-in and reveal', () => {
  const wide = flightCameraZoom(desktop, world, 'kyoto')
  near(flightCameraZoom(desktop, world, 'kyoto', 1.21) / wide, 1.21)
  near(flightCameraZoom(desktop, world, 'kyoto', 0.85) / wide, 0.85)
})

test('wide and tall screens stay within the real terrain dimensions', () => {
  near(flightCameraZoom({ width: 3440, height: 1440 }, world, 'world'), 3440 / 3200)
  near(flightCameraZoom({ width: 450, height: 1350 }, world, 'kyoto', 0.85), 1350 / 2400)
  const extendedMap = { width: 3200 * 2304 / 1448, height: 2400 }
  near(flightCameraZoom({ width: 3440, height: 1440 }, extendedMap, 'world'), 0.96 * 0.82)
})