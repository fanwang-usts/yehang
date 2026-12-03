import type { PaintingFlightId } from './painting-sky.ts'
import type { FlightPlan, WorldFlightId } from './route.ts'

export type Scenery = Exclude<FlightPlan['id'], WorldFlightId | PaintingFlightId>

export const SCENERY = {
  coast: { sea: ['#0a1728', '#112c46', '#102234'], land: ['#253b48', '#1a2c3e', '#192738'],
    shore: [ '#5c94aa0c', '#5c94aa13', '#68a4bc23', '#9fc3c954' ], wave: ['#89adc2', '#5685a6'] },
  rain: { sea: ['#11252c', '#20383d', '#182d34'], land: ['#2c3e3f', '#253538', '#182a2c'],
    shore: [ '#7ab0aa0b', '#7ab0aa17', '#8cbab345', '#b5d0c25c' ], wave: ['#a9c4bd', '#709b9e'] },
  dawn: { sea: ['#362c46', '#4e435b', '#665764'], land: ['#555760', '#504754', '#493f4d'],
    shore: [ '#e0aca00d', '#ead4ac17', '#e6b69f35', '#f8cba56c' ], wave: ['#f8cdab', '#cea5a2'] },
} as const

export const STORM_REEFS = 'M 408 886 Q 470 776 543 751 Q 578 755 562 791 Q 534 845 454 923 Q 388 964 408 886 Z M 585 718 Q 613 632 678 608 Q 713 619 698 667 Q 665 725 610 754 Q 577 754 585 718 Z M 971 1114 Q 1006 1039 1040 1058 Q 1079 1074 1052 1130 Q 1014 1186 982 1173 Q 960 1156 971 1114 Z M 1498 1971 Q 1458 1943 1510 1896 Q 1549 1857 1587 1904 Q 1609 1950 1567 1980 Q 1532 2004 1498 1971 Z'

export const DAWN_MARSH = 'M 1904 1408 Q 1935 1359 2008 1350 Q 2129 1283 2175 1367 Q 2239 1451 2141 1510 Q 2045 1529 1971 1504 Q 1897 1475 1904 1408 Z'

function stroke(ctx: CanvasRenderingContext2D, x: number, y: number, tox: number, toy: number) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(tox, toy)
  ctx.stroke()
}

export function paintStormDetails(ctx: CanvasRenderingContext2D, random: () => number) {
  ctx.save()
  // Current streaks bend around the reefs.
  for (const [cx, cy, radius] of [[530, 795, 140], [1040, 1120, 125], [1540, 1920, 128]]) {
    for (let i = 0; i < 110; i++) {
      const a = random() * Math.PI * 2
      const d = radius * (0.48 + random() * 0.92)
      const x = cx + Math.cos(a) * d
      const y = cy + Math.sin(a) * d * 0.69
      ctx.strokeStyle = random() < 0.12 ? '#ced8c76b' : '#9bb6b143'
      ctx.lineWidth = 0.45 + random() * 1.1
      stroke(ctx, x, y, x + 4 + random() * 14, y + 1 + random() * 4.5)
    }
  }
  // A fishing boat carries the only warm lights out here.
  ctx.translate(1480, 1197)
  ctx.rotate(0.53)
  ctx.fillStyle = '#192729'
  ctx.beginPath()
  ctx.moveTo(0, -24)
  ctx.quadraticCurveTo(11, -11, 10, 15)
  ctx.lineTo(-10, 15)
  ctx.quadraticCurveTo(-11, -11, 0, -24)
  ctx.fill()
  ctx.fillStyle = '#627b75'
  ctx.fillRect(-5, -6, 10, 11)
  ctx.shadowColor = '#ffd08b'
  ctx.shadowBlur = 13
  ctx.fillStyle = '#ffe3ab'
  ctx.fillRect(-4, 4, 8, 2)
  ctx.shadowBlur = 0
  ctx.strokeStyle = '#c2d6c334'
  ctx.lineWidth = 1.5
  for (const side of [-1, 1]) stroke(ctx, side * 3, 17, side * 31, 105)
  ctx.restore()
}

export function paintDawnDetails(ctx: CanvasRenderingContext2D, random: () => number) {
  ctx.save()
  const marsh = new Path2D(DAWN_MARSH)
  ctx.fillStyle = '#3c4252'
  ctx.fill(marsh)
  ctx.strokeStyle = '#d4b5a267'
  ctx.lineWidth = 2
  ctx.stroke(marsh)
  ctx.save()
  ctx.clip(marsh)
  for (let i = 0; i < 320; i++) {
    const x = 1880 + random() * 355
    const y = 1305 + random() * 230
    ctx.fillStyle = i % 3 === 0 ? '#edb7a550' : '#9996a045'
    ctx.fillRect(x, y, 3 + random() * 17, 1)
  }
  ctx.restore()
  for (const [cx, cy] of [[2448, 1250], [2690, 1425], [2495, 1986], [2625, 1730]]) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(0.19)
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        if (random() < 0.2) continue
        const x = col * 21 - 40
        const y = row * 17 - 30
        const w = 8 + random() * 10
        const h = 5 + random() * 6
        ctx.fillStyle = '#291d34a5'
        ctx.fillRect(x + 13, y + 5, w, h)
        ctx.fillStyle = ['#b8887b', '#706074', '#9b756f'][iColor(row, col)]
        ctx.fillRect(x, y, w, h)
        ctx.fillStyle = '#e2ae8a'
        ctx.fillRect(x, y, w, 1)
      }
    }
    ctx.restore()
  }
  ctx.restore()
}

function iColor(row: number, col: number) { return (row + col * 2) % 3 }
