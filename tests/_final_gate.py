# -*- coding: utf-8 -*-
"""路由/模块化满分判据审计：门禁覆盖率与纯逻辑边界（三版对比）"""
import re,json
import pathlib
ROOT=str(pathlib.Path(__file__).resolve().parents[1])
FILES=[('A 当前代码',ROOT+'/apps/image-cropper/图片裁剪工具.html'),
       ('B 最小内核原型',ROOT+'/tests/baselines/图片裁剪工具_最小内核原型.html'),
       ('最终产品',ROOT+'/apps/image-cropper/图片裁剪工具.html')]
out=[]
for label,path in FILES:
    s=open(path,encoding='utf-8').read()
    js=re.search(r'<script>(.*?)</script>',s,re.S).group(1)
    lines=js.split('\n')
    # st 直接赋值（排除注释）
    direct=[(i+1,l.strip()[:90]) for i,l in enumerate(lines)
            if not l.strip().startswith(('//','/*','*')) and re.search(r'\bst\.\w+\s*=(?!=)',l)]
    # Object.assign(st,patch) 位置与所属函数
    assign=[i+1 for i,l in enumerate(lines) if 'Object.assign(st,patch)' in l]
    commit_lines=[i+1 for i,l in enumerate(lines) if re.search(r'function commit\(',l)]
    # 纯逻辑模块边界
    def block(name):
        m=re.search(r'const '+name+r' = \{',js)
        if not m: return None
        start=js[:m.end()].count('\n')+1; depth=1; i=m.end()
        while i<len(js) and depth>0:
            if js[i]=='{': depth+=1
            elif js[i]=='}': depth-=1
            i+=1
        return (start, js[:i].count('\n')+1, js[m.start():i])
    mods={}
    for name in ['Geometry','Format']:
        b=block(name)
        if b:
            a,z,body=b
            mods[name]={'行数':z-a+1,
                'st引用':len(re.findall(r'\bst\.\w+',body)),
                'DOM引用':len(re.findall(r'\b(document|window|querySelector|getBoundingClientRect|canvas)\b',body))}
    gated = 1 if (len(assign)==1 and commit_lines and assign[0]>commit_lines[0]) else 0
    total = len(direct)+len(assign)
    WGC = round(gated/total*100,1) if total else 0.0
    r={'版本':label,'st直接赋值':len(direct),'Object.assign(st,patch)':assign,
       'commit函数行':commit_lines,'WGC门禁覆盖率%':WGC,'纯逻辑模块':mods,
       '门禁外写入样例':direct[:5]}
    out.append(r)
    print('\n===',label,'===')
    print('  st 直接赋值:',len(direct),'| Object.assign:',assign,'| commit 行:',commit_lines,'| WGC:',WGC,'%')
    for k,v in mods.items(): print('  @module',k,v)
    for ln,code in direct[:8]: print(f'    L{ln:4d} {code}')
json.dump(out,open(ROOT+'/tests/fixtures/gate_purity.json','w',encoding='utf-8'),ensure_ascii=False,indent=2)
