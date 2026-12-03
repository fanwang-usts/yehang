export const markup = `
<div id="world" aria-hidden="true"></div>
<div class="film" aria-hidden="true"></div>
<div id="rain-veil" aria-hidden="true"></div>
<div id="dawn" aria-hidden="true"></div>
<main id="menu">
  <header class="masthead">
    <div class="brand"><span class="brand-mark" aria-hidden="true">✦</span> 白堤航空电台</div>
    <span class="mono mast-note">沿岸巡航 <span class="hairline"></span> 04:17</span>
  </header>
  <section class="hero" aria-labelledby="title">
    <div class="hero-tag mono"><span></span> 白堤沿岸 / 夜间巡查</div>
    <h1 id="title">夜航</h1>
    <div class="english" lang="en">NIGHT PASSAGE</div>
    <p class="intro">从沿岸灯火飞到外海阵雨。<br>天亮时，白堤的跑道还亮着。</p>
    <div class="menu-buttons">
      <button id="start" class="primary" disabled>开始巡航 <span aria-hidden="true">↗</span></button>
      <button id="logbook" class="quiet">航路簿</button>
      <button id="help" class="quiet">飞行说明</button>
    </div>
    <div class="explore-entry">
      <button id="world-routes" class="quiet">世界航线 <span aria-hidden="true">↗</span></button>
      <button id="painting-routes" class="quiet painting-entry" disabled>名画航线 <span aria-hidden="true">✦</span></button>
      <button id="hangar" class="quiet">自由巡游 <span aria-hidden="true">↗</span></button>
      <p id="previous" class="previous mono" hidden></p>
    </div>
  </section>
  <div class="map-compass" aria-hidden="true"><span>N</span><b>↑</b></div>
  <div class="chart-caption" aria-hidden="true"><span></span> 白堤沿岸航图</div>
  <footer class="menu-footer">
    <div class="mono menu-route"><span class="live-dot"></span> <span>白堤机场</span> <span class="slash">/</span> <span>雾角灯塔</span> <span class="slash">/</span> <span>榆湾港</span> <span class="slash">/</span> <span>北岭观测站</span></div>
    <button id="menu-sound" class="quiet sound" aria-pressed="true">声音 开</button>
  </footer>
</main>

<section id="hud" aria-label="飞行仪表" hidden>
  <header class="hud-heading">
    <div class="brand"><span class="brand-mark" aria-hidden="true">✦</span> 夜航</div>
    <div class="hud-time mono" id="clock">04:17</div>
    <div class="aircraft-name" id="aircraft-name"></div>
  </header>
  <div class="signal">
    <div id="nav-arrow" aria-hidden="true">↑</div>
    <div>
      <small class="mono" id="nav-label">最近信标</small>
      <strong id="target">榆湾港</strong>
      <span class="mono" id="target-distance"></span>
    </div>
  </div>
  <div class="tools">
    <button id="map" class="glass">航图 <kbd>M</kbd></button>
    <button id="pause" class="glass">暂停 <kbd>Esc</kbd></button>
  </div>

  <aside class="flight-data" aria-label="航路日志">
    <p id="mission" class="mono"><span id="mission-name">信标记录</span> <strong id="count">0 / 3</strong></p>
    <ul id="logs"></ul>
    <p id="metrics" class="mono"><b id="speed">98</b> <span>节</span> <b id="heading">354</b><span>°</span></p>
  </aside>
  <button id="chart-button" class="chart-button" aria-label="查看航图">
    <span class="chart-head mono"><span id="chart-title">沿岸航图</span><b>↑ N</b></span>
    <canvas id="mini-chart" width="240" height="180" aria-hidden="true"></canvas>
  </button>
  <div class="message-area">
    <div id="radio" role="status" aria-live="polite"></div>
    <section id="river-guide" class="river-guide" aria-label="京都航程" hidden>
      <ol id="river-steps"></ol>
      <p id="river-hint" role="status"></p>
    </section>
    <section id="survey-guide" class="survey-guide" aria-label="冰岛岸线测风" hidden>
      <div><strong id="survey-status">沿岸测风</strong><b id="survey-count" class="mono"></b></div>
      <progress id="survey-progress" max="10" value="0" aria-label="已测岸段"></progress>
      <div class="wind-key"><span id="wind-word">海上侧风</span>
        <span><i id="wind-heading" aria-hidden="true">↑</i> 机头</span>
        <span><i id="wind-track" aria-hidden="true">↑</i> 航迹</span>
      </div>
    </section>
    <section id="glide-guide" class="glide-guide" aria-label="沙脊滑翔" hidden>
      <div><strong id="glide-cue"></strong><span id="glide-ridges" class="mono"></span></div>
      <div><span id="glide-mode"></span><meter id="glide-height" min="0" max="100" low="26" value="68" aria-label="余高"></meter></div>
    </section>
    <div id="escort" class="escort" hidden>
      <div><span id="escort-cue">找渡轮</span><b id="escort-count" class="mono">0 / 9 秒</b></div>
      <progress id="escort-progress" max="9" value="0" aria-label="累计伴飞时间"></progress>
    </div>
    <div id="landing-guidance" class="landing-guidance" hidden></div>
    <div id="capture" class="capture" hidden><span id="capture-label">正在接收信标</span><progress max="1" value="0"></progress></div>
    <div id="edge" class="edge" hidden>已到达航图边缘 · 正在协助转向</div>
  </div>
  <div class="flight-hint mono"><kbd>A</kbd> <kbd>D</kbd> 转向 <span></span> <kbd>W</kbd> <kbd>S</kbd> 油门</div>
  <div class="touch-controls" aria-label="触屏飞行控制">
    <div><button data-key="ArrowLeft" aria-label="左转">←</button><button data-key="ArrowRight" aria-label="右转">→</button></div>
    <div><button data-key="ArrowDown" aria-label="减速">−</button><button data-key="ArrowUp" aria-label="加速">+</button></div>
  </div>
</section>

<dialog id="dialog" aria-labelledby="dialog-title">
  <div class="dialog-content">
    <div class="dialog-kicker mono" id="dialog-tag"></div>
    <h2 id="dialog-title"></h2>
    <div id="dialog-body"></div>
    <div id="dialog-actions" class="dialog-actions"></div>
  </div>
</dialog>
`
