#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""静态分层门禁：把「路由清晰 / 模块化 / 状态所有权」变成可复跑、可证伪的断言。

对象：src/app.js（唯一可编辑分层源），按 // @layer L0..L5 标注切段。
依赖方向：L5 入口 → L3 编排 → L2 适配器 / L1 纯逻辑 / L0 声明；L3→L4 仅经 project。

 R1 每个顶层具名函数定义行紧邻层标注
 R2 禁止反向依赖（同层/向下允许；L3→L4 仅允许 project 触发）
 R3 跨层双向依赖（环）为 0
 R4 编排/入口层不直写 DOM；纯逻辑层不别名写状态
 R5 唯一状态写入点：所有 S 赋值只在 transition 段，且恰 1 处（含别名写入检测）
 R6 入口段只分发：含 addEventListener 的 L5 段必须只调 dispatch
 R7 唯一投影入口：L3/L5 不直接调 L4；L4 不读全局 S；L4FNS 动态推导防漂移
 R8 意图/迁移/投影三张表封闭（default 抛错 + case 数）
 --self-test：注入 11 类违规，逐条要求对应规则变红
"""
import re, sys, pathlib, json, collections

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / 'src/app.js'
ORDER = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5']
IDX = {l: i for i, l in enumerate(ORDER)}
STATE = set('''epoch pickerAbort items current anim total wasPlaying loadSeq currentBackend
backendReady PAGSingleton pagView pagFile registry warmed picking pendingConfirm dragDepth
zoom tickId tickEpoch lastFrame'''.split())
# L4FNS 不写死：由源文件 @layer L4 段动态推导，新增投影函数不会让门禁悄悄漂移
def l4_fns(segs):
    return sorted({x['fn'] for x in segs if x['layer'] == 'L4' and x['fn']})


def parse(text):
    """按 // @layer 切段；返回 [{'layer','head','body','lines','fn'}]"""
    lines = text.splitlines()
    segs, cur = [], None
    for ln in lines:
        m = re.match(r'\s*// @layer (L\d)\s*$', ln)
        if m:
            if cur: segs.append(cur)
            cur = {'layer': m.group(1), 'lines': [], 'fn': None}
            continue
        if cur is None: continue
        cur['lines'].append(ln)
        if cur['fn'] is None:
            f = re.search(r'\bfunction\s+(\w+)\s*\(', ln) or re.search(r'\bvar\s+(\w+)\s*=\s*function', ln)
            if f: cur['fn'] = f.group(1)
    if cur: segs.append(cur)
    for s in segs: s['body'] = '\n'.join(s['lines'])
    return segs


def code_of(line):
    return re.sub(r'/\*[\s\S]*?\*/', '', line.split('//')[0])


def body_of(s):
    if s['fn']:
        first = re.sub(r'^\s*(?:async\s+)?function\s+\w+\s*\([^)]*\)\s*\{', '', s['lines'][0])
        b = '\n'.join([first] + s['lines'][1:])
    else:
        b = s['body']
    return re.sub(r'/\*[\s\S]*?\*/', '', re.sub(r'//[^\n]*', '', b))


