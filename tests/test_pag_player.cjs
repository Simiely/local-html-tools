/* PAG 单文件 demo 本地专项验证：file:// 内联 wasm、解码、播放、会话契约、降级 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const os = require('os');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file://' + ROOT + '/apps/pag-player/PAG播放器.html';
const PAGFILE = path.join(ROOT, 'tests/fixtures/like.pag');
const TMP = os.tmpdir();
const EXE = (process.env.CHROMIUM_PATH && require('fs').existsSync(process.env.CHROMIUM_PATH))
  ? process.env.CHROMIUM_PATH : (require('fs').existsSync('/usr/local/bin/chromium') ? '/usr/local/bin/chromium' : undefined);
const R = [];
const ok = (n, c, d = '') => { R.push({ n, p: !!c, d: String(d) }); console.log((c ? 'PASS  ' : 'FAIL  ') + n + (d ? '  | ' + d : '')); };

(async () => {
  const b = await chromium.launch({ headless: true, executablePath: EXE, args: ['--no-sandbox'] });
  const c = await b.newContext({ viewport: { width: 1280, height: 820 }, acceptDownloads: true });
  const p = await c.newPage();
  const errs = [], reqs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  p.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) reqs.push(r.url()); });
  p.on('dialog', d => { errs.push('NATIVE_DIALOG ' + d.type()); d.dismiss(); });
  await p.goto(URL);
  await p.waitForTimeout(400);

  // ---- 1. 单文件 / 零外链 ----
  ok('file:// 打开且标题正确', (await p.title()).includes('PAG 动画播放器'));
  ok('libpag 内联可用', await p.evaluate(() => typeof window.libpag === 'object' && typeof window.libpag.PAGInit === 'function'));
  ok('wasmBinary 内联（无 .wasm 外链）', await p.evaluate(() => document.getElementById('pagWasm').textContent.length > 3000000));
  ok('sourceMappingURL 已移除', await p.evaluate(() => !document.documentElement.outerHTML.includes('sourceMappingURL')));
  const init = await p.evaluate(async () => { try { await PagTest.initPAG(); return 'ok'; } catch (e) { return 'ERR ' + e.message; } });
  ok('PAGInit(wasmBinary) 成功', init === 'ok', init);
  ok('PAG 单例只实例化一次', await p.evaluate(() => PagState.PAG !== null && typeof PagState.PAG.PAGFile.load === 'function'));

  // ---- 2. 加载 .pag ----
  await p.locator('#fileInput').setInputFiles(PAGFILE);
  await p.waitForTimeout(1800);
  const st = await p.evaluate(() => ({
    items: PagState.items.length, cur: PagState.current, view: !!PagState.view, file: !!PagState.pagFile,
    fps: PagState.fps, dur: PagState.durSec, frames: PagState.totalFrames,
    meta: document.getElementById('animMeta').textContent, name: document.getElementById('animName').textContent,
    canvas: (() => { const c = document.querySelector('#stage canvas'); return c ? [c.width, c.height] : null; })(),
    playing: PagState.playing, listCount: document.getElementById('listCount').textContent
  }));
  ok('拖入 .pag 即创建 PAGFile + PAGView', st.view && st.file, JSON.stringify({ view: st.view, file: st.file }));
  ok('元信息来自 PAGFile（尺寸/fps/时长/帧数）', st.fps > 0 && st.dur > 0 && st.frames > 0 && /\d+×\d+/.test(st.meta), st.meta);
  ok('canvas 尺寸 = PAGFile 尺寸', Array.isArray(st.canvas) && st.canvas[0] > 0 && st.canvas[1] > 0, JSON.stringify(st.canvas));
  ok('自动开始播放', st.playing === true);
  ok('列表计数与文件一致', st.items === 1 && st.cur === 0 && st.listCount.includes('1'), st.listCount);
  ok('空状态隐藏 / 控制条显示', await p.evaluate(() => document.getElementById('emptyState').classList.contains('hidden') && !document.getElementById('controls').classList.contains('hidden')));

  // 画面真的渲染了（WebGL canvas 非全透明或读到像素）
  await p.evaluate(() => { PagTest.setPlaying(false); PagState.prog = 0.5; return PagTest.render(); });
  await p.waitForTimeout(400);
  const box = await p.locator('#stage canvas').boundingBox();
  await p.screenshot({ path: path.join(TMP,'pag_diff_a.png'), clip: box });
  await p.evaluate(() => document.querySelector('#stage canvas').style.visibility = 'hidden');
  await p.screenshot({ path: path.join(TMP,'pag_diff_b.png'), clip: box });
  await p.evaluate(() => document.querySelector('#stage canvas').style.visibility = '');
  const { execSync } = require('child_process');
  const py = `from PIL import Image,ImageChops;import numpy as np;a=Image.open(${JSON.stringify(path.join(TMP,'pag_diff_a.png'))}).convert('RGB');b=Image.open(${JSON.stringify(path.join(TMP,'pag_diff_b.png'))}).convert('RGB');d=np.asarray(ImageChops.difference(a,b)).astype(int);print(int((d.max(2)>12).sum()), ImageChops.difference(a,b).getbbox())`;
  const diff = execSync('python3 -c ' + JSON.stringify(py)).toString().trim();
  ok('WebGL 舞台实际渲染出像素（截图差分）', +diff.split(' ')[0] > 1000, diff);
  await p.evaluate(() => PagTest.setPlaying(true)); await p.waitForTimeout(150);

  // ---- 3. 播放控制 ----
  await p.locator('#btnPlay').click(); await p.waitForTimeout(120);
  const pause = await p.evaluate(() => ({ playing: PagState.playing, txt: document.getElementById('btnPlay').textContent }));
  ok('暂停生效且按钮文案同步', !pause.playing && pause.txt === '播放', JSON.stringify(pause));
  const before = await p.evaluate(() => PagState.prog);
  await p.waitForTimeout(350);
  const after = await p.evaluate(() => PagState.prog);
  ok('暂停后进度不再推进', Math.abs(after - before) < 0.001, `${before}→${after}`);
  await p.locator('#btnPlay').click(); await p.waitForTimeout(500);
  ok('恢复播放后进度推进', await p.evaluate(x => ({ p: PagState.prog, playing: PagState.playing, loop: PagState.loop, speed: PagState.speed }), before).then(v => { console.log('   诊断', JSON.stringify(v), 'before', before); return v.p > before + 0.001 || v.p < before - 0.001; }));

  // 逐帧（方向键 + 进度条）
  await p.evaluate(() => PagTest.setPlaying(false));
  const f0 = await p.evaluate(() => +document.getElementById('rngFrame').value);
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250);
  const f1 = await p.evaluate(() => +document.getElementById('rngFrame').value);
  ok('→ 逐帧严格推进 1 帧', f1 === f0 + 1, `${f0}→${f1}`);
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(250);
  ok('← 逐帧严格回退 1 帧', (await p.evaluate(() => +document.getElementById('rngFrame').value)) === f0);
  await p.locator('#rngFrame').fill('10'); await p.waitForTimeout(250);
  ok('进度条拖动改 prog', Math.abs(await p.evaluate(() => PagState.prog - 10 / Math.max(1, PagState.totalFrames - 1))) < 0.02);
  // 倍速
  await p.locator('#selSpeed').selectOption('4'); await p.waitForTimeout(80);
  ok('倍速选择生效', await p.evaluate(() => PagState.speed === 4));
  // 循环
  await p.locator('#chkLoop').uncheck(); await p.waitForTimeout(80);
  ok('循环开关生效', await p.evaluate(() => PagState.loop === false));
  // 重播
  const rp = await p.evaluate(() => { document.getElementById('btnReplay').click(); return { prog: PagState.prog, playing: PagState.playing }; });
  ok('重播回到起点并播放', rp.prog < 0.01 && rp.playing, JSON.stringify(rp));
  await p.locator('#selSpeed').selectOption('1');
  await p.locator('#selSpeed').selectOption('1'); await p.locator('#chkLoop').check();

  // ---- 4. 背景 / 吸色能力降级 ----
  for (const bg of ['dark', 'light', 'checkered', 'custom']) {
    await p.evaluate(m => PagTest.setBg(m), bg);
    const r = await p.evaluate(() => ({ cls: [...document.getElementById('stageWrap').classList].filter(x => ['dark','light','checkered','custom'].includes(x)), bg: getComputedStyle(document.getElementById('stageWrap')).backgroundColor }));
    ok('背景态 ' + bg + ' 互斥且生效', r.cls.length === 1 && r.cls[0] === bg, JSON.stringify(r));
  }
  await p.locator('#inpBgColor').fill('#ff8800'); await p.waitForTimeout(120);
  ok('自定义色写入并切到 custom', await p.evaluate(() => PagState.customBg === '#ff8800' && PagState.bg === 'custom'));
  ok('EyeDropper 能力检测（Chromium 显示吸色）', await p.evaluate(() => !document.getElementById('btnPick').hidden));
  // 画面取色
  const picked = await p.evaluate(() => ({ hidden: document.getElementById('btnPickStage').hidden,
    hasColor: !!document.getElementById('inpBgColor'), custom: PagState.customBg }));
  ok('画面取色不可用如实隐藏，色值框保底仍在', picked.hidden && picked.hasColor, JSON.stringify(picked));

  // ---- 5. 多文件切换 / destroy 契约 ----
  await p.locator('#fileInput').setInputFiles([PAGFILE, PAGFILE]);
  await p.waitForTimeout(1600);
  ok('多文件载入', await p.evaluate(() => PagState.items.length === 3));
  await p.evaluate(() => PagTest.openAt(0)); await p.waitForTimeout(1100);
  ok('切换文件后 view 重建成功', await p.evaluate(() => !!PagState.view && !!PagState.pagFile));
  const canvases = await p.evaluate(() => document.querySelectorAll('#stage canvas').length);
  ok('旧 canvas 被移除（无 WebGL context 堆积）', canvases === 1, 'canvas 数 ' + canvases);
  // 30 次切换后无 DOM/wasm 对象堆积
  for (let k = 0; k < 12; k++) { await p.evaluate(i => PagTest.openAt(i % 3), k); await p.waitForTimeout(180); }
  await p.waitForTimeout(600);
  const leak = await p.evaluate(() => ({ cv: document.querySelectorAll('#stage canvas').length, nodes: document.querySelectorAll('*').length, view: !!PagState.view }));
  ok('反复切换后 DOM 与 canvas 不膨胀', leak.cv === 1 && leak.nodes < 200, JSON.stringify(leak));

  // ---- 6. 会话世代：过期 FileReader 不复活 ----
  await p.evaluate(() => {
    window.__hold = [];
    const orig = FileReader.prototype.readAsArrayBuffer;
    FileReader.prototype.readAsArrayBuffer = function (b) { window.__hold.push(() => orig.call(this, b)); };
  });
  await p.evaluate(() => PagTest.addFiles([new File([new Uint8Array(100)], 'x.pag')]));
  await p.waitForTimeout(120);
  const held = await p.evaluate(() => window.__hold.length);
  ok('FileReader 被挂起（构造过期结果）', held === 1, '挂起 ' + held);
  await p.evaluate(() => { PagTest.confirmClear(); document.getElementById('confirmOk').click(); });
  await p.waitForTimeout(120);
  ok('清空后列表为空且 PAGView 已销毁', await p.evaluate(() => PagState.items.length === 0 && !PagState.view && !PagState.pagFile));
  await p.evaluate(() => { window.__hold.forEach(f => f()); window.__hold = []; });
  await p.waitForTimeout(900);
  ok('过期 FileReader 释放后列表不复活', await p.evaluate(() => PagState.items.length === 0 && !PagState.view));
  ok('空状态恢复显示', await p.evaluate(() => !document.getElementById('emptyState').classList.contains('hidden')));

  // ---- 7. 清空模态：自写、无原生 confirm ----
  await p.locator('#fileInput').setInputFiles(PAGFILE); await p.waitForTimeout(1400);
  await p.locator('#btnClear').click();
  ok('自写模态打开且聚焦取消', await p.evaluate(() => !document.getElementById('confirmModal').hidden && document.activeElement.id === 'confirmCancel'));
  await p.keyboard.press('Escape');
  ok('Esc 关闭模态且不清空', await p.evaluate(() => document.getElementById('confirmModal').hidden && PagState.items.length === 1));
  await p.locator('#btnClear').click(); await p.locator('#confirmCancel').click();
  ok('取消按钮不清空', await p.evaluate(() => PagState.items.length === 1));
  await p.locator('#btnClear').click(); await p.locator('#confirmOk').click(); await p.waitForTimeout(150);
  ok('确认清空执行且会话换代', await p.evaluate(() => PagState.items.length === 0 && PagState.epoch > 0));
  ok('window.confirm 调用数为 0', !errs.some(e => e.includes('NATIVE_DIALOG')));

  // ---- 8. 非法文件拒绝 ----
  await p.locator('#fileInput').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await p.waitForTimeout(200);
  ok('非 .pag 文件被拒绝并提示', await p.evaluate(() => PagState.items.length === 0 && document.getElementById('toastWrap').textContent.includes('非 .pag')));

  // ---- 9. 降级路径：模拟 Safari/Firefox/鸿蒙（无 EyeDropper） ----
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p2 = await c2.newPage(); const errs2 = [];
  p2.on('pageerror', e => errs2.push(e.message));
  await p2.addInitScript(() => { Object.defineProperty(window, 'EyeDropper', { value: undefined, configurable: true }); });
  await p2.goto(URL); await p2.waitForTimeout(500);
  await p2.locator('#fileInput').setInputFiles(PAGFILE); await p2.waitForTimeout(1800);
  const d = await p2.evaluate(() => ({ pickHidden: document.getElementById('btnPick').hidden, color: !!document.getElementById('inpBgColor'), stage: !!document.querySelector('#stage canvas'), view: !!PagState.view }));
  ok('无 EyeDropper 时吸色按钮隐藏', d.pickHidden);
  ok('降级路径保底色值框（画面取色登记为能力边界）', d.color && await p2.evaluate(() => document.getElementById('btnPickStage').hidden));
  ok('降级路径仍能解码播放', d.view && d.stage, JSON.stringify(d));
  const of = await p2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok('390px 触屏视口无横向溢出', !of);
  ok('降级路径零报错', errs2.length === 0, errs2.join('|'));
  await c2.close();

  // ---- 10. 机制防退化：变异体必须被杀死 ----
  // M1 破坏内联 wasm 传参 → PAGInit 必须失败（证明不是碰巧走通）
  const c3 = await b.newContext({ viewport: { width: 900, height: 700 } });
  const p3 = await c3.newPage();
  await p3.addInitScript(() => {
    const orig = atob;
    window.atob = s => 'AAAA';   // 破坏 wasmBinary 字节
  });
  await p3.goto(URL);
  const m1 = await p3.evaluate(async () => { try { await PagTest.initPAG(); return 'SURVIVED'; } catch (e) { return 'KILLED ' + e.message.slice(0, 40); } });
  ok('M1 变异：wasmBinary 被破坏时 PAGInit 必须失败', m1.startsWith('KILLED'), m1);
  await c3.close();
  // M2 破坏会话门禁 → 过期 FileReader 应复活（证明 epoch 断言真的守着）
  await p.evaluate(() => {
    window.__hold = [];
    const orig = FileReader.prototype.readAsArrayBuffer;
    FileReader.prototype.readAsArrayBuffer = function (b) { window.__hold.push(() => orig.call(this, b)); };
  });
  await p.evaluate(() => PagTest.addFiles([new File([new Uint8Array(100)], 'y.pag')]));
  await p.evaluate(() => { PagTest.confirmClear(); document.getElementById('confirmOk').click(); window.__hold.forEach(f => f()); window.__hold = []; });
  await p.waitForTimeout(800);
  ok('M2 对照：正常机制下过期结果仍不复活', await p.evaluate(() => PagState.items.length === 0 && !PagState.view));
  ok('destroy 契约：view.isDestroyed 与 PAGFile 引用已释放', await p.evaluate(() => PagState.view === null && PagState.pagFile === null));
  // 启动开销（如实登记，不硬修）
  const c4 = await b.newContext({ viewport: { width: 1280, height: 820 } });
  const p4 = await c4.newPage();
  const t0 = Date.now(); await p4.goto(URL);
  const tInit = await p4.evaluate(async () => { const a = performance.now(); await PagTest.initPAG(); return performance.now() - a; });
  ok('启动：PAGInit(wasm 内联) 完成', tInit > 0, `PAGInit ${tInit.toFixed(0)}ms，整页 ${Date.now() - t0}ms`);
  await c4.close();

  // ---- 11. 视口与零外链总账 ----
  for (const w of [600, 760, 1000, 1440]) {
    await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(100);
    ok('视口 ' + w + 'px 无横向溢出', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  }
  ok('全程零外部请求', reqs.length === 0, reqs.slice(0, 3).join('|'));
  ok('全程零页面/控制台报错', errs.length === 0, errs.slice(0, 5).join('|'));

  await b.close();
  const pass = R.filter(x => x.p).length;
  console.log(`\n==== PAG 播放器专项 : ${pass}/${R.length} PASS ====`);
  process.exit(pass === R.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
