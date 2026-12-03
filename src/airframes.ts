import type Phaser from 'phaser'

export type AirframeId = 'tern' | 'petrel' | 'skylark' | 'gull' | 'swift' | 'fulmar' | 'sandpiper'
type Outline = readonly (readonly [number, number])[]

export const AIRFRAMES = {
  tern: { name: '白燕', type: '轻型单发机', cruise: 122, minimum: 72, maximum: 208, turn: 1.58, yawResponse: 5.8, wind: 1 },
  petrel: { name: '海燕', type: '双发水上机', cruise: 134, minimum: 83, maximum: 201, turn: 1.19, yawResponse: 4.2, wind: 0.8 },
  skylark: { name: '云雀', type: '轻型尾轮机', cruise: 115, minimum: 60, maximum: 181, turn: 1.66, yawResponse: 6.5, wind: 0.77 },
  gull: { name: '银鸥', type: '单发水上机', cruise: 128, minimum: 72, maximum: 195, turn: 1.41, yawResponse: 5.5, wind: 0.82 },
  swift: { name: '雨燕', type: '短翼轻型单发机', cruise: 108, minimum: 66, maximum: 161, turn: 1.76, yawResponse: 7.1, wind: 0.76 },
  fulmar: { name: '海鸌', type: '高翼双发观测机', cruise: 129, minimum: 83, maximum: 189, turn: 1.28, yawResponse: 4.8, wind: 0.88 },
  sandpiper: { name: '云鸻', type: '长翼动力滑翔机', cruise: 104, minimum: 77, maximum: 165, turn: 1.43, yawResponse: 5.3, wind: 0.89 },
} as const

const models: Record<AirframeId, {
  wing: Outline; body: Outline; tail: Outline; colors: [number, number, number]; engine: number; nav: number
}> = {
  tern: {
    wing: [[4,-10],[34,6],[34,11],[5,8]],
    body: [[0,-31],[-5,-24],[-6,-9],[-3,23],[0,29],[3,23],[6,-9],[5,-24]],
    tail: [[0,11],[-16,24],[16,24]],
    colors: [0xdfd8b9, 0xf5e8ce, 0xf1a86c], engine: 0, nav: 33,
  },
  petrel: {
    wing: [[5,-12],[21,-9],[44,-4],[43,6],[29,11],[5,10]],
    body: [[0,-34],[-6,-29],[-8,-19],[-7,10],[-4,26],[0,32],[4,26],[7,10],[8,-19],[6,-29]],
    tail: [[0,18],[-21,25],[-20,30],[20,30],[21,25]],
    colors: [0x8db4b5, 0xc3d9d1, 0xdc8d62], engine: 16, nav: 41,
  },
  skylark: {
    wing: [[2,-8],[15,-9],[32,-12],[38,-8],[39,3],[32,9],[18,10],[3,8]],
    body: [[0,-29],[-6,-26],[-7,-11],[-3,22],[0,30],[3,22],[7,-11],[6,-26]],
    tail: [[0,13],[-12,18],[-13,23],[-8,26],[8,26],[13,23],[12,18]],
    colors: [0xd79969, 0xf0bd86, 0x49303e], engine: 0, nav: 37,
  },
  gull: {
    wing: [[4,-12],[32,-12],[42,-10],[42,3],[35,7],[4,7]],
    body: [[0,-32],[-6,-26],[-6,-9],[-4,25],[0,29],[4,25],[6,-9],[6,-26]],
    tail: [[0,14],[-15,20],[-15,25],[15,25],[15,20]],
    colors: [0xffe3a4, 0xffefd0, 0xc47637], engine: 0, nav: 40,
  },
  swift: {
    wing: [[4,-8],[31,-5],[32,4],[27,8],[3,8]],
    body: [[0,-28],[-5,-24],[-5,-6],[-3,20],[0,25],[3,20],[5,-6],[5,-24]],
    tail: [[0,14],[-12,21],[-10,24],[10,24],[12,21]],
    colors: [0xeee3c5, 0xffebc7, 0xb25443], engine: 0, nav: 29,
  },
  fulmar: {
    wing: [[5,-12],[30,-13],[47,-10],[46,-1],[31,8],[4,7]],
    body: [[0,-33],[-7,-27],[-8,-17],[-7,11],[-4,28],[0,32],[4,28],[7,11],[8,-17],[7,-27]],
    tail: [[0,17],[-22,24],[-21,29],[21,29],[22,24]],
    colors: [0xe97d53, 0xffb074, 0xe9dfcb], engine: 18, nav: 44,
  },
  sandpiper: {
    wing: [[3,-7],[35,-12],[53,-8],[56,-3],[52,1],[27,4],[4,7]],
    body: [[0,-29],[-4,-24],[-6,-12],[-4,4],[-2,24],[0,29],[2,24],[4,4],[6,-12],[4,-24]],
    tail: [[0,17],[-12,22],[-13,25],[13,25],[12,22]],
    colors: [0xc1e1c7, 0xf9efcc, 0x456f68], engine: 0, nav: 53,
  },
}

