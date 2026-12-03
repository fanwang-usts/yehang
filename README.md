# 夜航 · Night Passage

从白堤学习夜航，再到地球仪上选下一站。七个航段把飞行分成不同的小任务，从沿岸巡查、雨区归航和黎明落地，走到世界各地的港湾、河道、黑沙和沙丘。

![《夜航》开始界面](docs/screenshots/title.png)

## 启动

需要 Node.js 22.13 或更高版本。在项目根目录运行下面的命令。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址，默认是 `http://127.0.0.1:5173/`。Windows PowerShell 如果阻止执行 `npm.ps1`，可以用 `npm.cmd`。

## 操作

| 按键 | 动作 |
| --- | --- |
| `A` / `D` 或 `←` / `→` | 左转 / 右转。松手后转向逐渐停止 |
| `W` / `S` 或 `↑` / `↓` | 加速 / 减速。松手恢复巡航 |
| `M` | 查看航图并暂停，再按一次继续飞 |
| `Esc` | 暂停 / 继续 |

从主界面开始航程，或者打开航路簿选已开放的航段。航图朝北，顶部箭头指向当前引导目标。触屏设备会在底部显示转向和油门控件。

- **沿岸巡查**可按任意顺序飞进三个信标范围，各停留片刻，然后返回白堤上空。
- **雨线以西**有横风。按航图提示依次确认三盏浮标，再飞回机场。
- **拂晓进场**要先绕到机场南侧，沿引导灯向北对正跑道，按住减速，使速度保持在 80 节以内。错过可以绕飞重试。

主界面和暂停菜单均可切换声音。浏览器会保存声音设置、已完成航段和用时。前两段归航后可留在地图自由飞行。

主界面的「自由巡游」可以把已开放的场景和飞机交叉搭配。白燕转向均衡，海燕的双发和浮筒轮廓更宽，云雀的低速更慢、转向更快。

「世界航线」可以直接选任何一站。四站都完成后会开启环航日志，所有航段仍可重飞。

| 目的地 | 飞行目标 |
| --- | --- |
| 悉尼港 | 调油门伴飞回港渡轮，累计 9 秒后跟到码头 |
| 京都 | 飞过上游木桥后，任选沿河桥灯或东岸灯巷，出河湾看城灯亮起，再飞到八坂塔 |
| 冰岛维克 | 修正侧风，沿黑沙岸测够十段再进入岬角背风处 |
| 鲸湾港 | 松开油门借过两道沙脊的上升气流，再滑翔到泻湖。余高不足可以加油爬升 |

[世界航线与美术设计](docs/world-atlas.md) · [京都夜航设计](docs/kyoto-night-flight.md) · [悉尼](docs/screenshots/sydney.png) · [冰岛](docs/screenshots/vik.png) · [鲸湾港](docs/screenshots/walvis.png) · [环航日志](docs/screenshots/world-record.png)

## 工程

TypeScript、Phaser 3、Vite、HTML/CSS 和 Web Audio。海外地图配有本地图像，地球仪地理数据和白堤场景也在项目内，运行时无需外部服务。游戏规则在 `src/flight.ts` 和 `src/route.ts`，场景在 `src/FlightScene.ts`，世界关卡各自保存任务状态。

```sh
npm test
npm run build
npm run preview
```

`npm test` 运行飞行和任务规则测试。`npm run build` 输出 `dist/`。通过静态 HTTP 服务即可运行构建产物，`npm run preview` 可在本机预览。

浏览器通关可以复现。打开开发地址加上 `?diagnostics`，开始一个航段，在开发者工具控制台运行 [tests/browser-flight.js](tests/browser-flight.js)。稍后读取 `window.browserFlightResult`。脚本通过游戏平时使用的按键事件控制飞机。

[游戏设计](docs/game-design.md) · [开发与测试记录](docs/devlog.md) · [夜航](docs/screenshots/flight.png) · [雨线](docs/screenshots/rain.png) · [拂晓](docs/screenshots/dawn.png)

### 名画航线 · 星月夜
主菜单选择「名画航线 → 飞进《星月夜》」。可自由飞过柏树、星涡和月晕，不需要先解锁普通航段，也不计入世界航线进度。A/D 转向，W/S 调油门，M 开画布，Esc 暂停。图中地标按飞近顺序记录，每次起飞重新探索。
地图使用[公版《星月夜》复制图](https://commons.wikimedia.org/wiki/File:VanGogh-starry_night_edit.jpg)，去框、压缩为 WebP；画像细节与出处见 [MoMA / Vincent van Gogh, The Starry Night (1889)](https://www.moma.org/collection/works/79802?locale=en)。飞机为《夜航》原创贴图。
