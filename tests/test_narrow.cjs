const ROOT=require('path').resolve(__dirname,'..');
/* 专项：单一宽度容器 —— 布局几何跨所有窗口宽度零漂移，窄窗口只由一条横向滚动规则处理 */
const {chromium}=require('playwright');
const fs=require('fs');
const DIR=ROOT+'/tests/fixtures';
const URL='file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html';
const WIDTHS=[240,280,320,360,390,430,480,520,521,560,600,760,1200,1600];
const R=[];const ok=(n,d)=>{R.push({n,p:1,d});console.log('PASS  '+n+(d?'  | '+d:''));};
const bad=(n,d)=>{R.push({n,p:0,d});console.log('FAIL  '+n+'  | '+d);};
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:(process.env.CHROMIUM_PATH&&require('fs').existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(require('fs').existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined),args:['--no-sandbox']});
 const rows=[];
 for(const w of WIDTHS){
  const c=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:w,height:800},deviceScaleFactor:2});
  const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL);
  await p.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
  await p.setInputFiles('#file',DIR+'/test.jpg');
  await p.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
  const d=await p.evaluate(()=>{
   const R=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();
     return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};};
   const hud=document.querySelector('#readout'),ca=document.querySelector('.canvasarea'),
         shell=document.querySelector('.appshell'),body=document.body;
   return {shell:R('.appshell'),top:R('header'),side:R('.sidebar'),ca:R('.canvasarea'),
     vg:R('.viewgroup'),card:R('.card'),disp:R('#dispZoom'),hundred:R('#resetView'),
     fit:R('#fitView'),loupe:R('#loupeZoom'),export:R('#export'),est:R('.estbar'),
     hud:R('#readout'),hudClip:hud.scrollWidth>hud.clientWidth+1,
     hudInside:hud.getBoundingClientRect().right<=ca.getBoundingClientRect().right+1,
     hudText:hud.textContent,
     shellClip:shell.scrollWidth>shell.clientWidth+1,
     bodyOverflowX:getComputedStyle(body).overflowX,
     bodyScroll:body.scrollWidth>body.clientWidth+1,
     doc:document.documentElement.scrollWidth,inner:window.innerWidth,
     vw:document.querySelector('#viewport').clientWidth,
     vh:document.querySelector('#viewport').clientHeight};
  });
  d.w=w;d.errs=errs;rows.push(d);

  // C1 唯一宽度契约 + 唯一溢出规则
  const wantShell=Math.max(1200,w);
  (d.shell.w===wantShell && d.side.w===288 && d.ca.w===wantShell-288
    && d.bodyOverflowX==='auto' && !d.shellClip && errs.length===0)
   ?ok('C1 '+w+'px 容器 = max(1200, 窗口) / 侧栏恒 288 / 画布 = 容器−288，内部无溢出',
      `shell=${d.shell.w} side=${d.side.w} ca=${d.ca.w} body.overflow-x=${d.bodyOverflowX} 可横向滚动=${d.bodyScroll}`)
   :bad('C1 '+w,JSON.stringify(d));

  // C2 左右布局：参数栏恒在左、画布同行（未移到下方）
  (d.side.x===0 && d.ca.x>=d.side.w-1 && d.ca.y===d.side.y
   && d.vg.y>=d.side.y && d.card.y>d.vg.y && d.export.y>d.card.y && d.est.y>d.export.y)
   ?ok('C2 '+w+'px 参数栏恒在左、画布同行，顺序 视图组→裁剪→导出→预估',
      `侧栏@x=0 → 画布@x=${d.ca.x} (y=${d.ca.y}) 按钮 y=${d.export.y} 预估 y=${d.est.y}`)
   :bad('C2 '+w,JSON.stringify(d));

  // C3 控件列左对齐一致
  (Math.abs(d.vg.x-d.card.x)<=1 && Math.abs(d.disp.x-d.loupe.x)<=1
   && Math.abs(d.hundred.x-d.fit.x)<=1)
   ?ok('C3 '+w+'px 控件列左对齐（视图组=卡片、下拉同列、按钮同列）',
      `vg/card ${d.vg.x}/${d.card.x} 下拉 ${d.disp.x} 按钮 ${d.hundred.x}`)
   :bad('C3 '+w,JSON.stringify(d));

  // C4 上一轮 BUG 回归：HUD 单行完整、不换行成竖条、不裁字、不溢出画布区
  (!d.hudClip && d.hud.h<=30 && d.hud.w>=200 && d.hudInside)
   ?ok('C4 '+w+'px 悬浮信息条单行完整（竖条/裁字 BUG 不复现）',
      `${d.hud.w}×${d.hud.h} "${d.hudText}"`)
   :bad('C4 '+w,JSON.stringify(d));

  // C5 控件可用性：100% / 自适应 / 放大镜
  await p.click('#resetView');const z1=await p.locator('#dispZoom').inputValue();
  await p.click('#fitView');const z2=await p.locator('#dispZoom').inputValue();
  await p.selectOption('#loupeZoom','8');const l=await p.locator('#loupeZoom').inputValue();
  (z1==='1'&&z2==='fit'&&l==='8')
   ?ok('C5 '+w+'px 视图控件全部可用','100% → 自适应 → 放大镜 8×')
   :bad('C5 '+w,JSON.stringify({z1,z2,l}));

  // C6 fit 后画布收敛到可视区
  const fit=await p.evaluate(()=>({sw:document.querySelector('#stage').clientWidth,
    sh:document.querySelector('#stage').clientHeight,
    vw:document.querySelector('#viewport').clientWidth,
    vh:document.querySelector('#viewport').clientHeight}));
  (fit.sw<=fit.vw+1&&fit.sh<=fit.vh+1)
   ?ok('C6 '+w+'px 自适应后画布收敛',`${fit.sw}×${fit.sh} ≤ ${fit.vw}×${fit.vh}`)
   :bad('C6 '+w,JSON.stringify(fit));

  await p.screenshot({path:DIR+'/screenshot_container_'+w+'.png',fullPage:true});
  await c.close();
 }

 // C7 核心判据：固定契约内的控件几何跨 14 个宽度零漂移；
 //    容器/顶栏/画布区允许按 max(1200, w) 公式铺满，但必须逐一精确等于公式（不是任意漂移）
 const keys=['side','vg','card','disp','hundred','fit','loupe','export','est','hud'];
 const drift={};
 for(const k of keys){
  drift[k]=Object.fromEntries(['x','y','w','h'].map(a=>[a,
    Math.max(...rows.map(r=>r[k][a]))-Math.min(...rows.map(r=>r[k][a]))]));
 }
 const badDrift=Object.entries(drift).filter(([k,v])=>Object.values(v).some(x=>x!==0));
 const formulaOK=rows.every(r=>r.shell.w===Math.max(1200,r.w) && r.top.w===r.shell.w
   && r.ca.w===r.shell.w-288 && r.ca.h===r.shell.h-64);
 (badDrift.length===0&&formulaOK)
  ?ok('C7 10 个控件 × 4 属性跨 240–1600px 零漂移；容器/画布仅按单一公式伸缩',
      `视图组 ${rows[0].vg.w}×${rows[0].vg.h} / 侧栏 ${rows[0].side.w} 恒定；shell=max(1200,w), ca=shell−288`)
  :bad('C7 几何漂移/公式',JSON.stringify({badDrift,formulaOK}));

 // C8 无 @media 断点（布局决策只在一处）
 const mediaCount=await (async()=>{const c=await b.newContext();const p=await c.newPage();
  await p.goto(URL);const n=await p.evaluate(()=>{
    let n=0;for(const s of document.styleSheets){try{for(const r of s.cssRules)
      if(r.type===CSSRule.MEDIA_RULE)n++;}catch(e){}}return n;});await c.close();return n;})();
 (mediaCount===0)?ok('C8 CSS 媒体查询断点数 = 0（布局决策收敛到单一容器）','@media 0 个')
  :bad('C8 断点残留','@media '+mediaCount+' 个');

 // C9 桌面窄窗口：唯一一条溢出规则必须真的能滚到画布（不能只撑开不滚动）
 {
  const c=await b.newContext({viewport:{width:390,height:844}});
  const p=await c.newPage();await p.goto(URL);
  await p.setInputFiles('#file',DIR+'/test.jpg');await p.waitForTimeout(500);
  const before=await p.evaluate(()=>({de:document.documentElement.scrollWidth,
    cl:document.documentElement.clientWidth,x:window.scrollX}));
  await p.mouse.move(200,400);await p.mouse.wheel(600,0);await p.waitForTimeout(250);
  const after=await p.evaluate(()=>window.scrollX);
  (before.de===1200&&before.cl===390&&after>=500)
   ?ok('C9 桌面窄窗口横向滚动生效（滚到画布区）',
       `scrollWidth=${before.de} client=${before.cl} → scrollX=${after}`)
   :bad('C9 横向滚动',JSON.stringify({before,after}));
  await c.close();
 }
 // C10 移动视口：布局视口扩到容器宽，触摸平移可到画布（不依赖断点）
 {
  const c=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},deviceScaleFactor:2});
  const p=await c.newPage();await p.goto(URL);
  await p.setInputFiles('#file',DIR+'/test.jpg');await p.waitForTimeout(500);
  const cdp=await c.newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:300,y:400,id:1}]});
  for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:300-i*40,y:400,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await p.waitForTimeout(300);
  const off=await p.evaluate(()=>visualViewport.offsetLeft);
  (off>=400)?ok('C10 移动视口触摸平移生效（visualViewport 到画布）',`offsetLeft=${off}`)
    :bad('C10 移动平移',`offsetLeft=${off}`);
  await c.close();
 }

 const pass=R.filter(x=>x.p).length;
 console.log('\n==== 单一宽度容器专项 : '+pass+'/'+R.length+' PASS ====');
 fs.writeFileSync(DIR+'/container.json',JSON.stringify({R,rows,drift,mediaCount},null,2));
 await b.close();
 if(pass!==R.length) process.exitCode=1;
})().catch(e=>{console.error('FATAL',e);process.exit(2);});