export function drawAirframe(pen: Phaser.GameObjects.Graphics, id: AirframeId, bank: number, prop: number) {
  const model = models[id]
  const [wingColor, fuselage, accent] = model.colors
  const draw = (points: Outline, color: number, side = 1) =>
    pen.fillStyle(color, 1).fillPoints(points.map(([x, y]) => ({ x: x * side, y })), true)

  draw(model.wing, bank >= 0 ? wingColor : 0x829496, -1)
  draw(model.wing, bank <= 0 ? wingColor : 0x829496)
  draw(model.tail, wingColor)
  draw(model.body, fuselage)
  pen.fillStyle(0x435e6d, 1).fillEllipse(0, -13, id === 'petrel' ? 11 : 8, 13)
  pen.fillStyle(accent, 1).fillRect(-2, 10, 4, 10)

  if (model.engine) {
    for (const side of [-1, 1]) {
      const x = model.engine * side
      pen.fillStyle(fuselage, 1).fillRoundedRect(x - 4, -17, 8, 27, 3)
      pen.fillStyle(accent, 1).fillRect(x - 4, -13, 8, 3)
      pen.lineStyle(1.3, 0xe4efdd, prop).lineBetween(x - 11, -18, x + 11, -18)
      if (id === 'petrel') pen.fillStyle(0xb5cbc8, 0.8).fillEllipse(side * 34, 8, 6, 16)
    }
  } else {
    if (id === 'skylark') {
      for (const side of [-1, 1]) {
        pen.fillStyle(accent, 0.85).fillRect(side * 25 - 3, -9, 3, 16)
        pen.fillStyle(0x2d2c31, 0.9).fillEllipse(side * 7, 3, 4, 10)
      }
    }
    if (id === 'gull') {
      for (const side of [-1, 1]) {
        pen.fillStyle(0x856948, 0.86).fillEllipse(side * 12, 8, 6, 32)
        pen.fillStyle(0xf1ce8b, 1).fillEllipse(side * 12, 3, 4, 27)
        pen.fillStyle(accent, 1).fillRect(side * 34 - 2, -10, 4, 14)
      }
    }
    if (id === 'swift') {
      for (const side of [-1, 1]) pen.fillStyle(accent, 0.95).fillRect(side * 25 - 3, -5, 5, 12)
    }
    if (id === 'sandpiper') {
      for (const side of [-1, 1]) pen.fillStyle(accent, 0.95).fillRect(side * 46 - 3, -8, 4, 7)
    }
    pen.lineStyle(1, 0xe4efdd, prop).lineBetween(-14, -30, 14, -30)
  }
  for (const side of [-1, 1]) {
    const color = side < 0 ? 0xff9a86 : 0x9ffad8
    const y = id === 'petrel' ? 1 : id === 'skylark' ? -2 : 8
    pen.fillStyle(color, 0.14).fillCircle(side * model.nav, y, 8)
    pen.fillStyle(color, 0.84).fillCircle(side * model.nav, y, 2.2)
  }
}
