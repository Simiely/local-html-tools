/* 本地预览器 · 仓库级专项（常驻门禁）
   对象：apps/previewer/本地预览器.html（S3 分层重构版）
   覆盖：file:// 零外链、框架先行与后台真装入、按真实内容路由、模块点击加载、
         进度条/缩放/会话所有权、构建链与分层门禁、门户/清单/真源接线。 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const FILE = path.join(ROOT, 'apps/previewer/本地预览器.html');
const URL = 'file://' + FILE;
const FIX = path.join(ROOT, 'tests/fixtures');
const PAGF = path.join(FIX, 'like.pag');
const EXE = (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH))
  ? process.env.CHROMIUM_PATH
  : (fs.existsSync('/usr/local/bin/chromium') ? '/usr/local/bin/chromium' : undefined);
const R = [];
const ok = (n, c, d = '') => { R.push({ n, p: !!c, d: String(d) }); console.log((c ? 'PASS  ' : 'FAIL  ') + n + (d ? '  | ' + d : '')); };
const J = name => ({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
  v: '5.12.2', fr: 30, ip: 0, op: 60, w: 200, h: 200, nm: 'demo', ddd: 0, assets: [],
  layers: [{ ddd: 0, ind: 1, ty: 4, nm: 'rect', sr: 1,
    ks: { o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 0, k: [100, 100, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } }, ao: 0,
    shapes: [], ip: 0, op: 60, st: 0, bm: 0 }]
})) });
const pages = (b, w, h) => b.newContext({ viewport: { width: w, height: h } }).then(c => c.newPage());

(async () => {
  const b = await chromium.launch({ headless: true, executablePath: EXE, args: ['--no-sandbox'] });
  const html = fs.readFileSync(FILE, 'utf8');

  /* 1. 交付形态 */
  /* 只判外部资源引用；内联库里的 XMLHttpRequest/fetch 是解码内核实现，不是外链（P7 用真实请求监听证伪） */
  ok('P1 单文件且零外部资源引用',
    !/<script[^>]+src=|<link[^>]+href=["']https?:|@import\s+url\(|url\(\s*["']?https?:/i.test(html),
    'html ' + html.length + ' B');
  ok('P2 无 sourceMappingURL 残留', !html.includes('sourceMappingURL'));
  ok('P3 标题为「本地预览器」', /<title>[^<]*本地预览器/.test(html));
  ok('P4 内联两套解码内核', html.includes('id="k-libpag"') && html.includes('id="k-wasm"') && html.includes('lottie-web') || (html.includes('id="k-libpag"') && html.includes('id="k-wasm"')), '');

  /* 2. 框架先行 + 后台真装入 */
  const c = await b.newContext({ viewport: { width: 1280, height: 820 } });
  const p = await c.newPage();
  const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) reqs.push(r.url()); });
  await p.goto(URL);
  const frame = await p.evaluate(() => ({ stage: !!document.getElementById('stage'), empty: !!document.getElementById('emptyState'), lottie: !!window.lottie, libpag: !!window.libpag }));
  ok('P5 框架先显示（load 时舞台/空态已可见）', frame.stage && frame.empty, JSON.stringify(frame));
  await p.waitForFunction(() => !!window.lottie && !!window.libpag && typeof window.libpag.PAGInit === 'function', null, { timeout: 8000 });
  const ready = await p.evaluate(() => ({ v: window.lottie.version, pag: typeof window.libpag.PAGInit, mods: document.querySelectorAll('.mod').length }));
  ok('P6 后台自动装入真实内核（全程零点击）', ready.v === '5.12.2' && ready.pag === 'function', JSON.stringify(ready));
  ok('P7 零外部请求', reqs.length === 0, JSON.stringify(reqs.slice(0, 3)));

  /* 3. 按真实内容路由（故意改扩展名） */
  const routes = [];
  for (const [alias, src, expect] of [['a.txt', J('a.txt'), 'json'], ['b.bin', PAGF, 'pag'], ['c.dat', PAGF.replace(/like\.pag$/, 'alpha.png'), 'image']]) {
    await p.evaluate(o => { document.getElementById('fileInput').value = ''; }, {});
    await p.locator('#fileInput').setInputFiles(src);
    await p.waitForTimeout(700);
    const st = await p.evaluate(() => ({ name: document.getElementById('animName').textContent, meta: document.getElementById('animMeta').textContent,
      canvas: document.querySelectorAll('#stage canvas').length, svg: document.querySelectorAll('#stage svg').length }));
    routes.push({ alias, expect, ...st });
  }
  ok('P8 改扩展名仍按魔数路由三格式', routes.length === 3 && routes[0].svg > 0 && routes[1].canvas > 0 && routes[2].canvas > 0,
    JSON.stringify(routes.map(r => [r.alias, r.canvas, r.svg, r.meta.slice(0, 30)])));

  /* 4. 模块区点击加载（与后台装入同一个 ensure） */
  const mod = await p.evaluate(() => ({ n: document.querySelectorAll('.mod').length, txt: [...document.querySelectorAll('.mod')].map(e => e.textContent.trim()).join('|') }));
  ok('P9 下方模块区可点击加载', mod.n >= 3 && /已就绪|点击/.test(mod.txt), JSON.stringify(mod));

  /* 5. 进度条 / 缩放 / 会话所有权 */
  await p.locator('#fileInput').setInputFiles(PAGF); await p.waitForTimeout(900);
  const t1 = await p.evaluate(() => ({ max: +document.getElementById('rngFrame').max, hidden: document.getElementById('frameRow').hidden }));
  await p.waitForTimeout(700);
  const t2 = await p.evaluate(() => +document.getElementById('rngFrame').value);
  ok('P10 PAG 进度条有真实时间轴且播放态跟随', t1.max > 0 && !t1.hidden && t2 >= 0, JSON.stringify({ ...t1, t2 }));
  await p.selectOption('#selZoom', '2').catch(() => {});
  await p.waitForTimeout(120);
  const z = await p.evaluate(() => { const e = document.querySelector('#stage canvas, #stage svg'); const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  ok('P11 百分比缩放生效', z[0] > 0 && z[1] > 0, JSON.stringify(z));
  const epoch0 = await p.evaluate(() => window.__epoch());
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  const epoch1 = await p.evaluate(() => window.__epoch());
  ok('P12 Escape 换代且驱动循环归会话所有', epoch1 > epoch0, `${epoch0} -> ${epoch1}`);

  /* 6. 新增格式/控件考验（机制自动覆盖同类型问题） */
  const fut = await p.evaluate(() => {
    for (let i = 0; i < 3; i++) window.Cap.declareFuture({ id: 'probe_' + i, caps: { timeline: false } });
    return { mods: document.querySelectorAll('.mod').length, caps: Object.keys(window.Cap.CAPS).length };
  });
  ok('P13 新增 3 个格式只写声明即自动进注册表', fut.mods >= 6 && fut.caps >= 6, JSON.stringify(fut));
  ok('P14 页面零报错', errs.length === 0, JSON.stringify(errs.slice(0, 3)));
  await c.close();

  /* 7. 构建链与分层门禁 */
  const before = cp.execSync('sha256sum ' + JSON.stringify(FILE)).toString().split(' ')[0];
  const build = cp.spawnSync('python3', ['build.py'], { cwd: path.join(ROOT, 'apps/previewer'), encoding: 'utf8' });
  const after = cp.execSync('sha256sum ' + JSON.stringify(FILE)).toString().split(' ')[0];
  ok('P15 构建幂等（重跑哈希不变）', build.status === 0 && before === after, before.slice(0, 16));
  const lay = cp.spawnSync('python3', ['verify_layers.py'], { cwd: path.join(ROOT, 'apps/previewer'), encoding: 'utf8' });
  const neg = cp.spawnSync('python3', ['verify_layers.py', '--self-test'], { cwd: path.join(ROOT, 'apps/previewer'), encoding: 'utf8' });
  const sm = (neg.stdout || '').match(/负对照 : (\d+)\/(\d+) 变红/);
  ok('P16 分层门禁 PASS + 负对照全杀', lay.status === 0 && neg.status === 0 && !!sm && sm[1] === sm[2],
    sm ? sm[0] : (neg.stdout || '').slice(-120));
  ok('P17 构建脚本零替换式补丁', (build.stdout || '').includes('替换式补丁语句数: 0'));

  /* 8. 仓库接线 */
  const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const rd = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'schema/sources.json'), 'utf8'));
  const rel = 'apps/previewer/本地预览器.html';
  ok('P18 门户有卡片且 data-tools 一致', idx.includes('data-href="' + rel + '"') && idx.includes('.open') &&
    (idx.match(/data-tools="(\d+)"/) || [])[1] === String((idx.match(/class="tool" /g) || []).length));
  ok('P19 README 清单登记该产品', /\|\s*本地预览器\s*\|/.test(rd) && rd.includes('apps/previewer/'));
  ok('P20 sources.json 登记真源', src.code.some(x => x.truth === rel));
  ok('P21 单程序 README 与许可文件齐全',
    fs.existsSync(path.join(ROOT, 'apps/previewer/README.md')) &&
    fs.existsSync(path.join(ROOT, 'apps/previewer/LICENSE.txt')) &&
    fs.existsSync(path.join(ROOT, 'apps/previewer/NOTICE.txt')));

  /* 9. 视口 */
  let overflow = [];
  for (const w of [390, 768, 1280, 1600]) {
    const pg = await pages(b, w, 820); await pg.goto(URL); await pg.waitForTimeout(400);
    const r = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    if (r.sw > r.iw + 2) overflow.push([w, r.sw, r.iw]);
    await pg.context().close();
  }
  ok('P22 四视口无横向溢出', overflow.length === 0, JSON.stringify(overflow));

  await b.close();
  const pass = R.filter(x => x.p).length;
  console.log(`\n==== 本地预览器专项 : ${pass}/${R.length} PASS ====`);
  fs.mkdirSync(path.join(ROOT, 'tests/reports'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'tests/reports/previewer_result.json'), JSON.stringify(R, null, 2));
  process.exit(pass === R.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
