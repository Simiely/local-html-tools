#!/usr/bin/env python3
"""一键发布门禁：构建链幂等 + 静态门禁 + 8 套回归 + 17 项矩阵 + A/B + 契约门禁 + 无退化复核。
任一失败即非零退出；输出可直接作为发布证据台账。"""
import subprocess, re, os, sys, json, time, pathlib
ENV=dict(os.environ)
ROOT=str(pathlib.Path(__file__).resolve().parents[1])
def run(name,cmd,expect):
 t=time.time()
 r=subprocess.run(cmd,shell=True,cwd=ROOT,env=ENV,capture_output=True,text=True)
 out=r.stdout+r.stderr
 m=re.findall(expect,out)
 ok=bool(m) and r.returncode==0
 print(('PASS  ' if ok else 'FAIL  ')+name+'  | '+(m[-1] if m else out.strip()[-220:]).strip())
 if not ok:
  bad=[l for l in out.splitlines() if l.startswith('FAIL')]
  if bad: print('       ---- 失败项 ----\n'+'\n'.join(bad[-10:]))
  print('       ---- 输出尾部 ----\n'+'\n'.join(out.strip().split('\n')[-8:]))
 return {'name':name,'ok':ok,'match':m[-1] if m else '','code':r.returncode,'sec':round(time.time()-t,1)}

R=[]
# 1 构建链幂等（防止重跑回退修复）
R.append(run('K1 构建链幂等：重跑不回退契约修复','python3 tests/build_ui_refactor.py',r'与当前产品一致: (True)'))
# 2 静态门禁
R.append(run('K2 静态门禁 20 项','python3 tests/audit_full_static.py',r'=== 静态 (\d+/\d+) PASS ==='))
# 3 8 套回归
for f in ['test_cropper','test_edge','test_ui_specific','test_new_features','test_warm_layout',
          'test_full_edge','test_ui_settle','test_narrow']:
 R.append(run('K3 回归 '+f,'node tests/'+f+'.cjs',r'====[^\n]*?(\d+/\d+) PASS ===='))
# 4 17 项故障注入矩阵
R.append(run('K4 故障注入增强矩阵','node tests/fault_inject_v2.cjs "file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html" "落地版" v2_release',
             r'====[^\n]*?(\d+/\d+) PASS ===='))
# 5 A/B 8/8（含新增入口考验与契约变异 4/4）
R.append(run('K5 复审 A/B（新增入口考验 + 契约变异 4/4）','node tests/test_contract_ab.cjs',
             r'==== 复审 A/B : (\d+/\d+) PASS ===='))
# 6 边际成本（机制收益不随实例衰减）
R.append(run('K6 边际成本 4N→0','node tests/test_marginal_cost.cjs',r'总判定: (PASS)[^\n]*'))
# 7 常驻契约门禁
R.append(run('K7 常驻契约门禁 7 项','node tests/test_release_contract.cjs',r'==== 常驻契约门禁 : (\d+/\d+) PASS ===='))
# 8 内核无退化：WGC / 纯逻辑 / 插桩 / 覆盖率
g=subprocess.run('python3 tests/_final_gate.py',shell=True,cwd=ROOT,env=ENV,capture_output=True,text=True).stdout
wgc=re.search(r'WGC: ([\d.]+) %',g);sa=re.search(r'st 直接赋值: (\d+)',g)
ok=bool(wgc and float(wgc.group(1))==100 and sa and sa.group(1)=='0')
print(('PASS  ' if ok else 'FAIL  ')+'K8 内核门禁 WGC 100% / st 直接赋值 0  | WGC='+(wgc.group(1) if wgc else '?')+' st='+(sa.group(1) if sa else '?'))
R.append({'name':'K8 内核门禁','ok':ok,'match':''})
pl=subprocess.run('node tests/pure_logic_test.cjs',shell=True,cwd=ROOT,env=ENV,capture_output=True,text=True).stdout
a=re.search(r'断言数: (\d+) \| 失败: (\d+)',pl)
ok=bool(a and int(a.group(2))==0)
print(('PASS  ' if ok else 'FAIL  ')+'K9 纯逻辑断言（Node 无 jsdom）  | '+(a.group(0) if a else pl.strip()[-120:]))
R.append({'name':'K9 纯逻辑','ok':ok,'match':a.group(0) if a else ''})
# 11 输出意图契约：A/B/C + 新增入口考验 + 5 变异杀伤
R.append(run('K11 输出意图契约 A/B/C','node tests/test_output_contract.cjs',
             r'==== 输出意图契约 A/B/C : (\d+/\d+) PASS ===='))
