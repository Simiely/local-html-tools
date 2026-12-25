#!/usr/bin/env python3
"""仓自有标准自检：把手写口径变成可机读断言（本地与 CI 同一份脚本）。

用法：python tools/verify-standard.py [--self-test] [--strict-baseline]
退出码：0 = PASS，1 = FAIL，2 = 用法错误。
"""
import argparse, json, re, sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FAVICON = ['favicon.svg', 'favicon-32x32.png', 'favicon.ico', 'apple-touch-icon.png',
           'icon-192.png', 'icon-512.png', 'manifest.webmanifest']

def text(rel):
    try: return (ROOT/rel).read_text(encoding='utf-8')
    except OSError: return ''

def j(rel):
    try: return json.loads((ROOT/rel).read_text(encoding='utf-8'))
    except (OSError, ValueError): return {}

def lum(h):
    c = [int(h[i:i+2], 16)/255 for i in (1,3,5)]
    c = [x/12.92 if x <= 0.04045 else ((x+0.055)/1.055)**2.4 for x in c]
    return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]

def contrast(a, b):
    x, y = sorted([lum(a), lum(b)], reverse=True)
    return (x+0.05)/(y+0.05)

class Portal(HTMLParser):
    def __init__(self):
        super().__init__()
        self.cards = []          # .tool[data-href] 的 href（唯一真源）
        self.opens = []          # 卡片内「打开工具」链接（唯一跳转入口）
        self.card_tags = []
        self.slots = []          # div.tool.slot 的属性
        self.data_tools = None
        self.head_links = []
        self.visible = []
        self._in_head = False
    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        cls = (d.get('class') or '').split()
        if tag == 'head': self._in_head = True
        if 'tool' in cls and 'slot' not in cls and 'data-href' in d:
            self.cards.append(d['data-href']); self.card_tags.append(tag)
        if tag == 'a' and 'open' in cls: self.opens.append(d.get('href'))
        if tag == 'div' and 'tool' in cls and 'slot' in cls: self.slots.append(d)
        if 'data-tools' in d: self.data_tools = d['data-tools']
        if self._in_head and tag == 'link' and (d.get('rel') or '') in ('icon','apple-touch-icon','manifest'):
            self.head_links.append(d)
    def handle_endtag(self, tag):
        if tag == 'head': self._in_head = False
    def handle_data(self, data):
        if not self._in_head and data.strip(): self.visible.append(data.strip())

