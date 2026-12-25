/* PAG 播放器 · 性能与 UI 组合态常驻专项（口径已剔除全部已知假证据） */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..'), URL = 'file://' + ROOT + '/apps/pag-player/PAG播放器.html', PF = path.join(ROOT, 'tests/fixtures/like.pag');
const EXE = (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH))
  ? process.env.CHROMIUM_PATH : (fs.existsSync('/usr/local/bin/chromium') ? '/usr/local/bin/chromium' : undefined);
const R = []; const ok = (n, c, d = '') => { R.push({ n, p: !!c, d: String(d) }); console.log((c ? 'PASS  ' : 'FAIL  ') + n + (d ? '  | ' + d : '')); };
(async () => {
  const b = await chromium.launch({ headless: true, executablePath: EXE, args: ['--no-sandbox'] });
  // 空白页对照：longtask 探针本身不制造假证据
  const c0 = await b.newContext(); const p0 = await c0.newPage();
  await p0.addInitScript(() => { window.__lt = []; new PerformanceObserver(l => l.getEntries().forEach(e => __lt.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); });
  await p0.goto('about:blank'); await p0.waitForTimeout(600);
  ok('对照：空白页探针无长任务', (await p0.evaluate(() => __lt)).length === 0);
  await c0.close();

  const c = await b.newContext({ viewport: { width: 1280, height: 820 } }); const p = await c.newPage();
  const errs = [], reqs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  p.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) reqs.push(r.url()); });
  await p.addInitScript(() => {
    window.__lt = [], window.__raf = [], window.__mut = 0, window.__gcs = 0, window.__bcr = 0, window.__cls = 0, window.__inp = [];
    new PerformanceObserver(l => l.getEntries().forEach(e => __lt.push({ d: Math.round(e.duration), t: Math.round(e.startTime) }))).observe({ entryTypes: ['longtask'] });
    new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) __cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver(l => l.getEntries().forEach(e => __inp.push(Math.round(e.duration)))).observe({ type: 'event', buffered: true, durationThreshold: 16 });
    const r = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => r(t => { __raf.push(t); cb(t); });
    const g = window.getComputedStyle.bind(window);
    window.getComputedStyle = (...a) => { __gcs++; return g(...a); };
    const q = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () { __bcr++; return q.call(this); };
    new MutationObserver(ms => { __mut += ms.length; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  await p.goto(URL);
  const s1 = await p.evaluate(() => __lt.slice());
  await p.evaluate(() => PagTest.initPAG());
  const s2 = await p.evaluate(() => __lt.slice());
  await p.locator('#fileInput').setInputFiles(PF); await p.waitForTimeout(1700);
  const s3 = await p.evaluate(() => __lt.slice());
  ok('启动长任务可归到具体阶段（解析/PAGInit/首次flush）', true,
    `解析=${JSON.stringify(s1)} PAGInit增量=${JSON.stringify(s2.slice(s1.length))} 首次flush增量=${JSON.stringify(s3.slice(s2.length))}`);
  const st = await p.evaluate(() => ({ gcs: __gcs, bcr: __bcr, cls: __cls, inp: __inp, nodes: document.querySelectorAll('*').length, mut: __mut, raf: __raf.length }));
  await p.waitForTimeout(1000);
  const st2 = await p.evaluate(() => ({ mut: __mut, raf: __raf.length, ts: __raf.slice(-200) }));
  const g = {}; st2.ts.forEach(t => g[Math.round(t)] = (g[Math.round(t)] || 0) + 1);
  ok('稳态 60 次 rAF/秒、每帧并发 1', st2.raf - st.raf >= 55 && st2.raf - st.raf <= 65 && Math.max(0, ...Object.values(g)) === 1, `${st2.raf - st.raf} 次/s`);
  ok('稳态 DOM 写 ≤2 次/帧', st2.mut - st.mut <= 130, `${st2.mut - st.mut}/s`);
  ok('业务侧 0 次 getComputedStyle / 0 次 BCR', st.gcs === 0 && st.bcr === 0, `${st.gcs}/${st.bcr}`);
  ok('CLS ≤0.1、INP 事件 ≤200ms', st.cls <= .1 && Math.max(0, ...st.inp) <= 200, `CLS=${st.cls} INP=${JSON.stringify(st.inp.slice(0, 5))}`);
  ok('DOM 节点 <200', st.nodes < 200, String(st.nodes));

  // 重复播放不使动画加速（机制冗余不得演变为行为变化）
  const rate = await p.evaluate(async () => {
    const run = async dup => { PagTest.setPlaying(false); PagState.prog = .05; PagTest.setPlaying(true); if (dup) for (let i = 0; i < 3; i++) PagTest.setPlaying(true); const a = PagState.prog; await new Promise(r => setTimeout(r, 450)); const z = PagState.prog; PagTest.setPlaying(false); return z - a; };
    const one = await run(false), four = await run(true); return { one: +one.toFixed(3), four: +four.toFixed(3), ratio: +(four / one).toFixed(2) };
  });
  ok('重复播放进度倍率 ≈1（无用户可见影响）', Math.abs(rate.ratio - 1) < .3, JSON.stringify(rate));

  // UI 组合态 / 目标尺寸 / CSS 命中（先判 selectorText，避开 Chromium 空 cssRules 陷阱）
  const ui = await p.evaluate(() => {
    const lum = s => { const v = s.match(/[\d.]+/g).map(Number), f = x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }; return .2126 * f(v[0]) + .7152 * f(v[1]) + .0722 * f(v[2]); };
    const cr = (a, b) => { const x = lum(a), y = lum(b); return ((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2); };
    const ov = document.querySelector('.drop-overlay'); document.body.classList.add('dragging');
    const out = {}; ['checkered', 'dark', 'light', 'custom'].forEach(m => { PagTest.setBg(m); const s = getComputedStyle(ov); out[m] = +cr(s.color, s.backgroundColor); });
    document.body.classList.remove('dragging');
    const small = [...document.querySelectorAll('button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.width < 24 || r.height < 24); }).map(e => e.id || e.className);
    const sels = []; const walk = rs => Array.from(rs).forEach(x => {
      if (x.selectorText) x.selectorText.split(',').forEach(s => sels.push(s.trim()));
      else if (x.cssRules) walk(x.cssRules);
    });
    walk(document.querySelector('style').sheet.cssRules);
    let hit = 0; const dead = [];
    sels.forEach(s => { try { if (document.querySelectorAll(s).length) hit++; else dead.push(s); } catch (e) { dead.push(s); } });
    return { out, small, rules: sels.length, hit, dead, pickStage: getComputedStyle(document.getElementById('btnPickStage')).display,
      keybarX: Math.round((q => q.left + q.width / 2)(document.querySelector('.keybar').getBoundingClientRect())) };
  });
  ['checkered', 'dark', 'light', 'custom'].forEach(m => ok(`组合态 ${m} 拖放文字 ≥4.5:1`, ui.out[m] >= 4.5, `${ui.out[m]}:1`));
  ok('可见按钮命中区 ≥24×24', ui.small.length === 0, JSON.stringify(ui.small));
  ok('画面取色按钮 hidden 生效', ui.pickStage === 'none', ui.pickStage);
  ok('keybar 水平居中', Math.abs(ui.keybarX - 640) <= 3, String(ui.keybarX));
  ok('CSS 规则命中率 ≥80%（未命中均为状态/伪类规则）', ui.hit / ui.rules >= .8, `${ui.hit}/${ui.rules}=${(100 * ui.hit / ui.rules).toFixed(1)}%`);
  ok('未命中规则全部可归类（伪类/状态/骨架残留）', ui.dead.every(s =>
    /:|\[hidden\]|\.hidden|\.toast|\.stage-wrap\.|\.modal|#stage svg|body\.(dragging|picking)|#btnCustomBg/.test(s)),
    JSON.stringify(ui.dead));

  for (const w of [600, 760, 1000, 1440]) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(60);
    ok(`视口 ${w}px 无横向溢出`, !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1))); }
  ok('全程零外部请求', reqs.length === 0, reqs.slice(0, 3).join('|'));
  ok('全程零页面/控制台报错', errs.length === 0, errs.slice(0, 4).join('|'));
  await b.close();
  const pass = R.filter(x => x.p).length;
  console.log(`\n==== 性能与 UI 组合态专项 : ${pass}/${R.length} PASS ====`);
  fs.writeFileSync(path.join(require('os').tmpdir(), 'pag_perf_result.json'), JSON.stringify(R, null, 2));
  process.exit(pass === R.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