def check(text, verbose=True):
    segs = parse(text)
    fns = {s['fn']: s['layer'] for s in segs if s['fn']}
    res = {}
    # ---- R1 ----
    lines = text.splitlines(); missing = []
    for n, ln in enumerate(lines, 1):
        if re.match(r'^  (?:async )?function \w+\s*\(', ln) or re.match(r'^  var \w+ = function', ln):
            prev = lines[n - 2] if n >= 2 else ''
            if not re.match(r'^  // @layer L\d\s*$', prev): missing.append({'line': n, 'def': ln.strip()[:70]})
    res['R1'] = {'segs': len(segs), 'fns': len(fns), 'missing_layer': missing,
                 'ok': len(segs) > 100 and len(fns) >= 45 and not missing}
    # ---- R2 / R3 ----
    edges = []
    for s in segs:
        body = body_of(s)
        for name, lay in fns.items():
            if re.search(r'\b' + re.escape(name) + r'\s*\(', body):
                edges.append((s['fn'] or ('<' + s['layer'] + ':top>'), s['layer'], name, lay))
    def allowed(a, b, caller):
        if a == 'L5': return True
        if a == 'L3' and b == 'L4': return caller == 'project'
        return IDX[a] >= IDX[b]
    viol = [e for e in edges if not allowed(e[1], e[3], e[0])]
    res['R2'] = {'edges': len(edges), 'violations': [
        {'caller': e[0], 'from': e[1], 'callee': e[2], 'to': e[3]} for e in viol], 'ok': not viol}
    called = collections.defaultdict(set)
    for c, a, d, b in edges: called[c].add(d)
    layerof = {e[0]: e[1] for e in edges}
    cyc = [{'a': c, 'b': d, 'layers': [layerof.get(c), layerof.get(d)]}
           for c, ds in called.items() for d in ds
           if c in called.get(d, set()) and c < d and layerof.get(c) != layerof.get(d)]
    res['R3'] = {'cross_layer_cycles': cyc, 'ok': not cyc}
    # ---- R4 编排/入口层不直写 DOM；纯逻辑层不别名写状态 ----
    # 只判「投影性写入」；读取 textContent、.click() 系统对话框、fullscreen API 属平台 IO，不在此规则的边界内
    DOMW = r'(?:document\.title\s*=|\.classList\.\w+\(|\.textContent\s*=|\.hidden\s*=|\.style\.\w+\s*=|querySelector\([^)]*\)\s*\.\w+\s*=)'
    dom_writes, alias_writes = [], []
    for sg in segs:
        for ln in sg['lines']:
            c = code_of(ln)
            if re.match(r'^\s*var\s', c): continue
            if sg['layer'] in ('L3', 'L5') and sg['fn'] != 'project' and re.search(DOMW, c):
                dom_writes.append({'fn': sg['fn'] or '<'+sg['layer']+':top>', 'layer': sg['layer'], 'line': ln.strip()[:90]})
            if sg['layer'] == 'L1' and re.search(r'(?<!\w)s\.\w+\s*(?:=|\[[^\]]*\]\s*=)(?!=)', c):
                alias_writes.append({'fn': sg['fn'] or '<top>', 'line': ln.strip()[:90]})
    res['R4'] = {'scope': 'L3/L5 不直写 DOM；L1 不别名写状态', 'dom_writes': dom_writes,
                 'alias_writes': alias_writes, 'ok': not dom_writes and not alias_writes}
    # ---- R5 唯一状态写入点 ----
    writes = []
    for s in segs:
        for ln in s['lines']:
            c = code_of(ln)
            if re.match(r'^\s*var\s', c): continue
            if re.search(r'S\.(?:\w+)\s*(?:=(?!=)|\+\+|--)', c) or re.search(r'S\.[^=+]*\[[^\]]*\]\s*=', c) or re.search(r'(?<![\w.])S\[[^\]]+\]\s*=', c):
                writes.append({'fn': s['fn'] or '<'+s['layer']+':top>', 'layer': s['layer'], 'line': ln.strip()[:90]})
    bad_w = [w for w in writes if w['fn'] != 'transition']
    alias = []
    for sg in segs:
        if sg['layer'] != 'L1': continue
        for ln in sg['lines']:
            if re.search(r'(?<!\w)s\.\w+\s*(?:=|\[[^\]]*\]\s*=)(?!=)', code_of(ln)):
                alias.append({'fn': sg['fn'] or '<top>', 'line': ln.strip()[:90]})
    trans_seg = next((s for s in segs if s['fn'] == 'transition'), None)
    trans_w = len([w for w in writes if w['fn'] == 'transition'])
    res['R5'] = {'writes': writes, 'alias_writes': alias, 'transition_writes': trans_w,
                 'ok': bool(trans_seg) and trans_w == 1 and not bad_w and not alias}
    # ---- R6 入口只分发 ----
    ev = []
    for s in segs:
        if s['layer'] != 'L5' or 'addEventListener(' not in s['body']: continue
        b = body_of(s)
        n_dispatch = len(re.findall(r'\bdispatch\s*\(', b))
        forbidden = []
        for name, lay in fns.items():
            if lay == 'L0' or name == 'dispatch': continue
            if re.search(r'\b' + re.escape(name) + r'\s*\(', b): forbidden.append(name)
        for kw in ['transition(', 'project(']:
            if kw in b: forbidden.append(kw)
        if not n_dispatch or forbidden or re.search(r'S\.\w+\s*=', b):
            ev.append({'fn': s['fn'] or '<top>', 'dispatch': n_dispatch, 'forbidden': forbidden})
    res['R6'] = {'event_segments': sum(1 for s in segs if s['layer']=='L5' and 'addEventListener(' in s['body']),
                 'violations': ev, 'ok': not ev}
    # ---- R7 唯一投影入口 ----
    direct = []
    L4FNS = l4_fns(segs)
    for s in segs:
        if s['layer'] not in ('L3', 'L5') or s['fn'] == 'project': continue
        b = body_of(s)
        for f in L4FNS:
            if re.search(r'(?<![\w.])' + f + r'\s*\(', b): direct.append({'fn': s['fn'] or '<top>', 'layer': s['layer'], 'callee': f})
    l4_global = []
    for s in segs:
        if s['layer'] != 'L4': continue
        for ln in s['lines']:
            if re.search(r'\bS\.', code_of(ln)): l4_global.append({'fn': s['fn'] or '<top>', 'line': ln.strip()[:80]})
    proj = next((s for s in segs if s['fn'] == 'project'), None)
    covered = set(re.findall(r'\b(' + '|'.join(L4FNS) + r')\s*\(', body_of(proj))) if proj else set()
    res['R7'] = {'direct_L4_calls': direct, 'L4_reads_global_S': l4_global,
                 'project_covered': len(covered), 'project_total': len(L4FNS),
                 'ok': not direct and not l4_global and proj and len(covered) == len(L4FNS)}
    # ---- R8 三张表封闭 ----
    tables = {}
    for name in ['dispatch', 'reduce', 'project']:
        seg = next((s for s in segs if s['fn'] == name), None)
        b = body_of(seg) if seg else ''
        tables[name] = {'cases': len(re.findall(r'\bcase\s+[\'"]', b)), 'throws': bool(re.search(r'default:\s*throw', b))}
    res['R8'] = {'tables': tables, 'ok': all(v['cases'] >= 10 and v['throws'] for v in tables.values())}
    res['OK'] = all(res[k]['ok'] for k in ['R1','R2','R3','R4','R5','R6','R7','R8'])
    if verbose:
        for k in ['R1','R2','R3','R4','R5','R6','R7','R8']:
            r = res[k]
            print(('PASS  ' if r['ok'] else 'FAIL  ') + k + '  ' + json.dumps(r, ensure_ascii=False)[:1000])
        print('\n==== 分层门禁 : ' + ('PASS' if res['OK'] else 'FAIL') + ' ====')
    return res