# 12 意图判定面纯逻辑枚举
R.append(run('K12 意图判定面纯逻辑枚举','node tests/output_contract_pure.cjs',
             r'断言数: (\d+) \| 失败: 0'))
# 13 展示保真与边界命中专项（20 项）
R.append(run('K13 展示保真与边界命中','node tests/test_image_fidelity.cjs',
             r'==== 展示保真与边界命中 : (\d+/\d+) PASS ===='))
rd=subprocess.run('node tests/_container_render.cjs',shell=True,cwd=ROOT,env=ENV,capture_output=True,text=True).stdout
last=[l for l in rd.strip().split('\n') if l.strip()][-1]
ok='layout 读 3 次' in rd and 'DOM 写 0.005 次' in rd
print(('PASS  ' if ok else 'FAIL  ')+'K10 合帧插桩（同帧 1000 次 move）  | '+last.strip()[:150])
R.append({'name':'K10 合帧插桩','ok':ok,'match':last})

# 14 PAG 播放器专项（file:// 内联 wasm、会话世代、降级路径、变异防退化）
R.append(run('K14 PAG 播放器专项','node tests/test_pag_player.cjs',
             r'==== PAG 播放器专项 : (\d+/\d+) PASS ===='))
# 15 门户实测（首图轮播、卡片选中/跳转分离、图标与视口）
R.append(run('K15 门户实测','node tests/test_portal.cjs',
             r'==== 门户实测 : (\d+/\d+) PASS ===='))
# 16 会话所有权契约（5 缺陷复验 + 换代变异 + 新增入口考验 + 上游骨架交叉）
R.append(run('K16 会话所有权契约','node tests/test_pag_contract.cjs',
             r'==== 会话所有权契约专项 : (\d+/\d+) PASS ===='))
# 17 性能与 UI 组合态（口径已剔除全部已知假证据）
R.append(run('K17 性能与UI组合态','node tests/test_pag_perf.cjs',
             r'==== 性能与 UI 组合态专项 : (\d+/\d+) PASS ===='))
# 18 分层门禁（L0–L5 单向依赖、唯一写入点/意图入口/投影入口）
R.append(run('K18 S3 分层门禁','python3 apps/previewer/verify_layers.py',
             r'==== 分层门禁 : (PASS) ===='))
# 19 负对照：正则反向引用保证 killed == total（不会假绿）
R.append(run('K19 分层门禁负对照','python3 apps/previewer/verify_layers.py --self-test',
             r'==== 负对照 : (\d+)/\1 变红 ===='))
# 20 构建链唯一定义点幂等
R.append(run('K20 预览器构建链','python3 apps/previewer/build.py',
             r'替换式补丁语句数: (0)'))
# 21–24 统一预览器专项与教研门禁
R.append(run('K21 本地预览器专项','node tests/test_previewer.cjs',
             r'==== 本地预览器专项 : (\d+/\d+) PASS ===='))
R.append(run('K22 多格式路由专项','node tests/test_preview_multiformat.cjs',
             r'==== 以模板改的多格式版 : (\d+/\d+) PASS ===='))
R.append(run('K23 显示缩放专项','node tests/test_preview_display.cjs',
             r'==== 显示缩放专项 : (\d+/\d+) PASS ===='))
R.append(run('K24 教研常驻门禁','node tests/gate_research.cjs',
             r'==== 教研常驻门禁 : (\d+/\d+) PASS ===='))
p=sum(1 for x in R if x['ok']);n=len(R)
print('\n==== 发布门禁 : '+str(p)+'/'+str(n)+' PASS ====')
json.dump(R,open(ROOT+'/tests/fixtures/release_gate.json','w',encoding='utf-8'),ensure_ascii=False,indent=2)
sys.exit(0 if p==n else 1)
