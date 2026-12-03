import type Phaser from 'phaser'
import { seededRandom } from './art.ts'
import { clamp } from './route.ts'

type Pen = Phaser.GameObjects.Graphics

// Water coordinates follow the map paintings at a reference size of 900 × 675.
const random = seededRandom(2835)
const reflections = [
  // Center, horizontal and vertical spread, number of highlights, and warmth.
  [130, 277, 51, 57, 25, 1],
  [249, 192, 104, 32, 31, 0],
  [428, 117, 44, 25, 18, 0],
  [571, 139, 76, 30, 30, 1],
  [720, 129, 55, 33, 17, 0],
  [806, 278, 83, 64, 43, 1],
  [786, 401, 96, 61, 51, 1],
  [514, 307, 220, 92, 72, 0],
  [577, 478, 157, 40, 38, 0],
  [342, 472, 98, 44, 30, 1],
].flatMap(([cx, cy, rx, ry, count, warm]) => Array.from({ length: count }, () => {
  const angle = random() * Math.PI * 2
  const radius = Math.sqrt(random())
  return {
    x: cx + Math.cos(angle) * rx * radius,
    y: cy + Math.sin(angle) * ry * radius,
    length: 1.1 + random() ** 2 * (warm ? 6.8 : 7.5),
    phase: random() * Math.PI * 2,
    speed: 1.4 + random() * 2.3,
    color: warm ? 0xffdda1 : 0x9ad9dd,
    strength: warm ? 0.61 : 0.33,
  }
}))

export function drawHarbourShimmer(pen: Pen, time: number) {
  for (const { x, y, length, phase, speed, color, strength } of reflections) {
    const flicker = Math.max(0, Math.sin(time * speed + phase)) ** 2
    if (flicker < 0.08) continue
    const drift = Math.sin(time * 0.8 + phase)
    const left = x + drift * 2.1
    const top = y + drift * 1.4
    const width = length * (0.4 + flicker * 0.6)
    const slope = width * 0.13
    pen.fillStyle(color, flicker * strength)
    pen.fillPoints([
      { x: left, y: top },
      { x: left + width * 0.26, y: top - slope * 0.26 - 0.31 },
      { x: left + width * 0.62, y: top - slope * 0.62 - 0.43 },
      { x: left + width, y: top - slope },
      { x: left + width * 0.57, y: top - slope * 0.57 + 0.36 },
      { x: left + width * 0.28, y: top - slope * 0.28 + 0.25 },
    ], true)
  }
}

// Each pair gives the position along the shore and the water's edge there.
// The sea lies below Vík's profile and to the left of Walvis Bay's profile.
const shorelines = {
  vik: [
    [214, 302], [246, 278], [290, 257], [340, 239], [390, 226], [444, 212],
    [501, 203], [558, 191], [618, 182], [680, 183], [735, 185], [798, 186],
    [852, 193], [899, 201],
  ],
  walvis: [
    [79, 161], [96, 200], [116, 214], [137, 216], [160, 204], [182, 181],
    [205, 155], [229, 148], [252, 160], [276, 186], [301, 227], [326, 265],
    [350, 284], [376, 296], [399, 280], [423, 248], [446, 212], [468, 171],
    [492, 130], [508, 65], [525, 105], [548, 127], [574, 166], [600, 203],
    [626, 252], [651, 298], [674, 329],
  ],
}

function makeFoamSegments(profile: number[][], spacing: number, length: number, rows: number, seed: number) {
  const next = seededRandom(seed)
  return Array.from({ length: rows }, () => {
    const segments = []
    const end = profile[profile.length - 1][0]
    for (let start = profile[0][0] - next() * spacing; start < end; start += spacing * (0.62 + next() * 0.72)) {
      const size = length * (0.26 + next() * 0.74)
      let edge = 0
      const points = []
      const first = Math.max(start, profile[0][0])
      const last = Math.min(start + size, end)
      const steps = Math.ceil((last - first) / 2)
      if (steps < 1) continue
      for (let step = 0; step <= steps; step++) {
        const along = first + (last - first) * step / steps
        while (edge < profile.length - 2 && along > profile[edge + 1][0]) edge++
        const [a, from] = profile[edge]
        const [b, to] = profile[edge + 1]
        const progress = clamp((along - start) / size, 0, 1)
        const taper = Math.sin(Math.PI * progress) ** 0.8
        points.push({ along, edge: from + (to - from) * (along - a) / (b - a), taper, texture: next() })
      }
      segments.push({ points, phase: next() * Math.PI * 2, opacity: 0.48 + next() * 0.52 })
    }
    return segments
  })
}

const waves = {
  vik: { rows: makeFoamSegments(shorelines.vik, 23, 39, 4, 327), speed: 0.31, reach: 174, near: 14, color: 0xe8e3d7 },
  walvis: { rows: makeFoamSegments(shorelines.walvis, 21, 32, 3, 801), speed: 0.23, reach: 106, near: 8, color: 0xd3e5df },
}

export function drawSeaWaves(pen: Pen, coast: keyof typeof waves, time: number) {
  const vik = coast === 'vik'
  const { rows, speed, reach, near, color } = waves[coast]
  rows.forEach((segments, row) => {
    const cycle = (time * speed + row / rows.length) % 1
    const distance = near + reach * (1 - cycle) ** 1.28
    const fade = Math.sin(Math.PI * cycle) ** 0.9
    const crest = clamp((cycle - 0.26) * 1.55, 0, 1)
    for (const { points, opacity, phase } of segments) {
      const shoreSide = []
      const seaSide = []
      const alpha = fade * opacity * (0.19 + crest * 0.44)
      for (const { along, edge, taper, texture } of points) {
        const ripple = Math.sin(along * 0.052 + row * 1.5) * (vik ? 4 : 2.4)
          + Math.sin(along * 0.25 + phase + time * 1.8) * (vik ? 1.1 : 0.65)
        const across = edge + (vik ? 1 : -1) * (distance + ripple)
        // Leave the two sea stacks clear as the crests pass the rocks.
        if (vik && along > 721 && along < 790 && across < 278) continue
        const thickness = taper * (0.28 + texture * 0.55) * (0.48 + crest * (vik ? 2.1 : 1.5))
        const spray = thickness * (1.6 + texture)
        if (crest > 0.25 && texture > 0.65 && taper > 0.3) {
          pen.fillStyle(color, alpha * (0.25 + texture * 0.4))
          if (vik) pen.fillEllipse(along, across + spray, 1.6, 0.6, 5)
          else pen.fillEllipse(across - spray, along, 0.55, 1.25, 5)
        }
        shoreSide.push(vik ? { x: along, y: across - thickness * 0.3 } : { x: across + thickness * 0.3, y: along })
        seaSide.push(vik ? { x: along, y: across + thickness } : { x: across - thickness, y: along })
      }
      if (shoreSide.length < 2) continue
      pen.fillStyle(color, alpha)
      pen.fillPoints(shoreSide.concat(seaSide.reverse()), true)
    }
  })
}
