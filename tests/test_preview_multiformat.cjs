/* 以 Lottie 模板改的多格式版 · 专项验证
   重点：证明"只改加载读图模块"，路由/模块化/UI/会话保持（既有 103 项另跑） */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const EXE = (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH))
  ? process.env.CHROMIUM_PATH : (fs.existsSync('/usr/local/bin/chromium') ? '/usr/local/bin/chromium' : undefined);
const ROOT = path.resolve(__dirname, '..');
const URL = process.env.TARGET || 'file://' + path.join(ROOT, 'apps/previewer/本地预览器.html');
const TPL = path.join(ROOT, 'apps/lottie-player/Lottie播放器.html');
const CLEAR = true; // 仓库内为 S3 分层重构版，结构断言走分层等价判据   // 重构版：物理结构已重排，结构断言切换为「分层等价」
const PAGF = path.join(ROOT, 'tests/fixtures/like.pag');
const IMG = path.join(ROOT, 'tests/fixtures/alpha.png');
const R = []; const ok = (n, c, d = '') => { R.push({ n, p: !!c, d: String(d) }); console.log((c ? 'PASS  ' : 'FAIL  ') + n + (d ? '  | ' + d : '')); };
const J = name => ({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
  v: '5.12.2', fr: 30, ip: 0, op: 60, w: 200, h: 200, nm: 'demo', ddd: 0, assets: [],
  layers: [{ ddd: 0, ind: 1, ty: 4, nm: 'rect', sr: 1,
    ks: { o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 0, k: [100, 100, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } }, ao: 0,
    shapes: [{ ty: 'gr', it: [{ ty: 'rc', d: 1, s: { a: 0, k: [80, 80] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 8 } },
      { ty: 'fl', c: { a: 0, k: [.8, .5, .3, 1] }, o: { a: 0, k: 100 }, r: 1 },
      { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 } }] }],
    ip: 0, op: 60, st: 0, bm: 0 }]
})) });
(async () => {
  const b = await chromium.launch({ headless: true, executablePath: EXE, args: ['--no-sandbox'] });
  const errs = [], reqs = [];

  /* ===== 静态：只改加载读图模块 ===== */
  const tpl = fs.readFileSync(TPL, 'utf8'), cur = fs.readFileSync(URL.replace('file://', ''), 'utf8');
  const css = x => x.slice(x.indexOf('<style>') + 7, x.indexOf('</style>'));
  ok('S1 原 CSS 全部规则逐字节保留（仅追加模块区样式）', cur.includes(css(tpl)), `${css(tpl).length} 字符`);
  if (CLEAR) {
    /* 重构版的等价判据：分层门禁 PASS + 负对照有效 + 函数集合完整（删函数/坏门禁必红） */
    const cp = require('child_process');
    const vr = cp.spawnSync('python3', ['verify_layers.py'], { cwd: path.join(ROOT, 'apps/previewer'), encoding: 'utf8' });
    const st = cp.spawnSync('python3', ['verify_layers.py', '--self-test'], { cwd: path.join(ROOT, 'apps/previewer'), encoding: 'utf8' });
    const app = fs.readFileSync(path.join(ROOT, 'apps/previewer/src/app.js'), 'utf8');
    const fnames = [...app.matchAll(/^  (?:async )?function (\w+)\s*\(/gm)].map(m => m[1]);
    const need = ['commit', 'endSession', 'newSession', 'detect', 'ensureBackend', 'warm', 'addFiles',
      'selectItem', 'itemReady', 'syncView', 'syncTimeline', 'syncMeta', 'syncPlayBtn', 'syncSessionEnd',
      'fitStage', 'setZoom', 'startTick', 'stopTick', 'bindControls', 'renderList', 'requestConfirm', 'endConfirm'];
    const miss = need.filter(n => !fnames.includes(n));
    const sm = st.stdout.match(/负对照 : (\d+)\/(\d+) 变红/);
    const stOK = !!sm && sm[1] === sm[2] && +sm[2] >= 8;
    ok('S2 分层门禁 R1–R8 PASS + 负对照全杀 + 核心函数集合完整',
      vr.status === 0 && stOK && miss.length === 0,
      JSON.stringify({ gate: vr.status, selftest: sm ? sm[0] : 'n/a', fns: fnames.length, miss }));
    ok('S3 normalizeLottie / renderList / 控件段归位到分层源文件',
      ['normalizeLottie', 'renderList', 'bindControls', 'syncTimeline'].every(n => fnames.includes(n)) &&
      /@layer L1\n  function normalizeLottie/.test(app) && /@layer L4\n  function renderList/.test(app),
      JSON.stringify(fnames.filter(n => /normalize|render|sync|bind/.test(n))));
  }
  const kernOld = tpl.slice(tpl.indexOf("  var epoch = 0;"), tpl.indexOf("  /* ===== 元素 ===== */"));
  const kernNew = cur.slice(cur.indexOf("  var epoch = 0;"), cur.indexOf("  /* ===== 元素 ===== */"));
  /* 收编后 endSession 增加驱动收尾：断言改为「原内核逐行保留 + 新增行在白名单内」，仍有证伪力 */
  const oldLines = kernOld.split('\n'), newLines = kernNew.split('\n');
  const missing = oldLines.filter(l => l.trim() && !/松开鼠标，加载动画/.test(l) && !newLines.includes(l));
  const added = newLines.filter(l => l.trim() && !oldLines.includes(l));
  const allowed = /stopTick|runtimeNow|setPlaying|syncPlayBtn|会话所有权|pendingConfirm|松开鼠标，载入文件|^\s*\}|^\s*\{|if \(A|^\s*var A/;
  const illegal = added.filter(l => !allowed.test(l));
  if (!CLEAR) ok('S2 会话内核逐行保留 + 收编增量在白名单内',
    missing.length === 0 && illegal.length === 0 &&
    kernNew.includes('松开鼠标，载入文件') &&
    kernNew.includes('stopTick()') && kernNew.includes('setPlaying(false)') &&
    kernNew.includes('function newSession() { epoch++; endSession(); }'),
    JSON.stringify({ missing, added: added.length, illegal }));
  if (!CLEAR) ok('S3 normalizeLottie / renderList / 控件段逐字节保留',
    cur.includes(tpl.slice(tpl.indexOf('  function normalizeLottie('), tpl.indexOf('  /* ===== 载入文件 ===== */'))));
  const c0 = await b.newContext({ viewport: { width: 1280, height: 820 } });
  const p0 = await c0.newPage(); await p0.goto(URL);
  const ids = await p0.evaluate(() => [...document.querySelectorAll('[id]')].map(e => e.id));
  const need = ['btnOpen', 'fileInput', 'sidebar', 'listCount', 'btnClear', 'fileList', 'metaLine', 'animName', 'animMeta',
    'stageWrap', 'stage', 'emptyState', 'btnOpen2', 'controls', 'btnPlay', 'btnReplay', 'chkLoop', 'selSpeed',
    'rngFrame', 'lblFrame', 'inpBgColor', 'btnPick', 'btnPickStage', 'confirmModal', 'confirmCancel', 'toastWrap'];
  ok('S4 原有 26 个关键 id 一个不少', need.every(i => ids.includes(i)), String(need.filter(i => !ids.includes(i))));
  ok('S5 title 已改为多格式名称', (await p0.title()).includes('本地预览器'), await p0.title());
  await c0.close();

  /* ===== A. 后台真的自动加载（零点击） ===== */
  const c = await b.newContext({ viewport: { width: 1280, height: 820 } });
  await c.addInitScript(() => {
    window.__clicks = 0; document.addEventListener('click', () => __clicks++, true);
    window.__lt = []; new PerformanceObserver(l => l.getEntries().forEach(e => __lt.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] });
  });
  const p = await c.newPage();
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) reqs.push(r.url()); });
  p.on('dialog', d => { errs.push('NATIVE_DIALOG'); d.dismiss(); });
  await p.goto(URL);
  const f = await p.evaluate(() => ({ drop: document.getElementById('drop') ? 1 : 0,
    mods: document.querySelectorAll('.mod').length, libpag: typeof window.libpag,
    states: Object.keys(MultiFormat.registry).map(k => MultiFormat.registry[k].state), load: performance.now() }));
  ok('A1 框架先显示、三张模块卡片', f.mods === 3, JSON.stringify(f));
  await p.waitForFunction(() => Object.values(MultiFormat.registry).every(r => r.state === 'ready'), null, { timeout: 30000 });
  const auto = await p.evaluate(() => ({ clicks: __clicks, libpag: typeof window.libpag,
    api: typeof MultiFormat.registry.pag.def.ensure, now: performance.now(), lt: __lt,
    wasm: document.getElementById('k-wasm').textContent.length,
    labels: [...document.querySelectorAll('.mod .st')].map(e => e.textContent) }));
  ok('A2 后台真自动装入，全程零点击', auto.clicks === 0, JSON.stringify(auto));
  ok('A3 PAG 内核真实就绪（libpag + PAGInit）', auto.libpag === 'object', JSON.stringify({ libpag: auto.libpag }));
  ok('A4 内核字节内联在框架中', auto.wasm > 3000000, String(auto.wasm));
  ok('A5 卡片状态随真实装入更新', auto.labels.every(t => /已就绪/.test(t)), JSON.stringify(auto.labels));
  console.log('   [时间线] load→全就绪 ≈', Math.round(auto.now - f.load), 'ms；长任务', JSON.stringify(auto.lt));

  /* ===== B. 按文件真实内容路由（魔数，不信扩展名） ===== */
  const rout = await p.evaluate(async () => {
    const mk = (name, a) => new File([new Uint8Array(a)], name, { type: 'application/octet-stream' });
    const cs = [['a.txt', [0x7b, 0x22, 0x76]], ['b.bin', [0x50, 0x41, 0x47, 0x01]],
      ['c.dat', [0x89, 0x50, 0x4e, 0x47]], ['d.dat', [0xff, 0xd8, 0xff]], ['e.dat', [0, 1, 2, 3]]];
    const o = []; for (const [n, a] of cs) { const r = MultiFormat.detect(new Uint8Array(a)); o.push([n, r && r.def.id]); } return o;
  });
  ok('B1 改扩展名仍按真实签名路由', JSON.stringify(rout.map(x => x[1])) === JSON.stringify(['json', 'pag', 'image', 'image', null]), JSON.stringify(rout));

  /* ===== C. 三种格式都真渲染（同一套列表/控件） ===== */
  await p.locator('#fileInput').setInputFiles(J('anim.json')); await p.waitForTimeout(600);
  const js = await p.evaluate(() => ({ svg: document.querySelectorAll('#stage svg').length,
    list: document.getElementById('listCount').textContent, meta: document.getElementById('animMeta').textContent,
    ctl: document.getElementById('controls').className }));
  ok('C1 JSON 走 lottie-web，原列表/元信息/控件照常', js.svg >= 1 && /已加载 1 个/.test(js.list) && /30fps/.test(js.meta), JSON.stringify(js));

  await p.locator('#fileInput').setInputFiles(IMG); await p.waitForTimeout(600);
  const im = await p.evaluate(() => { const cv = document.querySelector('#stage canvas'); return { w: cv && cv.width, h: cv && cv.height, meta: document.getElementById('animMeta').textContent, list: document.getElementById('listCount').textContent }; });
  ok('C2 图片真绘制 600×400 且复用同一列表', im.w === 600 && im.h === 400 && /已加载 2 个/.test(im.list), JSON.stringify(im));

  await p.locator('#fileInput').setInputFiles(PAGF); await p.waitForTimeout(1000);
  const pg = await p.evaluate(() => ({ cv: document.querySelectorAll('#stage canvas').length,
    meta: document.getElementById('animMeta').textContent, list: document.getElementById('listCount').textContent }));
  ok('C3 PAG 真用 PAGView 渲染，复用同一列表', pg.cv >= 1 && /PAG/.test(pg.meta) && /已加载 3 个/.test(pg.list), JSON.stringify(pg));

  /* ===== D. 会话所有权保持 ===== */
  const sess = await p.evaluate(() => {
    const e0 = window.__epoch(); MultiFormat.addFiles([]); // 不换代
    window.__futureLoad('ghost', 20);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
    return { e0, e1: window.__epoch() };
  });
  await p.waitForTimeout(400);
  const ghost = await p.evaluate(() => document.getElementById('listCount').textContent);
  ok('D1 Esc 统一取消，过期入口不新增条目（列表保持 3）', sess.e1 > sess.e0 && /已加载 3 个/.test(ghost), JSON.stringify({ sess, ghost }));

  /* ===== E. 下方模块改成点击加载（抑制后台自动装入） ===== */
  const c2 = await b.newContext({ viewport: { width: 1280, height: 820 } });
  await c2.addInitScript(() => { window.requestIdleCallback = () => 0; });
  const p2 = await c2.newPage();
  p2.on('pageerror', e => errs.push('P2 ' + e.message));
  await p2.goto(URL); await p2.waitForTimeout(600);
  const before = await p2.evaluate(() => ({ libpag: typeof window.libpag, states: Object.values(MultiFormat.registry).map(r => r.state),
    label: document.querySelector('.mod[data-id="pag"] .st').textContent }));
  ok('E1 未点击时内核不装入', before.libpag === 'undefined' && before.states.filter(s => s === 'ready').length === 2, JSON.stringify(before));
  ok('E2 模块初始「点击加载」', /点击加载/.test(before.label), before.label);
  await p2.locator('.mod[data-id="pag"]').click();
  await p2.waitForFunction(() => MultiFormat.registry.pag.state === 'ready', null, { timeout: 30000 });
  const after = await p2.evaluate(() => ({ libpag: typeof window.libpag, label: document.querySelector('.mod[data-id="pag"] .st').textContent }));
  ok('E3 点击后 PAG 内核真实装入', after.libpag === 'object' && /已就绪/.test(after.label), JSON.stringify(after));

  /* ===== F. 拖入未就绪：临时提示 + 就绪后自动继续 ===== */
  const c3 = await b.newContext({ viewport: { width: 1280, height: 820 } });
  await c3.addInitScript(() => {
    window.requestIdleCallback = () => 0;
    let _l; Object.defineProperty(window, 'libpag', { configurable: true, get() { return _l }, set(v) {
      _l = v; if (v && !v.__w) { v.__w = 1; let f;
        Object.defineProperty(v, 'PAGInit', { configurable: true, get() { return f },
          set(fn) { f = async (...a) => { await new Promise(r => setTimeout(r, 700)); return fn.apply(v, a); }; } }); }
    } });
  });
  const p3 = await c3.newPage(); p3.on('pageerror', e => errs.push('P3 ' + e.message));
  await p3.goto(URL);
  await p3.locator('#fileInput').setInputFiles(PAGF);
  await p3.waitForTimeout(300);
  const pend = await p3.evaluate(() => ({ on: !!document.querySelector('.toast'), txt: [...document.querySelectorAll('.toast')].map(e => e.textContent).join(' | ') }));
  ok('F1 未就绪给临时提示且指明对象与阶段', pend.on && /内核还在加载中/.test(pend.txt) && /PAG/.test(pend.txt), JSON.stringify(pend));
  await p3.waitForFunction(() => MultiFormat.registry.pag.state === 'ready' && document.querySelector('#stage canvas'), null, { timeout: 30000 });
  await p3.waitForTimeout(3800);
  const done = await p3.evaluate(() => ({ toasts: document.querySelectorAll('.toast').length, cv: document.querySelectorAll('#stage canvas').length }));
  ok('F2 就绪后自动继续预览、提示不常驻', done.cv >= 1 && done.toasts === 0, JSON.stringify(done));

  /* ===== G. 新增格式考验 ===== */
  const N = await p.evaluate(() => {
    const out = [];
    for (const n of [1, 3, 5, 10]) { const s = MultiFormat.BACKENDS.length;
      for (let i = 0; i < n; i++) MultiFormat.declareFuture({ id: 'f' + s + '_' + i, name: '未来 ' + i, exts: '.f' + i,
        magic: () => false, phases: ['准备'], ensure: async () => true, parse: () => null, mount: () => {}, dispose: () => {}, accepts: '*' });
      out.push({ n, total: MultiFormat.BACKENDS.length, cards: document.querySelectorAll('.mod').length }); }
    return out;
  });
  ok('G1 新增 1/3/5/10 个格式不改框架', N.every(x => x.total === x.cards), JSON.stringify(N));

  /* ===== H. 视口 / 零外链 / 零报错 ===== */
  for (const w of [390, 600, 1000, 1440]) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(60);
    ok('H 视口 ' + w + 'px 无横向溢出', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1))); }
  ok('H 全程零网络请求', reqs.length === 0, reqs.slice(0, 3).join('|'));
  ok('H 全程零报错 / 无原生弹窗', errs.length === 0, errs.slice(0, 5).join('|'));
  await b.close();
  const pass = R.filter(x => x.p).length;
  console.log(`\n==== 以模板改的多格式版 : ${pass}/${R.length} PASS ====`);
  fs.mkdirSync(path.join(ROOT, 'tests/reports'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'tests/reports/multiformat_result.json'), JSON.stringify(R, null, 2));
  process.exit(pass === R.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
