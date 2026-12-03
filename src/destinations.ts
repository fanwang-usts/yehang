export const DESTINATIONS = [
  { id: 'sydney', position: [151.21, -33.86], city: '澳大利亚 · 悉尼港', route: '最后一班渡轮',
    condition: '夏日海风 · 傍晚', art: '手绘水粉与水彩', aircraft: '奶黄色单发水上机',
    brief: '沿歌剧院与港湾大桥之间的水面，跟住回港的渡轮。调节油门，让它一直留在窗下。' },
  { id: 'kyoto', position: [135.77, 35.01], city: '日本 · 京都', route: '雨停见东山',
    condition: '梅雨 · 夜间', art: '靛蓝套色木版', aircraft: '短翼轻型单发机',
    brief: '先穿过上游木桥。再沿河找桥灯，或转进东岸灯巷。出河湾后，灯火会一路亮到八坂塔。' },
  { id: 'vik', position: [-19.01, 63.42], city: '冰岛 · 维克', route: '黑岸来风',
    condition: '海岸阵风 · 黄昏', art: '黑白石版画', aircraft: '高翼双发观测机',
    brief: '沿黑沙滩向西测风。阵风会把飞机推向岸，给机头留一点朝海的角度。测完后到岬角背风处。' },
  { id: 'walvis', position: [14.46, -22.95], city: '纳米比亚 · 鲸湾港', route: '雾尽沙海',
    condition: '沿岸海雾 · 清晨', art: '分层剪纸', aircraft: '长翼动力滑翔机',
    brief: '从鹈鹕角灯塔出发，借两道沙脊的风滑向泻湖。也可以往东绕飞干河床和粉盐田。' },
  { id: 'saint-remy', position: [4.833, 43.776], city: '法国 · 圣雷米', route: '圣雷米 · 星月夜',
    condition: '普罗旺斯 · 1889 年 · 夜间', art: '梵高式钴蓝、金赭厚涂', aircraft: '19 世纪载人气球 · 藤篮',
    brief: '不是飞过原画：从画作创作地出发，用油画笔触重绘橄榄林、圣保罗修道院和旧城。乘气球飞近这三处地标。' },
] as const

export type Destination = (typeof DESTINATIONS)[number]
