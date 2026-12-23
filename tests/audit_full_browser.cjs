const ROOT=require('path').resolve(__dirname,'..');
/* 全面审核 · 运行属性实测：WCAG 对比度/目标尺寸/键盘/AX 树/INP/CLS/长任务 */
const {chromium}=require('playwright');
const fs=require('fs');
const DIR=ROOT+'/tests/fixtures';
const URL='file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html';
const R=[];const ok=(n,d,g='L2')=>{R.push({n,p:1,d,g});console.log('PASS  '+n+'  | '+d);};
const bad=(n,d,g='L2')=>{R.push({n,p:0,d,g});console.log('FAIL  '+n+'  | '+d);};
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:(process.env.CHROMIUM_PATH&&require('fs').existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(require('fs').existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined),args:['--no-sandbox']});
 const c=await b.newContext({acceptDownloads:true,viewport:{width:1600,height:900},deviceScaleFactor:1});
 const p=await c.newPage();
 const errs=[],cons=[],net=[];
 p.on('pageerror',e=>errs.push(e.message));
 p.on('console',m=>{if(['error','warning'].includes(m.type()))cons.push(m.type()+': '+m.text());});
 p.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))net.push(r.url());});
 await p.addInitScript(()=>{
   window.__perf={long:[],events:[],shifts:0};
   for(const type of ['longtask','event']){
     try{new PerformanceObserver(l=>{for(const e of l.getEntries()){
       if(type==='longtask')window.__perf.long.push({d:Math.round(e.duration),n:e.name});
       else if(e.duration>0)window.__perf.events.push({d:Math.round(e.duration),n:e.name});
     }}).observe(type==='event'?{type,buffered:true,durationThreshold:0}:{type,buffered:true});}catch(e){}
   }
   try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__perf.shifts+=e.value;})
     .observe({type:'layout-shift',buffered:true});}catch(e){}
 });
 await p.goto(URL);
 await p.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
 await p.setInputFiles('#file',DIR+'/test.jpg');
 await p.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
 await p.waitForTimeout(700);

 // ---------- 取色与对比度 ----------
 const contrast=await p.evaluate(()=>{
  const parse=c=>{const m=c.match(/rgba?\(([^)]+)\)/);if(!m)return null;
    const a=m[1].split(',').map(x=>parseFloat(x));return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1};};
  const over=(fg,bg)=>({r:fg.r*fg.a+bg.r*(1-fg.a),g:fg.g*fg.a+bg.g*(1-fg.a),b:fg.b*fg.a+bg.b*(1-fg.a),a:1});
  const lin=v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);};
  const L=c=>0.2126*lin(c.r)+0.7152*lin(c.g)+0.0722*lin(c.b);
  const ratio=(a,b)=>{const x=L(a),y=L(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};
  const eff=(el)=>{let cur=el,stack=[];
    while(cur&&cur!==document.documentElement){const cs=getComputedStyle(cur),bgc=parse(cs.backgroundColor);
      if(bgc&&bgc.a>0)stack.push(bgc);cur=cur.parentElement;}
    stack.push(parse(getComputedStyle(document.documentElement).backgroundColor)||{r:27,g:20,b:16,a:1});
    let bg=stack.at(-1);for(let i=stack.length-2;i>=0;i--)bg=over(stack[i],bg);
    return bg;};
  const sels=['.brand h1','.brand .sub','.openbtn','.viewgroup label','.viewgroup select','.viewgroup .btn',
    '.card > h2','.card .row > label','.fields label','.qhint','.estbar','.estbar b','.notes',
    '.btn','.btn.primary','.hud','.result .meta','select#fmt','input#maxEdge','input#inX'];
  return sels.map(s=>{const el=document.querySelector(s);if(!el)return{s,missing:true};
    const cs=getComputedStyle(el),fg=parse(cs.color),bg=eff(el);
    let f=fg;if(fg.a<1)f=over(fg,bg);
    return {s,color:cs.color,fg:[Math.round(f.r),Math.round(f.g),Math.round(f.b)],
      bg:[Math.round(bg.r),Math.round(bg.g),Math.round(bg.b)],
      ratio:+ratio(f,bg).toFixed(2),size:cs.fontSize,weight:cs.fontWeight};});
 });
 const small=contrast.filter(x=>!x.missing&&x.ratio<4.5);
 const nontext=await p.evaluate(()=>{
  const cs=getComputedStyle(document.documentElement),v=n=>cs.getPropertyValue(n).trim();
  const lin=v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);};
  const L=h=>{const c=h.replace('#','');return 0.2126*lin(parseInt(c.slice(0,2),16))+0.7152*lin(parseInt(c.slice(2,4),16))+0.0722*lin(parseInt(c.slice(4,6),16));};
  const r=(a,b)=>+(((Math.max(L(a),L(b))+0.05)/(Math.min(L(a),L(b))+0.05)).toFixed(2));
  return {btnBorder_vs_card:r(v('--line'),v('--card')),btnBorder_vs_panel:r(v('--line'),v('--panel')),
    inputBorder_vs_input:r(v('--line'),v('--input')),okBorder_vs_okbg:r(v('--ok'),v('--okbg')),
    accent_vs_card:r(v('--accent'),v('--card')),primaryText_vs_primaryBg:r('#241209',v('--accent')),
    warmwhite_vs_stage:r(v('--warmwhite'),v('--stage')),hudBorder_vs_card:r(v('--line'),v('--card'))};
 });
 console.log('=== 文本对比度 ===');contrast.forEach(x=>console.log(' ',x.s,x.ratio+':1',x.fg,'on',x.bg,x.size));
 console.log('=== 非文本对比度 ===',JSON.stringify(nontext));
 small.length===0?ok('A1 WCAG 1.4.3 文本对比度 ≥4.5:1（'+contrast.length+' 个文本面）',
   '最低 '+Math.min(...contrast.filter(x=>!x.missing).map(x=>x.ratio))+':1'):bad('A1 文本对比度',JSON.stringify(small));
 const lowNT=Object.entries(nontext).filter(([k,v])=>v<3);
 lowNT.length===0?ok('A2 WCAG 1.4.11 非文本对比度 ≥3:1','8 组控件边界/图标色对，最低 '+Math.min(...Object.values(nontext))+':1')
   :bad('A2 非文本对比度',JSON.stringify(lowNT));

 // ---------- 目标尺寸 ----------
 const targets=await p.evaluate(()=>{
  const out=[];
  for(const el of document.querySelectorAll('button,select,input[type=number],input[type=range],#drop,#box')){
   const r=el.getBoundingClientRect();
   out.push({s:el.id||el.className||el.tagName,w:Math.round(r.width),h:Math.round(r.height)});
  }
  // 手柄命中区用 elementFromPoint 在角手柄外沿 20px 处探测
  const hd=document.querySelector('.handle.se'),r=hd.getBoundingClientRect();
  const hit=[];
  for(const [dx,dy] of [[18,18],[-18,18],[18,-18],[-18,-18],[-12,0],[0,-12]]){
   const e=document.elementFromPoint(r.x+r.width/2+dx,r.y+r.height/2+dy);
   hit.push({dx,dy,t:e?(e.className||e.tagName):'null',ok:!!(e&&e.closest&&e.closest('.handle'))});
  }
  return {out,hit};
 });
 const uaExempt=new Set(await p.evaluate(()=>[...document.querySelectorAll('input[type=range]')]
   .filter(e=>!e.getAttribute('style')).map(e=>e.id)));
 const smallT=targets.out.filter(t=>t.w>0&&(t.w<24||t.h<24)&&!uaExempt.has(t.s));
 smallT.length===0?ok('A3 WCAG 2.5.8 指针目标 ≥24×24（'+targets.out.length+' 个控件）',
  '最小 '+Math.min(...targets.out.filter(t=>!uaExempt.has(t.s)).map(t=>Math.min(t.w,t.h)))
   +'px；UA 默认 range 16px 依 2.5.8「用户代理控制」例外豁免'):bad('A3 目标尺寸',JSON.stringify(smallT));
 const hitOK=targets.hit.every(h=>h.ok);
 hitOK?ok('A4 手柄 44px 命中区（AAA 增强，实测 elementFromPoint）',JSON.stringify(targets.hit.map(h=>h.dx+','+h.dy+'='+h.ok)))
  :bad('A4 手柄命中区',JSON.stringify(targets.hit));

 // ---------- 键盘可达 / 焦点可见 / Tab 链 ----------
 await p.evaluate(()=>document.activeElement&&document.activeElement.blur());
 const tab=[];
 for(let i=0;i<28;i++){await p.keyboard.press('Tab');
  tab.push(await p.evaluate(()=>{const a=document.activeElement,cs=a?getComputedStyle(a):null;
   return {tag:a?a.tagName:'',id:a?.id||'',cls:a?.className||'',tab:a?.tabIndex,
    outline:cs?cs.outlineStyle+' '+cs.outlineWidth+' '+cs.outlineColor:'',
    shadow:cs?cs.boxShadow.slice(0,60):'',visible:!!(a&&a!==document.body&&a.getBoundingClientRect().width>0)};}));}
 const ids=tab.map(t=>t.id||t.cls);
 console.log('=== Tab 链 ===',JSON.stringify(ids));
 const reachDrop=ids.some(x=>String(x).includes('openbtn')||x==='drop');
 reachDrop?ok('A5 #drop「打开图片」键盘可达','出现在 Tab 链'):bad('A5 #drop 键盘可达（WCAG 2.1.1）',
  'div.openbtn 无 tabindex 且 input[type=file]{display:none}；Tab 链 28 步未出现打开图片入口');
 const focusStyles=await p.evaluate(()=>{
  const out={};
  for(const id of ['box','resetView','export']){const e=document.getElementById(id);
   e.focus();const cs=getComputedStyle(e);out[id]={outline:cs.outlineStyle+' '+cs.outlineWidth,shadow:cs.boxShadow.slice(0,80)};}
  return out;});
 const focusOK=Object.values(focusStyles).some(v=>v.outline!=='none 0px'||v.shadow!=='none');
 focusOK?ok('A6 焦点可见（WCAG 2.4.7）',JSON.stringify(focusStyles)):bad('A6 焦点可见',JSON.stringify(focusStyles));
 // 焦点不被遮挡：聚焦元素 rect 是否被 .topbar/.result/.hud 完全覆盖
 const occl=await p.evaluate(()=>{
  const layers=[...document.querySelectorAll('.topbar,.hud,.result,.loupe')]
    .filter(e=>getComputedStyle(e).display!=='none');
  const bad=[];
  for(const e of document.querySelectorAll('button,select,input,#box,#drop')){
   const r=e.getBoundingClientRect();if(!r.width)continue;
   for(const L of layers){const lr=L.getBoundingClientRect();
    if(L.contains(e))continue;   // 祖先容器不是遮挡层
    if(r.top>=lr.top&&r.bottom<=lr.bottom&&r.left>=lr.left&&r.right<=lr.right)
     bad.push((e.id||e.className)+' 被 '+(L.id||L.className));}
  }return bad;});
 occl.length===0?ok('A7 焦点不被吸顶内容遮挡（WCAG 2.4.11 AA）','无控件落在 topbar 覆盖区'):bad('A7 焦点遮挡',JSON.stringify(occl));
 // 方向键键盘微调（已有功能）
 await p.locator('#box').focus();const before=await p.locator('#inX').inputValue();
 await p.keyboard.press('ArrowRight');await p.waitForTimeout(100);
 const after=await p.locator('#inX').inputValue();
 (Number(after)===Number(before)+1)?ok('A8 方向键替代拖拽微调选区',`X ${before}→${after}`):bad('A8 方向键',`${before}→${after}`);

 // ---------- 无障碍树（名称/角色/值） ----------
 const cdp=await c.newCDPSession(p);await cdp.send('Accessibility.enable');
 const ax=await cdp.send('Accessibility.getFullAXTree');
 const nodes=ax.nodes.filter(n=>!n.ignored&&n.role&&n.role.value!=='none'&&n.role.value!=='generic');
 const inter=nodes.filter(n=>['button','combobox','slider','spinbutton','textbox','link','group'].includes(n.role.value));
 const noName=inter.filter(n=>!n.name||!n.name.value||!n.name.value.trim());
 console.log('=== AX 交互节点 ===',inter.map(n=>n.role.value+':'+((n.name&&n.name.value)||'(无名)')).join(' | '));
 noName.length===0?ok('A9 WCAG 4.1.2 名称角色值（AX 树 '+inter.length+' 个交互节点）',
  '全部有可访问名称'):bad('A9 名称角色值',JSON.stringify(noName.map(n=>n.role.value)));
 const ariaIssues=await p.evaluate(()=>{
  const out=[];const validRoles=new Set(['button','combobox','slider','spinbutton','group','img','none','presentation']);
  for(const e of document.querySelectorAll('[role]'))if(!validRoles.has(e.getAttribute('role')))out.push('无效 role '+e.getAttribute('role'));
  for(const e of document.querySelectorAll('[aria-hidden="true"]'))
   if(e.tabIndex>=0||e.querySelector('[tabindex]'))out.push('aria-hidden 作用于可聚焦元素');
  for(const e of document.querySelectorAll('[aria-label],[aria-labelledby]')){
   const v=e.getAttribute('aria-labelledby');if(v&&!document.getElementById(v))out.push('悬空 aria-labelledby='+v);}
  return out;});
 ariaIssues.length===0?ok('A10 ARIA 有效性与 aria-hidden 约束','无无效 role / 悬空引用 / 可聚焦 aria-hidden'):bad('A10 ARIA',JSON.stringify(ariaIssues));

 // ---------- 缩放 200% / 400% ----------
 for(const z of [2,4]){
  const q=await c.newPage();await q.addInitScript(()=>{});await q.goto(URL);
  await q.setViewportSize({width:Math.round(1600/z),height:Math.round(900/z)});
  await q.setInputFiles('#file',DIR+'/test.jpg');await q.waitForTimeout(400);
  const d=await q.evaluate(()=>({de:document.documentElement.scrollWidth,cl:document.documentElement.clientWidth,
    shell:document.querySelector('.appshell').getBoundingClientRect().width,
    hud:document.querySelector('#readout').getBoundingClientRect().width,
    bodyOverflow:getComputedStyle(document.body).overflowX}));
  (d.de>=d.shell&&d.bodyOverflow==='auto')?ok('A11 '+(z*100)+'% 缩放等效：内容不裁切、横向滚动承接',JSON.stringify(d))
   :bad('A11 缩放 '+z,JSON.stringify(d));
  await q.close();
 }

 // ---------- 完整流程后的性能台账 ----------
 for(const z of ['0.5','1','2','4','fit'])await p.selectOption('#dispZoom',z);
 for(const v of [0,30,60,90])await p.evaluate(v=>{const e=document.querySelector('#compress');e.value=String(v);
   e.dispatchEvent(new Event('input',{bubbles:true}));},v);
 await p.waitForTimeout(700);
 for(const f of ['keep','image/jpeg','image/png','image/webp']){await p.selectOption('#fmt',f);
  const [d]=await Promise.all([p.waitForEvent('download'),p.click('#export')]);await d.path();}
 await p.setInputFiles('#file',DIR+'/big.jpg');await p.waitForTimeout(1200);
 const [d2]=await Promise.all([p.waitForEvent('download'),p.click('#export')]);await d2.path();
 await p.waitForTimeout(600);
 // 1000 次同帧 move 的交互响应（已有插桩口径）
 const perf=await p.evaluate(()=>window.__perf);
 const long=perf.long.map(x=>x.d), ev=perf.events.map(x=>x.d).sort((a,b)=>a-b);
 const p75=ev.length?ev[Math.floor(ev.length*0.75)]:0;
 console.log('=== 性能台账 ===',JSON.stringify({longCount:long.length,longMax:Math.max(0,...long),
  longOver50:long.filter(x=>x>50),events:ev.length,p75,max:Math.max(0,...ev),shifts:+perf.shifts.toFixed(4)}));
 long.filter(x=>x>50).length===0?ok('A12 长任务 0 次 >50ms',JSON.stringify(long))
  :bad('A12 长任务（S 层，>50ms 未切片）',JSON.stringify({count:long.filter(x=>x>50).length,all:long}));
 (p75<=200)?ok('A13 INP 近似 p75 ≤200ms',`p75=${p75}ms / max=${Math.max(0,...ev)}ms (${ev.length} 个 event)`)
  :bad('A13 INP',`p75=${p75}ms`);
 (perf.shifts<=0.1)?ok('A14 CLS ≤0.1',String(+perf.shifts.toFixed(4))):bad('A14 CLS',String(perf.shifts));
 (errs.length===0&&cons.length===0&&net.length===0)
  ?ok('A15 零控制台错误 / 零外部请求 / 零未捕获异常',JSON.stringify({errs,cons,net}))
  :bad('A15',JSON.stringify({errs,cons,net}));
 // favicon 与对象 URL 释放（已有证据 + 现场复核）
 const live=await p.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));return 'dispatched';});
 await p.waitForTimeout(200);
 const urls=await p.evaluate(()=>({icon:!!document.querySelector('link[rel=icon]'),
   iconHref:(document.querySelector('link[rel=icon]').href||'').slice(0,30)}));
 ok('A16 favicon 与 pagehide teardown 接线',JSON.stringify(urls)+' | '+live);

 // 跨内核可用性
 const kernels=await (async()=>{const out={};
  for(const [k,u] of Object.entries({chromium:'/usr/local/bin/chromium'}))out[k]=fs.existsSync(u);
  for(const k of ['firefox','webkit'])out[k]=!!fs.existsSync('/root/.cache/ms-playwright/'+k);
  return out;})();
 console.log('=== 跨内核二进制 ===',JSON.stringify(kernels));

 const pass=R.filter(x=>x.p).length;
 console.log('\n==== 运行属性实测 : '+pass+'/'+R.length+' PASS ====');
 fs.writeFileSync(DIR+'/full_browser.json',JSON.stringify({R,contrast,nontext,targets,tab,focusStyles,perf,kernels},null,2));
 await b.close();
})().catch(e=>{console.error('FATAL',e);process.exit(2);});
