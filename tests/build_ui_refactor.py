# -*- coding: utf-8 -*-
"""按界面布局规划图重排 UI：替换 head/style/body 结构，保留满分版内核 script。
内核机制（epoch/commit/scope/rAF/终态）不变，仅 3 处 UI 接线适配。"""
import re
import pathlib
ROOT=str(pathlib.Path(__file__).resolve().parents[1])
shell=open(ROOT+'/tests/ui_shell.html',encoding='utf-8').read().rstrip('\n')
js=open(ROOT+'/tests/full_score_script.js',encoding='utf-8').read().rstrip('\n')
s='<script>\n'+js+'\n</script>'

def rep(o,n,tag):
    global s
    if s.count(n)==1:                       # 幂等：接线已应用时跳过，避免重跑回退
        print('SKIP',tag,'（已应用）'); return
    assert s.count(o)==1,(tag,s.count(o)); s=s.replace(o,n,1); print('OK  ',tag)

# 接线 1：顶栏按钮化后，整个工作区都可拖放；避免与 #drop 自身监听器重复载入
rep("""document.addEventListener('drop',e=>e.preventDefault());""",
"""document.addEventListener('drop',e=>{
  e.preventDefault();
  if(e.target.closest && e.target.closest('#drop')) return;   // #drop 自身已处理
  const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];
  if(f) loadFile(f);
});""",'工作区拖放接线（去重）')

# 接线 2：fit 倍率以画布区可视高度为基准，而不是窗口高度
rep("""  currentZoom(v,nw,nh,availW,innerH){
    if(v!=='fit') return Number(v)||1;
    if(!nw||!nh) return 1;
    const availH=Math.min(innerH*0.72,900);
    return Math.min(1,availW/nw,availH/nh);
  }""",
"""  currentZoom(v,nw,nh,availW,clientH){
    if(v!=='fit') return Number(v)||1;
    if(!nw||!nh) return 1;
    const availH=Math.min(clientH,900);
    return Math.min(1,availW/nw,availH/nh);
  }""",'Format.currentZoom 语义')
rep("return Format.currentZoom(dispZoom.value,st.nw,st.nh,viewport.clientWidth,window.innerHeight);",
    "return Format.currentZoom(dispZoom.value,st.nw,st.nh,viewport.clientWidth,viewport.clientHeight);",
    'currentZoom 接线')

# 接线 3：悬浮信息条补实时倍率（SVG ④ 要求选区/原图/倍率同条）
rep("""  readout.textContent='选区 '+r.w+'×'+r.h+' px · 原图 '+st.nw+'×'+st.nh;""",
"""  const zoomTxt = dispZoom.value==='fit' ? '适应窗口' : Math.round(dispZoomVal*100)+'%';
  readout.textContent='选区 '+r.w+'×'+r.h+' px · 原图 '+st.nw+'×'+st.nh+' · '+zoomTxt;""",
'HUD 实时倍率')

out=shell+'\n\n'+s+'\n</body>\n</html>\n'
p=ROOT+'/tests/baselines/图片裁剪工具_UI重构版.html'
open(p,'w',encoding='utf-8').write(out)
prod=open(ROOT+'/apps/image-cropper/图片裁剪工具.html',encoding='utf-8').read().rstrip('\n')
print('\n写入',p,'总行数',out.count('\n'),'| 与当前产品一致:',out.rstrip('\n')==prod)

