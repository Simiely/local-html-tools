const ROOT=require('path').resolve(__dirname,'..');
/* 本轮专项：空提示条隐藏 / 预估条不推按钮 / 「自适应」按钮在 100% 下方且可用 */
const {chromium}=require('playwright');
const fs=require('fs');
const DIR=ROOT+'/tests/fixtures';
const URL='file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html';
const R=[];const ok=(n,d)=>{R.push({n,p:1,d});console.log('PASS  '+n+(d?'  | '+d:''));};
const bad=(n,d)=>{R.push({n,p:0,d});console.log('FAIL  '+n+'  | '+d);};
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:(process.env.CHROMIUM_PATH&&require('fs').existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(require('fs').existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined),args:['--no-sandbox']});
 const c=await b.newContext({acceptDownloads:true,viewport:{width:1600,height:900}});
 const p=await c.newPage(); const errs=[],net=[];
 p.on('pageerror',e=>errs.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
 p.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('blob:'))net.push(r.url());});
 await p.goto(URL);
 await p.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);

 await p.setInputFiles('#file',DIR+'/test.jpg');
 await p.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});

 // S1 空提示条：无虚线框、不占空间（编辑器可见后检查）
 const s1=await p.evaluate(()=>{const e=document.querySelector('.statusbar'),cs=getComputedStyle(e);
   return {hidden:e.hidden, h:Math.round(e.getBoundingClientRect().height),
     border:cs.borderTopWidth, borderStyle:cs.borderTopStyle, bg:cs.backgroundColor};});
 (s1.hidden&&s1.h===0&&(s1.border==='0px'||s1.borderStyle==='none'))
   ?ok('S1 左下角空虚线框已消除（冗余而非错误，容器隐藏）',JSON.stringify(s1))
   :bad('S1 空提示条',JSON.stringify(s1));

 // S2 有动态提示时容器出现（功能没被误删）
 await p.click('#rotR');
 const s2=await p.evaluate(()=>{const e=document.querySelector('.statusbar');
   return {hidden:e.hidden,h:Math.round(e.getBoundingClientRect().height),
     text:document.querySelector('#notes').textContent};});
 (!s2.hidden&&s2.h>0&&s2.text.includes('已旋转'))
   ?ok('S2 有提示时动态出现，动态人话提示未丢失',`h=${s2.h}px "${s2.text}"`)
   :bad('S2 提示出现',JSON.stringify(s2));
 // 反向旋转也会给提示；真正清空发生在换图时（note('')）
 await p.setInputFiles('#file',DIR+'/test.jpg');
 await p.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
 const s2b=await p.evaluate(()=>({hidden:document.querySelector('.statusbar').hidden,
   h:Math.round(document.querySelector('.statusbar').getBoundingClientRect().height),
   text:document.querySelector('#notes').textContent}));
 (s2b.hidden&&s2b.h===0&&s2b.text==='')
   ?ok('S2b 换图清空提示后容器再次隐藏',JSON.stringify(s2b))
   :bad('S2b 提示清空',JSON.stringify(s2b));

 // S3 预估条在按钮下方
 const L=await p.evaluate(()=>{
   const R=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();
     return {y:Math.round(r.y),x:Math.round(r.x),w:Math.round(r.width),h:Math.round(r.height)};};
   return {btn:R('#export'),est:R('.estbar'),q:R('#compress'),card:R('.card:nth-of-type(2)')};
 });
 (L.est.y>=L.btn.y+L.btn.h && L.est.y<=L.card.y+L.card.h)
  ?ok('S3 预估条位于「导出并下载」下方',`按钮 y=${L.btn.y} 高=${L.btn.h} → 预估条 y=${L.est.y}`)
  :bad('S3 预估条位置',JSON.stringify(L));

 // S4 参数连续变化（含「预估中…」→结果文本切换）时按钮不跳
 const ys=[];
 for(let i=0;i<6;i++){
   await p.evaluate(v=>{const e=document.querySelector('#compress');e.value=String(v);
     e.dispatchEvent(new Event('input',{bubbles:true}));},i*15);
   await p.waitForTimeout(60);
   ys.push(await p.evaluate(()=>Math.round(document.querySelector('#export').getBoundingClientRect().y)));
 }
 await p.waitForTimeout(500);
 ys.push(await p.evaluate(()=>Math.round(document.querySelector('#export').getBoundingClientRect().y)));
 const stable=ys.every(y=>y===ys[0]);
 const estText=await p.locator('#estimate').innerText();
 stable?ok('S4 6 次参数变化 + 预估刷新期间按钮 y 恒定（UI 不跳）',
   `y 序列 ${ys.join(',')} | 最终预估="${estText}"`)
   :bad('S4 按钮跳动',`y 序列 ${ys.join(',')}`);

 // S5 「自适应」按钮在 100% 正下方、同列，且功能正确
 const G=await p.evaluate(()=>{
   const R=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();
     return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};};
   return {hundred:R('#resetView'),fit:R('#fitView'),disp:R('#dispZoom'),loupe:R('#loupeZoom'),
     vg:R('.viewgroup'),label:document.querySelector('#fitView').textContent.trim()};
 });
 (G.label==='自适应' && Math.abs(G.fit.x-G.hundred.x)<=2 && G.fit.y>G.hundred.y
   && Math.abs(G.fit.w-G.hundred.w)<=2)
  ?ok('S5 「自适应」按钮位于 100% 按钮正下方同列',
      `100% (${G.hundred.x},${G.hundred.y}) → 自适应 (${G.fit.x},${G.fit.y}) 宽 ${G.fit.w}`)
  :bad('S5 自适应位置',JSON.stringify(G));

 await p.selectOption('#dispZoom','4');
 const stage4=await p.evaluate(()=>document.querySelector('#stage').clientWidth);
 await p.click('#fitView');
 const st=await p.evaluate(()=>({z:document.querySelector('#dispZoom').value,
   w:document.querySelector('#stage').clientWidth,h:document.querySelector('#stage').clientHeight,
   vw:document.querySelector('#viewport').clientWidth,vh:document.querySelector('#viewport').clientHeight,
   hud:document.querySelector('#readout').textContent}));
 (st.z==='fit'&&st.w<=st.vw+1&&st.h<=st.vh+1&&st.w<stage4&&st.hud.includes('适应窗口'))
  ?ok('S6 从 400% 一键回自适应并收敛到可视范围',
      `400% stage=${stage4} → fit stage=${st.w}×${st.h} ≤ ${st.vw}×${st.vh} | HUD 适应窗口`)
  :bad('S6 自适应功能',JSON.stringify({stage4,st}));

 // S7 两个按钮来回切换不破坏坐标换算
 await p.click('#resetView'); await p.click('#fitView'); await p.click('#resetView');
 const z=await p.locator('#dispZoom').inputValue();
 const w=await p.evaluate(()=>document.querySelector('#stage').clientWidth);
 (z==='1'&&w===1200)?ok('S7 100% / 自适应 反复切换后倍率与画布一致','最终 100% stage=1200')
   :bad('S7 反复切换',JSON.stringify({z,w}));

 // S8 一次完整导出仍可用（预估与按钮重排未动内核）
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#export')]);
 const buf=fs.readFileSync(await dl.path());
 (buf[0]===0xff&&buf[1]===0xd8)?ok('S8 导出链路未受影响（魔数 JPEG）',dl.suggestedFilename())
   :bad('S8 导出',dl.suggestedFilename());
 await p.screenshot({path:DIR+'/screenshot_settle.png',fullPage:true});

 // S9 响应式：100% / 自适应 均在视图组内，画布仍在上
 const m=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},deviceScaleFactor:2});
 const q=await m.newPage();await q.goto(URL);
 await q.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
 await q.setInputFiles('#file',DIR+'/test.jpg');
 await q.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
 const ml=await q.evaluate(()=>{
   const R=s=>document.querySelector(s).getBoundingClientRect();
   return {ca:R('.canvasarea').y,sb:R('.sidebar').y,vg:R('.viewgroup').y,
     h:R('#resetView').y,f:R('#fitView').y,ex:R('#export').y,est:R('.estbar').y};
 });
 (ml.ca===ml.sb&&ml.h>=ml.vg&&ml.f>ml.h&&ml.est>ml.ex)
  ?ok('S9 窄屏：侧栏恒在左与画布同行，视图组(100%/自适应)→导出→预估',JSON.stringify(ml))
  :bad('S9 响应式',JSON.stringify(ml));
 await m.close();

 (net.length===0&&errs.length===0)?ok('S10 零外链 / 零报错',`net=${net.length} errs=${errs.length}`)
   :bad('S10',JSON.stringify({net,errs}));
 const pass=R.filter(x=>x.p).length;
 console.log('\n==== 布局稳定专项 : '+pass+'/'+R.length+' PASS ====');
 fs.writeFileSync(DIR+'/ui_settle.json',JSON.stringify(R,null,2));
 await b.close();
 if(pass!==R.length) process.exitCode=1;
})().catch(e=>{console.error('FATAL',e);process.exit(2);});
