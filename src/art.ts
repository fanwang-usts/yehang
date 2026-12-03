import { HOME, RUNWAY, STATIONS, WORLD } from './route.ts'
import { paintDawnDetails, paintStormDetails, SCENERY, STORM_REEFS, type Scenery } from './scenery.ts'

export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function canvas(width: number, height: number) {
  const image = document.createElement('canvas')
  image.width = width
  image.height = height
  return image
}

export const COAST = 'M 1970 -40 C 1840 175 1880 318 1770 450 C 1680 545 1710 640 1558 728 C 1445 802 1585 900 1760 928 C 1905 952 1810 1040 1880 1138 C 1950 1250 1915 1308 1762 1380 C 1640 1440 1590 1510 1725 1554 C 1855 1600 2025 1510 2070 1640 C 2145 1775 1910 1880 1880 1970 C 1810 2120 2115 2188 2070 2440 L 3240 2440 L 3240 -40 Z'
const ISLAND = 'M 835 1387 C 810 1340 848 1254 912 1252 C 950 1248 966 1283 1013 1284 C 1072 1287 1075 1331 1043 1382 C 1001 1450 876 1474 835 1387 Z'
const KEY = 'M 1090 1080 Q 1035 1072 1106 1016 Q 1152 976 1184 1006 Q 1210 1050 1090 1080 Z M 870 1511 Q 904 1476 927 1509 Q 937 1553 881 1551 Z'

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, rgb: string, alpha: number) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius)
  light.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')')
  light.addColorStop(0.28, 'rgba(' + rgb + ',' + alpha * 0.32 + ')')
  light.addColorStop(1, 'rgba(' + rgb + ',0)')
  ctx.fillStyle = light
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function line(ctx: CanvasRenderingContext2D, x: number, y: number, xx: number, yy: number) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(xx, yy)
  ctx.stroke()
}