def verify(strict=False):
    errs, skips = [], []
    def check(ok, msg):
        if not ok: errs.append(msg)

    tax, lock = j('schema/taxonomy.json'), j('schema/kit.lock.json')
    spec_ok = bool(lock.get('spec_version')) and re.fullmatch(r'\d+\.\d+\.\d+', str(lock.get('spec_version'))) is not None
    check(spec_ok, f"kit.lock.spec_version 非法：{lock.get('spec_version')}")
    check(tax.get('version') == lock.get('version'),
          f"KIT SKEW: taxonomy {tax.get('version')} / lock {lock.get('version')}")
    check('AGENTS.md' not in (tax.get('generated_files') or []),
          'AGENTS.md 仍在 generated_files（手写基线行会被生成器覆盖）')
    check((ROOT/'schema/sources.json').exists(), 'schema/sources.json 缺失（co_change 不生效）')

    agents = text('AGENTS.md')
    m = re.search(r'文档基线[^\n]*?(\d{4}-\d{2}-\d{2})[^\n]*?`([0-9a-f]{7,40})`', agents)
    check(m is not None, 'AGENTS.md 基线行缺日期或合法 commit hash')
    if m:
        date = m.group(1)
        cm = re.search(r'^## v[\d.]+ — (\d{4}-\d{2}-\d{2})', text('CHANGELOG.md'), re.M)
        check(cm is not None and cm.group(1) == date,
              f'AGENTS 基线日期 {date} 与 CHANGELOG 最新版本 {cm.group(1) if cm else "缺失"} 不一致')
        check(len(agents.split('\n')) <= 150, 'AGENTS.md 超过 150 行门面阈值')
        if strict:
            import subprocess
            r = subprocess.run(['git','-c','safe.directory=*','-C',str(ROOT),'cat-file','-e',m.group(2)+'^{commit}'],capture_output=True)
            check(r.returncode == 0, f"基线 commit {m.group(2)} 在本仓历史中不可达")
        else:
            skips.append(f"基线 {m.group(2)} 仅校验格式（深验用 --strict-baseline）")

    # ---- 门户：卡片 / 数量 / README 清单 / 占位卡 ----
    idx = ROOT/'index.html'
    check(idx.exists(), 'index.html 门户缺失')
    if idx.exists():
        p = Portal(); p.feed(idx.read_text(encoding='utf-8'))
        check(len(p.cards) >= 1, '门户没有工具卡片（空清单不能静默通过）')
        for h in p.cards:
            check(bool(h) and (ROOT/h).is_file(), f'门户卡片链接目标不存在或不是文件：{h}')
        rows = [l for l in text('README.md').split('\n') if l.startswith('| ') and 'apps/' in l]
        check(len(rows) == len(p.cards), f'README 程序清单 {len(rows)} 行 != 门户卡片 {len(p.cards)} 张')
        check(p.data_tools is not None and p.data_tools.isdigit() and int(p.data_tools) == len(p.cards),
              f'门户 data-tools 声明与实际卡片数 {len(p.cards)} 不符')
        # 交互契约：卡片只选中（非链接），只有 .open 跳转；首图由卡片单一真源驱动
        html = idx.read_text(encoding='utf-8')
        check(all(t != 'a' for t in p.card_tags),
              '卡片仍是 <a>（整卡点击会跳转；应为可聚焦 div + 独立 .open 链接）')
        check(len(p.opens) == len(p.cards) and sorted(p.opens) == sorted(p.cards),
              f'「打开工具」链接 {len(p.opens)} 个与卡片 {len(p.cards)} 张不一致')
        for ident in ['id="heroPrev"', 'id="heroNext"', 'id="heroCount"', 'id="heroUi"',
                      'id="heroCta"', 'id="heroDownload"']:
            check(ident in html, f'首图轮播缺 {ident}')
        check(html.count('class="hero-arrow"') == 2, '首图左右箭头不是恰好 2 个')
        check('class="switcher"' not in html and 'class="sw-btn"' not in html,
              '顶部横幅切换器未移除（箭头应在首图两侧）')
        check(".grid .tool[data-href]" in html,
              '轮播真源失效：首图未从卡片网格单一真源生成')
        check('.tool.is-active' in html, '缺卡片高亮态样式')
        scr = html.split('<script>')[-1].split('</script>')[0] if '<script>' in html else ''
        # 输出意图契约：产品必须具备唯一判定面 + 单一出口 + 新增入口接线点
        crop = (ROOT/'apps/image-cropper/图片裁剪工具.html').read_text(encoding='utf-8')
        check('const OutputContract =' in crop, '输出意图契约唯一判定面缺失')
        check('OutputContract.deliver(it,e)' in crop, '输出意图单一出口缺失')
        check("if(clean) return {mode:'pass-through',costs:[]};" in crop,
              '透传判定条件缺失（严格字节等价不成立）')
        check('window.__exportVia =' in crop, '新增入口接线点缺失')
        check('元数据全部保留' in crop, '透传的元数据/隐私属性未显式声明')
        check('非原文件质量档位' in crop and '按原图质量输出' not in crop,
              '质量文案仍冒充原文件质量档位')
        check('apps/' not in scr, '切换脚本里出现硬编码工具路径（第二份清单，会与卡片漂移）')
        # 每个工具自身界面 SVG：卡片 data-ui 与 symbol 一一对应（单一真源 + 定义点校验）
        uis = re.findall(r'data-ui="(#[a-z-]+)"', html)
        syms = re.findall(r'<symbol id="(ui-[a-z-]+)"', html)
        check(len(uis) == len(p.cards), f'卡片 data-ui {len(uis)} 个 != 卡片 {len(p.cards)} 张')
        check(all(u.startswith('#ui-') for u in uis), f'data-ui 命名不规范：{uis}')
        check(all(u[1:] in syms for u in uis), f'data-ui 指向的界面 symbol 缺失：{uis} / {syms}')
        check('class="ui-shot"' in html, '首图缺工具界面 SVG 容器')
        # 底部 caption 已废弃：序号与播报都收敛到 eyebrow 的 heroCount，不新增 UI
        check('id="heroCaption"' not in html and 'class="caption"' not in html,
              '门户仍有底部 caption（已废弃，序号与播报应在 heroCount）')
        check('id="heroCount" aria-live="polite"' in html,
              '序号播报缺失：删 caption 后 heroCount 必须接管 aria-live')
        check("closest('a')" in scr, '卡片点击未排除内部链接（点打开工具会被当成选中）')
        check(not re.search(r'共\s*\d+\s*个', idx.read_text(encoding='utf-8')),
              '门户出现旧的「共 N 个」数量声明（数量只允许 data-tools 一处）')
        for s in p.slots:
            check(s.get('aria-hidden') == 'true', '占位卡缺 aria-hidden（会被读屏当成工具）')
        check('怎么加新工具' not in ' '.join(p.visible),
              '开发者维护说明出现在用户门户（应放 README / DEVELOPMENT）')
        check((ROOT/'.nojekyll').exists(), '.nojekyll 缺失（Pages 会用 Jekyll 处理 _ 开头目录）')

        # ---- favicon 全套声明与产物 ----
        for f in FAVICON:
            check((ROOT/f).is_file(), f'favicon 产物缺失：{f}')
        rels = {l.get('rel'): l.get('href') for l in p.head_links if l.get('rel') == 'icon'}
        hrefs = [l.get('href') for l in p.head_links]
        for want in ['favicon.svg','favicon-32x32.png','favicon.ico','apple-touch-icon.png','manifest.webmanifest']:
            check(want in hrefs, f'index.html head 未显式声明 {want}')
        mf = j('manifest.webmanifest')
        check(bool(mf.get('theme_color')) and bool(mf.get('background_color')),
              'manifest 缺 theme_color / background_color')
        check(len(mf.get('icons') or []) == 2, 'manifest 图标集不是 192+512 两档')
        check('prefers-color-scheme' in (ROOT/'favicon.svg').read_text(encoding='utf-8'),
              'favicon.svg 未适配 prefers-color-scheme')

        # ---- 语义 token 对比度（WCAG 2.2 AA 可机算部分）----
        css = idx.read_text(encoding='utf-8')
        toks = dict(re.findall(r'(--[a-z-]+)\s*:\s*(#[0-9a-fA-F]{6})', css))
        pairs = [('--ink','--bg',4.5), ('--muted','--card',4.5),
                 ('--accent','--bg',3.0), ('--line','--card',3.0), ('--on-accent','--accent',3.0)]
        for a,b,th in pairs:
            if a in toks and b in toks:
                v = contrast(toks[a],toks[b])
                check(v >= th, f'{a}/{b} 对比度 {v:.2f}:1 < {th}:1（token 回归）')

    wf = text('.github/workflows/repo-check.yml')
    check('tests/gate_release.py' in wf, 'CI 未接入仓自有门禁 gate_release.py')
    check('fetch-depth: 0' in wf and '--changed-since' in wf,
          'A 档 CI 缺 fetch-depth: 0 或 --changed-since（co_change 会静默失效）')
    check('generate.py --root . --check' in wf, 'CI 缺 GENERATE CHECK')
    check('update-repo-kit.ps1 -Check' in wf, 'CI 缺 KIT LOCK 检查')
    check('DEVELOPMENT.md' in wf and 'CHANGELOG.md' in wf,
          "CI 的 PR paths 未覆盖 DEVELOPMENT.md / CHANGELOG.md")

    # ---- 门禁步数漂移：机器检查扩步数时，文档与 CI step 名必须同步 ----
    gate = text('tests/gate_release.py')
    # 静态步数 = run() 条目 + 手动 R.append 条目 + for 循环展开的额外次数
    n_run = len(re.findall(r'R\.append\(run\(', gate))
    n_manual = len(re.findall(r"R\.append\(\{'name'", gate))
    loop = re.search(r'for f in \[([^\]]+)\]', gate)
    loop_n = len(re.findall(r"'[^']+'", loop.group(1))) if loop else 0
    steps = n_run + n_manual + (loop_n - 1 if loop_n else 0)
    ag = text('AGENTS.md')
    check(f'{steps}/{steps} 发布门禁' in ag,
          f'门禁步数漂移：gate_release.py 有 {steps} 步，AGENTS 未写 {steps}/{steps} 发布门禁')
    check(f'Release gate (single entry, {steps} checks)' in wf,
          f'门禁步数漂移：CI step 名未同步为 {steps} checks')
    # 一坑一篇：docs/问题记录/ 的页面必须挂到 docs/index.md（check_repo 的 ORPHAN 规则）
    # 维护流程不再复述门禁数字：数字的唯一副本在 AGENTS / CI，由上面的断言同步
    dev = text('DEVELOPMENT.md')
    flow = dev.split('## 维护流程', 1)[-1]   # 只管流程段；历史条目里的 17/17 是当时的事实证据，不改
    check('失败修到全绿' in flow and '17/17' not in flow and '5 项正对照' not in flow,
          '维护流程数字漂移：DEVELOPMENT 维护流程仍写死旧门禁数字')
    rec = sorted((ROOT/'docs/问题记录').glob('*.md'))
    di = text('docs/index.md')
    for f in rec:
        check(f.name in di, f'一坑一篇未挂索引：docs/问题记录/{f.name}')

    # ---- 统一预览器：构建链、分层门禁、门户卡片与真源接线 ----
    pv = ROOT / 'apps/previewer'
    pv_html = pv / '本地预览器.html'
    for f in ['本地预览器.html', 'src/app.js', 'src/shell.html', 'build.py', 'verify_layers.py']:
        check((pv / f).is_file(), f'统一预览器构建链缺失：apps/previewer/{f}')
    check('data-href="apps/previewer/本地预览器.html"' in text('index.html'),
          '统一预览器卡片未接进门户（合并后门户应只有 2 张卡片）')
    check(any(x.get('truth') == 'apps/previewer/本地预览器.html' for x in j('schema/sources.json').get('code', [])),
          '统一预览器真源未登记 schema/sources.json')
    if (pv / 'verify_layers.py').is_file():
        import subprocess
        rl = subprocess.run([sys.executable, str(pv / 'verify_layers.py')], capture_output=True, text=True)
        check(rl.returncode == 0 and '分层门禁 : PASS' in rl.stdout,
              '分层门禁实跑未通过（L0–L5 单向依赖 / 唯一写入点 / 唯一意图入口 / 唯一投影入口）')
        rn = subprocess.run([sys.executable, str(pv / 'verify_layers.py'), '--self-test'], capture_output=True, text=True)
        check(rn.returncode == 0 and '变红' in rn.stdout,
              '分层门禁实跑负对照未全杀')

    # ---- CI 环境漂移：测试脚本不得硬编码本机 Chromium 路径；截图差分依赖须声明 ----
    for cjs in sorted((ROOT / 'tests').glob('*.cjs')):
        src_t = cjs.read_text(encoding='utf-8')
        if 'chromium.launch(' in src_t:
            check('CHROMIUM_PATH' in src_t,
                  f'CI 环境漂移：{cjs.name} 的 chromium.launch 未使用 CHROMIUM_PATH（本机路径在 CI 不存在）')
    check(bool(re.search(r'^numpy>=', text('requirements.txt'), re.M)),
          'K14 截图差分依赖 numpy 未在 requirements.txt 声明（CI 用 -r requirements.txt 安装）')

    # ---- 会话所有权与骨架目标尺寸（PAG / Lottie 共用契约） ----
    pag = ROOT/'apps/pag-player/PAG播放器.html'
    lot = ROOT/'apps/lottie-player/Lottie播放器.html'
    if pag.is_file() and lot.is_file():
        pt, lt = pag.read_text(encoding='utf-8'), lot.read_text(encoding='utf-8')
        check('newEpoch();                         // 每个新意图都是新会话' in pt,
              'PAG 内核缺会话换代接线（在途结果可提交，官方 destroy 契约被破坏）')
        check('commit(e0,()=>{ state.customBg' in pt,
              'PAG 吸色提交未携带发起时世代号（过期结果可写当前会话）')
        check('min-width:24px; height:24px' in pt and 'min-width:24px; height:24px' in lt,
              '骨架目标尺寸回归：.fdel 命中区 <24×24（WCAG 2.5.8），两个工具需同时满足')

    return errs, skips

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--self-test', action='store_true', help='正对照：逐项破坏并确认断言真的会红')
    ap.add_argument('--strict-baseline', action='store_true')
    a = ap.parse_args()
    if a.self_test:
        cases = [
            ('AGENTS.md', r'> 📌 \*\*文档基线\*\*[^\n]*', '> 📌 **文档基线**：未完成', '基线行', True),
            ('index.html', 'data-tools="2"', 'data-tools="9"', 'data-tools', False),
            ('index.html', '<link rel="icon" type="image/svg+xml" href="favicon.svg">', '', 'favicon.svg', False),
            ('index.html', '--on-accent:#1a120d', '--on-accent:#fff6ea', '对比度', False),
            ('index.html', '<span class="chip is-on">全部</span>',
             '<span class="chip is-on">全部</span><p>怎么加新工具</p>', '开发者维护说明', False),
            ('index.html', ".grid .tool[data-href]", ".grid .nothing", '轮播真源', False),
            ('apps/image-cropper/图片裁剪工具.html', 'const OutputContract =', 'const NoContract =', '输出意图契约', False),
            ('index.html', 'id="heroCount" aria-live="polite"', 'id="heroCount"', '序号播报', False),
            ('AGENTS.md', '31/31 发布门禁', '30/30 发布门禁', '门禁步数', False),
            ('DEVELOPMENT.md', '失败修到全绿', '失败修到 17/17', '维护流程数字', False),
            ('apps/pag-player/PAG播放器.html', 'newEpoch();                         // 每个新意图都是新会话', '', '会话换代', False),
            ('apps/lottie-player/Lottie播放器.html', 'min-width:24px; height:24px', 'min-width:24px;', '骨架目标尺寸', False),
            ('index.html', 'data-href="apps/previewer/本地预览器.html"', 'data-href="apps/image-cropper/图片裁剪工具.html"', '统一预览器卡片', False),
            ('schema/sources.json', '"truth": "apps/previewer/本地预览器.html"', '"truth": "apps/previewer/不存在.html"', '统一预览器真源', False),
            ('apps/previewer/src/app.js', '  // @layer L1\n  function reduce', '  function reduce', '分层门禁实跑', False),
            ('tests/test_preview_display.cjs',
             'const EXE = (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH))\n  ? process.env.CHROMIUM_PATH : (fs.existsSync(\'/usr/local/bin/chromium\') ? \'/usr/local/bin/chromium\' : undefined);',
             'const EXE = \'/usr/local/bin/chromium\';', 'CI 环境漂移', False),
            ('requirements.txt', 'numpy>=1.26', '# numpy>=1.26', '截图差分依赖', False),
        ]
        ok = True
        for rel, pat, rep, kw, is_regex in cases:
            p = ROOT/rel; orig = p.read_text(encoding='utf-8')
            # 非正规定正对照一律字面匹配，避免 pat 里的 + / . 被当成量词假通过
            broken, n = re.subn(pat if is_regex else re.escape(pat), lambda m: rep, orig, count=1)
            try:
                p.write_text(broken, encoding='utf-8')
                errs, _ = verify()
                hit = n > 0 and any(kw in e for e in errs)
            finally:
                p.write_text(orig, encoding='utf-8')
            print(f'  {"PASS" if hit else "FAIL"}  正对照 [{kw}] → {"已变红" if hit else "断言从未红过"}')
            ok &= hit
        print('SELF TEST: ' + (f'PASS（{len(cases)} 项正对照全部变红）' if ok else 'FAIL'))
        return 0 if ok else 1
    errs, skips = verify(a.strict_baseline)
    for s in skips: print('SKIP:', s)
    if errs:
        for e in errs: print('ERROR:', e)
        print('STANDARD CHECK: FAIL')
        return 1
    print('STANDARD CHECK: PASS')
    return 0

if __name__ == '__main__':
    sys.exit(main())
