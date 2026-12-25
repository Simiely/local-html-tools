/* PAG 播放器 · 会话所有权契约专项（常驻门禁候选）
   覆盖：5 个真缺陷复验 + 换代变异 + 新增异步入口考验 + 上游骨架交叉 + 构建幂等 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file://' + ROOT + '/apps/pag-player/PAG播放器.html';
const MUT = 'file://' + path.join(os.tmpdir(), 'pag_epoch_mutant.html');
const LOTTIE = 'file://' + ROOT + '/apps/lottie-player/Lottie播放器.html';
const PF = path.join(ROOT, 'tests/fixtures/like.pag');
const EXE = (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH))
  ? process.env.CHROMIUM_PATH : (fs.existsSync('/usr/local/bin/chromium') ? '/usr/local/bin/chromium' : undefined);
const R = [];
const ok = (n, c, d = '') => { R.push({ n, p: !!c, d: String(d) }); console.log((c ? 'PASS  ' : 'FAIL  ') + n + (d ? '  | ' + d : '')); };

(async () => {
  const b = await chromium.launch({ headless: true, executablePath: EXE, args: ['--no-sandbox'] });
  const c = await b.newContext({ viewport: { width: 1280, height: 820 } });
  const p = await c.newPage();
  const errs = [], reqs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  p.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) reqs.push(r.url()); });
  await p.addInitScript(() => { window.__raf = []; const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => r(t => { __raf.push(t); cb(t); }); });
  await p.goto(URL);
  await p.locator('#fileInput').setInputFiles([PF, PF]);
  await p.waitForTimeout(1600);

  // ===== K1 同代连切：会话所有权 =====
  const K1 = await p.evaluate(async () => {
    window.__h = [];
    const orig = FileReader.prototype.readAsArrayBuffer;
    FileReader.prototype.readAsArrayBuffer = function (x) { __h.push(() => orig.call(this, x)); };
    const P = PagState.PAG, oi = P.PAGView.init.bind(P.PAGView); window.__vs = [];
    P.PAGView.init = async (...a) => { const v = await oi(...a); __vs.push(v); return v; };
    PagTest.openAt(0); PagTest.openAt(1);
    await new Promise(r => setTimeout(r, 150));
    const e = PagState.epoch;
    __h.forEach(f => f()); await new Promise(r => setTimeout(r, 750));
    return { epoch: e, held: __h.length, views: __vs.length, alive: __vs.filter(v => !v.isDestroyed).length,
      canvas: document.querySelectorAll('#stage canvas').length, cur: PagState.current };
  });
  ok('K1 两个切换意图换代（epoch 递增）', K1.epoch >= 2, JSON.stringify(K1));
  ok('K1 在途 FileReader 只有 1 个（过期意图在入口前被拦）', K1.held === 1, JSON.stringify(K1));
  ok('K1 未销毁 PAGView 恒 1', K1.alive === 1 && K1.views === 1, JSON.stringify(K1));
  ok('K1 canvas 恒 1', K1.canvas === 1, JSON.stringify(K1));

  // ===== K3 同会话唯一播放驱动 =====
  const K3 = await p.evaluate(async () => {
    for (let i = 0; i < 3; i++) PagTest.setPlaying(true);
    const a = __raf.length; await new Promise(r => setTimeout(r, 350));
    const g = {}; __raf.slice(a).forEach(t => g[Math.round(t)] = (g[Math.round(t)] || 0) + 1);
    const perFrame = Math.max(0, ...Object.values(g)); PagTest.setPlaying(false);
    return { perFrame, playing: PagState.playing };
  });
  ok('K3 重复播放每帧仅 1 个 rAF 回调', K3.perFrame === 1, JSON.stringify(K3));

  // ===== K2 过期吸色结果无权写新会话 =====
  await p.reload();
  await p.addInitScript(() => { window.__ed = { r: null }; window.EyeDropper = class { open() { return new Promise(r => __ed.r = r); } }; });
  await p.reload(); await p.waitForTimeout(500);
  await p.locator('#fileInput').setInputFiles(PF); await p.waitForTimeout(1600);
  const K2 = await p.evaluate(async () => {
    document.getElementById('inpBgColor').value = '#112233';
    document.getElementById('inpBgColor').dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('btnPick').click(); await new Promise(r => setTimeout(r, 60));
    const e0 = PagState.epoch;
    PagTest.confirmClear(); document.getElementById('confirmOk').click();
    await new Promise(r => setTimeout(r, 60));
    __ed.r({ sRGBHex: '#ff0000' }); await new Promise(r => setTimeout(r, 220));
    return { e0, e1: PagState.epoch, bg: PagState.customBg, items: PagState.items.length };
  });
  ok('K2 过期吸色结果被 commit(e0) 拦截', K2.bg === '#112233' && K2.e1 > K2.e0, JSON.stringify(K2));
  ok('K2 换代后列表仍为空', K2.items === 0, JSON.stringify(K2));

  // ===== U1 / U2 上游骨架 =====
  await p.locator('#fileInput').setInputFiles(PF); await p.waitForTimeout(1500);
  const U = await p.evaluate(() => { const d = document.querySelector('.fileitem .fdel'); const r = d.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  ok('U1 .fdel 命中区 ≥24×24（WCAG 2.5.8）', U[0] >= 24 && U[1] >= 24, JSON.stringify(U));
  await p.locator('#btnClear').click(); await p.keyboard.press('Escape');
  const focus = await p.evaluate(() => ({ id: document.activeElement.id, hidden: document.getElementById('confirmModal').hidden }));
  ok('U2 Esc 关闭模态后焦点回 btnClear', focus.id === 'btnClear' && focus.hidden, JSON.stringify(focus));

  // ===== 变异矩阵：从当前产品动态生成 5 个变异体，每个修复点都必须被断言杀死 =====
  const html = fs.readFileSync(ROOT + '/apps/pag-player/PAG播放器.html', 'utf8');
  const MUTANTS = [
    { id: 'M1 换代', find: '  newEpoch();                         // 每个新意图都是新会话：在途结果无权提交\n', rep: '',
      check: async q => { const m = await q.evaluate(async () => {
        window.__h = []; const orig = FileReader.prototype.readAsArrayBuffer;
        FileReader.prototype.readAsArrayBuffer = function (x) { __h.push(() => orig.call(this, x)); };
        const P = PagState.PAG, oi = P.PAGView.init.bind(P.PAGView); window.__vs = [];
        P.PAGView.init = async (...a) => { const v = await oi(...a); __vs.push(v); return v; };
        PagTest.openAt(0); PagTest.openAt(1); await new Promise(r => setTimeout(r, 150));
        __h.forEach(f => f()); await new Promise(r => setTimeout(r, 750));
        return { held: __h.length, alive: __vs.filter(v => !v.isDestroyed).length };
      }); return m.held === 2 && m.alive === 2; }, two: true },
    { id: 'M2 吸色 e0', find: 'commit(e0,()=>{ state.customBg=r.sRGBHex;', rep: 'commit(state.epoch,()=>{ state.customBg=r.sRGBHex;',
      check: async q => { const m = await q.evaluate(async () => {
        document.getElementById('inpBgColor').value = '#112233';
        document.getElementById('inpBgColor').dispatchEvent(new Event('input', { bubbles: true }));
        document.getElementById('btnPick').click(); await new Promise(r => setTimeout(r, 60));
        PagTest.confirmClear(); document.getElementById('confirmOk').click();
        await new Promise(r => setTimeout(r, 60));
        window.__ed.r({ sRGBHex: '#ff0000' }); await new Promise(r => setTimeout(r, 220));
        return PagState.customBg;
      }); return m === '#ff0000'; }, mock: true },
    { id: 'M3 唯一驱动', find: '  if(on===state.playing) return;   // 同会话唯一驱动：不产生并行 rAF 循环\n', rep: '',
      check: async q => { const m = await q.evaluate(async () => {
        for (let i = 0; i < 3; i++) PagTest.setPlaying(true);
        const a = __raf.length; await new Promise(r => setTimeout(r, 350));
        const g = {}; __raf.slice(a).forEach(t => g[Math.round(t)] = (g[Math.round(t)] || 0) + 1);
        PagTest.setPlaying(false); return Math.max(0, ...Object.values(g));
      }); return m >= 2; } },
    { id: 'M4 焦点归还', find: "  if(cb && cb.onCancel) cb.onCancel();\n  var back=$('btnClear'); if(!back.offsetParent) back=$('btnOpen'); back.focus();",
      rep: '  if(cb && cb.onCancel) cb.onCancel();',
      check: async q => { await q.locator('#btnClear').click(); await q.keyboard.press('Escape');
        const f = await q.evaluate(() => document.activeElement.id); return f !== 'btnClear'; } },
    { id: 'M5 骨架尺寸', find: 'min-width:24px; height:24px; line-height:22px; ', rep: '',
      check: async q => { const m = await q.evaluate(() => { const r = document.querySelector('.fileitem .fdel').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
        return m[0] < 24 || m[1] < 24; } },
  ];
  for (const M of MUTANTS) {
    if (!html.includes(M.find)) { ok('MUT ' + M.id + ' 锚点存在', false, '锚点缺失 → 变异测试无效'); continue; }
    const f = path.join(os.tmpdir(), 'pag_mut_' + M.id.replace(/\s/g, '_') + '.html');
    fs.writeFileSync(f, html.replace(M.find, M.rep));
    const c2 = await b.newContext({ viewport: { width: 1280, height: 820 } });
    if (M.mock) await c2.addInitScript(() => { window.__ed = { r: null }; window.EyeDropper = class { open() { return new Promise(r => __ed.r = r); } }; });
    await c2.addInitScript(() => { window.__raf = []; const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => r(t => { __raf.push(t); cb(t); }); });
    const p2 = await c2.newPage();
    await p2.goto('file://' + f);
    await p2.locator('#fileInput').setInputFiles(M.two ? [PF, PF] : PF);
    await p2.waitForTimeout(1600);
    let killed = false, detail = '';
    try { killed = await M.check(p2); } catch (e) { detail = e.message.slice(0, 100); }
    ok('MUT ' + M.id + ' 变异被杀（缺陷复活）', killed, detail);
    await c2.close();
    fs.unlinkSync(f);
  }

  // ===== 新增异步入口考验：N 个未来入口只写业务语义 =====
  const N = await p.evaluate(async () => {
    const out = [];
    for (const n of [1, 3, 5, 10]) {
      const e0 = PagState.epoch;
      const pending = [];
      for (let i = 0; i < n; i++) pending.push(new Promise(res => setTimeout(() => res(PagTest.commit(e0, () => { PagState.items.push({ name: 'ghost' }); })), 20)));
      PagTest.newSession();
      const r = await Promise.all(pending);
      out.push({ n, accepted: r.filter(Boolean).length, rows: PagState.items.filter(x => x.name === 'ghost').length, base: PagState.items.length - PagState.items.filter(x => x.name === 'ghost').length });
      PagState.items = PagState.items.filter(x => x.name !== 'ghost');
    }
    return out;
  });
  ok('N 新增入口 1/3/5/10：过期提交恒 0', N.every(x => x.accepted === 0), JSON.stringify(N));
  ok('N 新增入口 1/3/5/10：列表恒不复活', N.every(x => x.rows === 0), JSON.stringify(N));

  // ===== 上游骨架交叉验证（Lottie 播放器） =====
  const p3 = await (await b.newContext({ viewport: { width: 1280, height: 820 } })).newPage();
  await p3.goto(LOTTIE); await p3.waitForTimeout(400);
  const cross = await p3.evaluate(() => {
    const l = document.getElementById('fileList');
    const d = document.createElement('div'); d.className = 'fileitem';
    d.innerHTML = '<span class="fname">x</span><button class="fdel">×</button>';
    l.appendChild(d); document.getElementById('sidebar').classList.add('show');
    const r = d.querySelector('.fdel').getBoundingClientRect();
    document.getElementById('confirmModal').hidden = false;
    document.getElementById('confirmCancel').focus();
    return { fdel: [Math.round(r.width), Math.round(r.height)] };
  });
  await p3.keyboard.press('Escape');
  cross.focus = await p3.evaluate(() => document.activeElement.id);
  ok('CROSS 上游 Lottie 播放器 .fdel ≥24×24', cross.fdel[0] >= 24 && cross.fdel[1] >= 24, JSON.stringify(cross));
  ok('CROSS 上游 Lottie 统一收尾归还焦点', cross.focus === 'btnClear' || cross.focus === 'btnOpen', JSON.stringify(cross));
  await p3.context().close();

  // ===== 静态接线可核查（防契约静默退化） =====
  ok('BUILD 换代接线在产品中（重跑构建不回退的前提）', /newEpoch\(\);\s+\/\/ 每个新意图都是新会话/.test(html));
  ok('BUILD 吸色提交携带 e0', /commit\(e0,\s*\(\)=>\{ state\.customBg/.test(html));
  ok('BUILD 产品与上游 CSS 逐字节一致', (() => {
    const up = fs.readFileSync(ROOT + '/apps/lottie-player/Lottie播放器.html', 'utf8');
    const css = up.slice(up.indexOf('<style>') + 7, up.indexOf('</style>'));
    return html.slice(html.indexOf('<style>') + 7, html.indexOf('</style>')) === css;
  })(), '骨架唯一来源');

  ok('总账 零外部请求', reqs.length === 0, reqs.slice(0, 3).join('|'));
  ok('总账 零页面/控制台报错', errs.length === 0, errs.slice(0, 4).join('|'));
  await b.close();
  const pass = R.filter(x => x.p).length;
  console.log(`\n==== 会话所有权契约专项 : ${pass}/${R.length} PASS ====`);
  fs.writeFileSync(path.join(os.tmpdir(), 'pag_contract_result.json'), JSON.stringify(R, null, 2));
  process.exit(pass === R.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
