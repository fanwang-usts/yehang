import saintRemyImage from './assets/saint-remy.jpg'
import sydneyImage from './assets/sydney-harbour.png'
import kyotoImage from './assets/kyoto-kamogawa.png'
import vikImage from './assets/vik-black-coast.png'
import walvisImage from './assets/walvis-east-expansion.png'
import { KYOTO, SAINT_REMY, SYDNEY, VIK, WALVIS, type FlightPlan, type WorldFlightId } from './route.ts'

export const WORLD_FLIGHTS: Record<WorldFlightId, {
  plan: FlightPlan
  image: string
  artwork?: { name: string; url: string }
  chart: string
  radio: string
  depart: string
  arrival: string
}> = {
  sydney: { plan: SYDNEY, image: sydneyImage, chart: '悉尼港航图', radio: '悉尼港电台', depart: '飞悉尼港', arrival: '渡轮靠岸了。' },
  kyoto: { plan: KYOTO, image: kyotoImage, chart: '鸭川航图', radio: '鸭川电台', depart: '飞京都', arrival: '东山灯还亮着。' },
  vik: { plan: VIK, image: vikImage, chart: '黑沙岸航图', radio: '维克电台', depart: '飞冰岛', arrival: '岬角背风了。' },
  walvis: { plan: WALVIS, image: walvisImage, chart: '沙海航图', radio: '鲸湾港电台', depart: '飞鲸湾港', arrival: '雾尽，沙海。' },
  'saint-remy': { plan: SAINT_REMY, image: saintRemyImage,
    artwork: { name: '梵高 ·《星月夜》· 1889', url: 'https://www.moma.org/collection/works/79802?locale=en' },
    chart: '圣雷米夜航图', radio: '圣雷米 · 夜航笔记', depart: '乘气球游圣雷米', arrival: '圣雷米，夜色未尽。' },
}
