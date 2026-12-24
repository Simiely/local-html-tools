#!/usr/bin/env python3
"""仓自有标准自检：把手写口径变成可机读断言（本地与 CI 同一份脚本）。

用法：python tools/verify-standard.py [--self-test]
退出码：0 = PASS，1 = FAIL，2 = 用法错误。
"""
import argparse, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CHECKS = []

def check(ok, msg, errs):
    if not ok: errs.append(msg)

def text(rel):
    try: return (ROOT/rel).read_text(encoding='utf-8')
    except OSError as e:
        return ''

def j(rel):
    try: return json.loads((ROOT/rel).read_text(encoding='utf-8'))
    except (OSError, ValueError): return {}

def verify(strict=False):
    errs, skips = [], []
    tax, lock = j('schema/taxonomy.json'), j('schema/kit.lock.json')
    spec_ok = bool(lock.get('spec_version')) and re.fullmatch(r'\d+\.\d+\.\d+', str(lock.get('spec_version'))) is not None
    check(spec_ok, f"kit.lock.spec_version 非法：{lock.get('spec_version')}", errs)
    check(tax.get('version') == lock.get('version'),
          f"KIT SKEW: taxonomy {tax.get('version')} / lock {lock.get('version')}", errs)
    check('AGENTS.md' not in (tax.get('generated_files') or []),
          'AGENTS.md 仍在 generated_files（手写基线行会被生成器覆盖）', errs)
    check((ROOT/'schema/sources.json').exists(), 'schema/sources.json 缺失（co_change 不生效）', errs)

    agents = text('AGENTS.md')
    m = re.search(r'文档基线[^\n]*?(\d{4}-\d{2}-\d{2})[^\n]*?`([0-9a-f]{7,40})`', agents)
    check(m is not None, 'AGENTS.md 基线行缺日期或合法 commit hash', errs)
    if m:
        date = m.group(1)
        cl = text('CHANGELOG.md')
        cm = re.search(r'^## v[\d.]+ — (\d{4}-\d{2}-\d{2})', cl, re.M)
        check(cm is not None and cm.group(1) == date,
              f'AGENTS 基线日期 {date} 与 CHANGELOG 最新版本 {cm.group(1) if cm else "缺失"} 不一致', errs)
        check(len(agents.split('\n')) <= 150, 'AGENTS.md 超过 150 行门面阈值', errs)
        if strict:
            import subprocess
            r = subprocess.run(['git','-c','safe.directory=*','-C',str(ROOT),'cat-file','-e',m.group(2)+'^{commit}'],capture_output=True)
            check(r.returncode == 0, f"基线 commit {m.group(2)} 在本仓历史中不可达", errs)
        else:
            skips.append(f"基线 {m.group(2)} 仅校验格式（深验用 --strict-baseline）")

    # 门户一致性：每个工具都有 HTML，且 README 清单与卡片数一致（新增程序不漏索引）
    from html.parser import HTMLParser
    idx = ROOT/'index.html'
    check(idx.exists(), 'index.html 门户缺失', errs)
    if idx.exists():
        class P(HTMLParser):
            def __init__(self): super().__init__(); self.hrefs=[]; self.cards=0
            def handle_starttag(self, tag, attrs):
                d=dict(attrs)
                if tag=='a' and 'tool' in (d.get('class') or '').split():
                    self.cards+=1; self.hrefs.append(d.get('href'))
        pr=P(); pr.feed(idx.read_text(encoding='utf-8'))
        check(pr.cards>=1, '门户没有工具卡片（空清单不能静默通过）', errs)
        for h in pr.hrefs:
            check(bool(h) and (ROOT/h).is_file(), f'门户卡片链接目标不存在或不是文件：{h}', errs)
        rows=[l for l in text('README.md').split('\n') if l.startswith('| ') and 'apps/' in l]
        check(len(rows)==pr.cards,
              f'README 程序清单 {len(rows)} 行 != 门户卡片 {pr.cards} 张', errs)
        import re as _re
        m=_re.search(r'共 (\d+) 个', idx.read_text(encoding='utf-8'))
        check(m is not None and int(m.group(1))==pr.cards,
              f'门户「共 N 个」声明与实际卡片数 {pr.cards} 不符', errs)
        check((ROOT/'.nojekyll').exists(), '.nojekyll 缺失（Pages 会用 Jekyll 处理 _ 开头目录）', errs)

    wf = text('.github/workflows/repo-check.yml')
    check('tests/gate_release.py' in wf, 'CI 未接入仓自有门禁 gate_release.py', errs)
    check('fetch-depth: 0' in wf and '--changed-since' in wf,
          'A 档 CI 缺 fetch-depth: 0 或 --changed-since（co_change 会静默失效）', errs)
    check('generate.py --root . --check' in wf, 'CI 缺 GENERATE CHECK', errs)
    check('update-repo-kit.ps1 -Check' in wf, 'CI 缺 KIT LOCK 检查', errs)
    check('DEVELOPMENT.md' in wf and 'CHANGELOG.md' in wf,
          "CI 的 PR paths 未覆盖 DEVELOPMENT.md / CHANGELOG.md", errs)
    return errs, skips

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--self-test', action='store_true', help='正对照：确认断言真的会红')
    ap.add_argument('--strict-baseline', action='store_true')
    a = ap.parse_args()
    if a.self_test:
        # 正对照：把基线行改坏（内存副本），确认 verify 会报错
        orig = (ROOT/'AGENTS.md').read_text(encoding='utf-8')
        # 正对照：把基线行整行替换为无日期/无 hash 的坏行，再恢复
        broken = re.sub(r'> 📌 \*\*文档基线\*\*[^\n]*', '> 📌 **文档基线**：未完成', orig, count=1)
        try:
            (ROOT/'AGENTS.md').write_text(broken, encoding='utf-8')
            errs, _ = verify()
            hit = any('基线行' in e for e in errs)
        finally:
            (ROOT/'AGENTS.md').write_text(orig, encoding='utf-8')
        print('SELF TEST: ' + ('PASS（正对照确实变红）' if hit else 'FAIL（断言从未红过）'))
        return 0 if hit else 1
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