def self_test():
    base = SRC.read_text(encoding='utf-8')
    M = [
      ('M1 删一个层标注', base.replace('  // @layer L1\n  function commit', '  function commit', 1), 'R1'),
      ('M2 L2 反向调 L4', base.replace('  function capsNow() { return S.currentBackend',
                                    '  function capsNow() { syncPlayBtn(); return S.currentBackend', 1), 'R2'),
      ('M3 跨层双向依赖', base.replace('  function capsNow() { return S.currentBackend',
                                   '  function capsNow() { syncView(); return S.currentBackend', 1)
                            .replace('  function syncView(s, it, f) {\n',
                                     '  function syncView(s, it, f) {\n    capsNow();\n', 1), 'R3'),
      ('M4 编排层绕过唯一写入点', base.replace('  function setZoom(v) {',
                                       '  function setZoom(v) { S.zoom = v;', 1), 'R5'),
      ('M5 入口绕过 dispatch', base.replace("dispatch({ type: 'ui/zoom', value: this.value });",
                                        'setZoom(this.value);', 1), 'R6'),
      ('M6 编排层直接触发投影', base.replace('  function itemReady(it, e0) {',
                                      "  function itemReady(it, e0) { project('bogus');", 1), None),
      ('M7 L4 读全局状态', base.replace('  function bindControls(s) {\n',
                                   '  function bindControls(s) {\n    var q = S.zoom;\n', 1), 'R7'),
      ('M8 删意图表兜底', base.replace("      default: throw new Error('unknown intent: ' + t.type);", '      default: break;', 1), 'R8'),
      ('M10 L3 直写 DOM', base.replace("        transition('pick/on'); project('pickOn');",
                                      "        transition('pick/on'); project('pickOn'); document.body.classList.add('picking');", 1), 'R4'),
      ('M11 reduce 别名写状态', base.replace("      case 'zoom/set':      return { zoom: t.value };",
                                           "      case 'zoom/set':      s.zoom = t.value; return {};", 1), 'R5'),
      ('M12 新增 L4 未挂 project', base.replace('  // @layer L4\n  function syncPickOn(s) {',
                                             '  // @layer L4\n  function __orphan(s) {}\n  // @layer L4\n  function syncPickOn(s) {', 1), 'R7'),
      ('M9 基线无违规', base, None),
    ]
    # M6 用「L3 直接调 L4」注入
    M[5] = ('M6 L3 直接调 L4 绕过 project', base.replace('  function itemReady(it, e0) {',
             "  function itemReady(it, e0) { syncPlayBtn(S);", 1), 'R7')
    print('==== 分层门禁负对照 ====')
    killed = 0; total = 0
    for name, txt, expect in M:
        r = check(txt, verbose=False)
        if expect:
            total += 1; dead = not r[expect]['ok']
            print(('  KILLED  ' if dead else '  SURVIVED  ') + name + '  ' + expect)
            killed += dead
        else:
            print(('  OK      ' if r['OK'] else '  BAD     ') + name + '  baseline=' + str(r['OK']))
    print(f'==== 负对照 : {killed}/{total} 变红 ====')
    return killed == total and check(base, verbose=False)['OK']


if __name__ == '__main__':
    if '--self-test' in sys.argv: sys.exit(0 if self_test() else 1)
    r = check(SRC.read_text(encoding='utf-8'))
    sys.exit(0 if r['OK'] else 1)