export function paintTerrain(overview = false, scenery: Scenery = 'coast') {
  const { width, height } = WORLD
  const scale = overview ? 0.16 : 1
  const image = canvas(Math.round(width * scale), Math.round(height * scale))
  const ctx = image.getContext('2d')!
  ctx.scale(scale, scale)
  const random = seededRandom(53292)
  const theme = SCENERY[scenery]
  const land = new Path2D(COAST + ' ' + ISLAND + ' ' + KEY + (scenery === 'rain' ? ' ' + STORM_REEFS : ''))
  const sea = ctx.createLinearGradient(0, height, width * 0.76, 0)
  sea.addColorStop(0, theme.sea[0])
  sea.addColorStop(0.43, theme.sea[1])
  sea.addColorStop(1, theme.sea[2])
  ctx.fillStyle = sea
  ctx.fillRect(0, 0, width, height)

  for (const [x, y, radius] of [[1260, 1010, 780], [850, 1820, 850], [1740, 225, 550]]) {
    glow(ctx, x, y, radius, scenery === 'rain' ? '139,166,155' : scenery === 'dawn' ? '190,135,145' : '71,123,155', 0.28)
  }
  if (!overview) {
    for (let i = 0; i < 9500; i++) {
      const x = random() * width
      const y = random() * height
      const wave = (Math.sin(y * 0.035 + Math.sin(x * 0.006) * 2) + 1) / 2
      ctx.fillStyle = i % 4 === 0 ? theme.wave[0] : theme.wave[1]
      ctx.globalAlpha = 0.018 + wave * random() * 0.12
      const length = 2 + random() * (wave * (scenery === 'rain' ? 39 : 25) + 5)
      const thickness = 0.6 + random() * 1.45
      if (scenery === 'rain') {
        ctx.strokeStyle = ctx.fillStyle
        ctx.lineWidth = thickness
        line(ctx, x, y, x + length, y + length * 0.2)
      } else ctx.fillRect(x, y, length, thickness)
    }
    ctx.globalAlpha = 1
  }

  ctx.save()
  ctx.lineJoin = 'round'
  for (const [i, width] of [116, 62, 26, 9].entries()) {
    ctx.lineWidth = width
    ctx.strokeStyle = theme.shore[i]
    ctx.stroke(land)
  }
  const ground = ctx.createLinearGradient(1550, 1300, 3200, 710)
  ground.addColorStop(0, theme.land[0])
  ground.addColorStop(0.45, theme.land[1])
  ground.addColorStop(1, theme.land[2])
  ctx.fillStyle = ground
  ctx.fill(land)
  ctx.clip(land)
  glow(ctx, 2350, 1660, 670, '104,117,101', 0.25)
  glow(ctx, 2130, 1100, 420, '164,131,96', 0.17)
  glow(ctx, 2320, 470, 590, '94,110,148', 0.28)
  const peaks = [
    { x: 2500, y: 460, w: 380, h: 285, tilt: 0.35 },
    { x: 2850, y: 750, w: 490, h: 310, tilt: -0.5 },
    { x: 2865, y: 1460, w: 380, h: 230, tilt: -0.62 },
    { x: 2520, y: 2280, w: 260, h: 190, tilt: 0.24 },
    { x: 1580, y: 782, w: 159, h: 100, tilt: 0.27 },
  ]
  for (const peak of peaks) {
    ctx.save()
    ctx.translate(peak.x, peak.y)
    ctx.rotate(peak.tilt)
    for (let j = 20; j > 0; j--) {
      const r = j / 20
      ctx.beginPath()
      for (let i = 0; i <= 160; i++) {
        const a = i / 160 * Math.PI * 2
        const wobble = 1 + Math.sin(a * 3 + r * 2.1) * 0.19 + Math.cos(a * 5 - r) * 0.105 + Math.sin(a * 8) * 0.037
        const x = Math.cos(a) * peak.w * r * wobble + r * 17
        const y = Math.sin(a) * peak.h * r * wobble - r * 32
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fillStyle = j > 15 ? '#42536517' : '#5067810d'
      ctx.strokeStyle = scenery === 'dawn' ? j % 4 === 0 ? '#e2bb9a70' : '#daa99840'
        : j % 4 === 0 ? '#a2aeb64d' : '#8da4b32a'
      ctx.lineWidth = j % 4 === 0 ? 1.6 : 0.9
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  if (!overview) {
    for (let i = 0; i < 11000; i++) {
      const x = 820 + random() * 2390
      const y = random() * height
      ctx.fillStyle = i % 3 === 0 ? '#81938c3a' : '#0e19223b'
      ctx.fillRect(x, y, 0.6 + random() * 2.7, 0.8 + random() * 3.2)
    }

    for (const [x, y, xx, yy, endX, endY] of [
      [1860, 1102, 2310, 1375, 2490, 2010],
      [2000, 1160, 2150, 749, 2420, 568],
      [2330, 1800, 2570, 1750, 3160, 1860],
    ]) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(xx, yy, endX, endY)
      ctx.strokeStyle = '#83968d27'
      ctx.lineWidth = 3.5
      ctx.stroke()
      ctx.strokeStyle = '#cad3bc1c'
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }
  ctx.restore()

  if (scenery === 'rain') paintStormDetails(ctx, seededRandom(822))
  if (scenery === 'dawn') paintDawnDetails(ctx, seededRandom(235))

  const [tower, port, ridge] = STATIONS
  glow(ctx, port.x + 55, port.y + 12, 330, '239,143,68', 0.42)
  glow(ctx, tower.x, tower.y, 132, '223,173,112', 0.36)
  glow(ctx, HOME.x, HOME.y, 255, '217,152,99', 0.2)
  glow(ctx, ridge.x, ridge.y, 115, '135,207,238', 0.32)
  if (overview) return image

  ctx.save()
  ctx.translate(port.x + 42, port.y - 10)
  ctx.rotate(-0.29)
  for (let col = -4; col < 7; col++) {
    for (let row = -5; row < 6; row++) {
      const x = col * 37 + (row < -1 ? 27 : 0)
      const y = row * 29
      if (Math.hypot(x * 0.86, y) > 195 || (col < -2 && row < -1)) continue
      ctx.fillStyle = '#172937c4'
      ctx.fillRect(x + 3, y + 3, 30, 22)
      ctx.strokeStyle = '#bf8d624a'
      ctx.lineWidth = 1.8
      line(ctx, x, y, x + 37, y)
      line(ctx, x, y, x, y + 29)
      for (let i = 0; i < 6; i++) {
        const bx = x + 4 + random() * 26
        const by = y + 4 + random() * 19
        ctx.fillStyle = random() < 0.34 ? '#a87c5d' : '#536261'
        ctx.fillRect(bx, by, 2 + random() * 6, 2 + random() * 6)
      }
      for (let i = 0; i < 4; i++) {
        const xx = x + i * 10
        const yy = i < 2 ? y : y + (i - 1) * 7
        const bright = random()
        glow(ctx, i < 2 ? xx : x, yy, 7 + bright * 10, '255,165,79', 0.32)
        ctx.fillStyle = bright > 0.55 ? '#ffe0a0' : '#c98755'
        ctx.fillRect(i < 2 ? xx : x, yy, bright > 0.7 ? 2.4 : 1.45, 1.7)
      }
    }
  }
  for (const [y, length] of [[-49, 93], [-9, 125], [29, 78], [69, 67]]) {
    const x = -82 - length
    ctx.fillStyle = '#2e3e43'
    ctx.fillRect(x, y, length, 10)
    ctx.fillStyle = '#8e745d'
    ctx.fillRect(x, y, length, 1.8)
    for (let i = 5; i < length; i += 17) {
      ctx.fillStyle = '#ffcd8c'
      ctx.fillRect(x + i, y + 3, 2, 2)
      ctx.fillStyle = '#e5a77136'
      ctx.fillRect(x + i, y + 15, 1.5, 11 + random() * 27)
    }
  }
  ctx.restore()

  for (let i = 0; i < 490; i++) {
    const x = 1890 - random() * 250
    const y = 1160 + random() ** 1.5 * 155
    ctx.fillStyle = i % 3 === 0 ? '#e7a76b35' : '#e5c4a31b'
    ctx.fillRect(x, y, random() * 11 + 0.5, random() * 1.2 + 0.4)
  }

  ctx.save()
  ctx.translate(RUNWAY.x, RUNWAY.y)
  ctx.rotate(RUNWAY.heading + Math.PI / 2)
  ctx.fillStyle = '#222d36'
  ctx.strokeStyle = '#73939070'
  ctx.lineWidth = 1.6
  ctx.fillRect(-25, -146, 50, 292)
  ctx.strokeRect(-25, -146, 50, 292)
  ctx.setLineDash([13, 16])
  ctx.strokeStyle = '#a3b1aa84'
  line(ctx, 0, -118, 0, 118)
  ctx.setLineDash([])
  for (let y = -135; y <= 135; y += 18) {
    for (const x of [-25, 25]) {
      glow(ctx, x, y, 13, '255,179,98', 0.66)
      ctx.fillStyle = '#f3c58a'
      ctx.fillRect(x - 1, y - 1, 2, 2)
    }
  }
  for (const y of [-132, 129]) {
    ctx.fillStyle = '#c5dec2'
    for (let i = -16; i <= 16; i += 8) ctx.fillRect(i, y, 3, 8)
  }
  ctx.fillStyle = '#454e51'
  ctx.fillRect(50, 52, 42, 52)
  ctx.fillStyle = '#ffc78a'
  ctx.fillRect(51, 84, 40, 2)
  ctx.restore()

  ctx.fillStyle = '#414b4b'
  ctx.beginPath()
  ctx.arc(tower.x, tower.y, 16, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fbe2af'
  ctx.beginPath()
  ctx.arc(tower.x, tower.y, 5, 0, Math.PI * 2)
  ctx.fill()

  ctx.save()
  ctx.translate(ridge.x, ridge.y)
  ctx.fillStyle = '#212d3c'
  ctx.fillRect(-31, -7, 67, 36)
  const dome = ctx.createRadialGradient(-7, -9, 1, 2, 4, 29)
  dome.addColorStop(0, '#d2e4e2')
  dome.addColorStop(0.47, '#6d92a6')
  dome.addColorStop(1, '#263947')
  ctx.fillStyle = dome
  ctx.beginPath()
  ctx.arc(0, 0, 21, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#d1e4df'
  line(ctx, -10, 13, 10, -14)
  ctx.restore()
  return image
}

export function paintCloud(seed: number) {
  const image = canvas(384, 208)
  const ctx = image.getContext('2d')!
  const random = seededRandom(seed)
  for (let i = 0; i < 58; i++) {
    const x = 32 + random() * 320
    const y = 93 + (x - 191) * 0.16 + (random() - 0.5) * 76
    const largest = 1 - Math.abs(x - 192) / 237
    const radius = (14 + random() * 56) * largest
    glow(ctx, x, y, radius, i % 4 === 0 ? '192,211,225' : '105,139,171', 0.065 + random() * 0.16)
  }
  return image
}

export function paintBeam() {
  const image = canvas(384, 130)
  const ctx = image.getContext('2d')!
  const fade = ctx.createLinearGradient(5, 0, 383, 0)
  fade.addColorStop(0, '#fff1baf2')
  fade.addColorStop(0.25, '#f4ce8f6c')
  fade.addColorStop(0.78, '#edc38c15')
  fade.addColorStop(1, '#edc38c00')
  for (let i = 0; i < 18; i++) {
    ctx.globalAlpha = 0.055
    const size = 9 + i * 3
    ctx.fillStyle = fade
    ctx.beginPath()
    ctx.moveTo(3, 65)
    ctx.lineTo(383, 65 - size)
    ctx.lineTo(383, 65 + size)
    ctx.fill()
  }
  return image
}
