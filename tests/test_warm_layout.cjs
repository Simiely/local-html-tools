const ROOT=require('path').resolve(__dirname,'..');
/* 本轮专项：视图组上移 / 导出按钮下放 / 暖咖色 / 预览按输出比例 */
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

 // W1 视图组在侧栏内、且在裁剪卡片上方；顶栏不再有视图组与导出按钮
 const L=await p.evaluate(()=>{
   const R=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();
     return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};};
   return {vg:R('.viewgroup'),crop:R('.card'),exportCard:R('.card:nth-of-type(2)'),
     exportBtn:R('#export'),est:R('.estbar'),top:R('header'),side:R('.sidebar'),
     topVG:document.querySelectorAll('header .viewgroup').length,
     topPrimary:document.querySelectorAll('header .btn.primary').length,
     disp:R('#dispZoom'),loupe:R('#loupeZoom')};
 });
 (L.vg.x>=L.side.x && L.vg.x+L.vg.w<=L.side.x+L.side.w && L.vg.y<L.crop.y
   && L.topVG===0 && L.topPrimary===0)
  ?ok('W1 视图组置于侧栏「裁剪」区块之上，顶栏已清空',
      `viewgroup y=${L.vg.y} < 裁剪卡片 y=${L.crop.y} | 顶栏视图组=${L.topVG} 主按钮=${L.topPrimary}`)
  :bad('W1 视图组位置',JSON.stringify(L));

 // W2 导出按钮在导出区块内，预估条改到按钮下方（按钮位置不被预估文本推动）
 (L.est.y>L.exportBtn.y+L.exportBtn.h-2 && L.exportBtn.x>=L.side.x
   && L.exportBtn.x+L.exportBtn.w<=L.side.x+L.side.w && L.exportBtn.w>=200)
  ?ok('W2 预估条置于「导出并下载」按钮下方',`按钮 y=${L.exportBtn.y} < 预估条 y=${L.est.y}，宽=${L.exportBtn.w}`)
  :bad('W2 预估条位置',JSON.stringify(L));

 // W3 暖咖色：token 与实际取样都不是冷蓝（B 通道不低于 R）
 const T=await p.evaluate(()=>{
   const cs=getComputedStyle(document.documentElement);
   const g=n=>cs.getPropertyValue(n).trim();
   const rgb=s=>{const m=s.match(/\d+/g);return m?m.slice(0,3).map(Number):null;};
   return {accent:g('--accent'),bg:g('--bg'),fg:g('--fg'),
     topbarBg:getComputedStyle(document.querySelector('header')).backgroundColor,
     cardBg:getComputedStyle(document.querySelector('.card')).backgroundColor,
     stageBg:getComputedStyle(document.querySelector('.canvasarea')).backgroundColor,
     primaryBg:getComputedStyle(document.querySelector('#export')).backgroundColor,
     _rgb:null};
 });
 const warm=v=>{
   if(v.startsWith('#')) return parseInt(v.slice(1,3),16)>parseInt(v.slice(5,7),16);
   const m=v.match(/\d+/g); return m&&Number(m[0])>Number(m[2]);
 };
 (warm(T.accent)&&warm(T.bg)&&warm(T.topbarBg)&&warm(T.cardBg)&&warm(T.stageBg)&&warm(T.primaryBg))
  ?ok('W3 整体暖咖色调（关键表面 R>B，无残留冷蓝）',
      `accent=${T.accent} bg=${T.bg} topbar=${T.topbarBg} card=${T.cardBg} stage=${T.stageBg} primary=${T.primaryBg}`)
  :bad('W3 色调',JSON.stringify(T));

 // W4 视图组两行网格仍可用：倍率与放大镜都能改
 await p.selectOption('#dispZoom','1');
 await p.selectOption('#loupeZoom','8');
 const d1=await p.locator('#dispZoom').inputValue(), l1=await p.locator('#loupeZoom').inputValue();
 (d1==='1'&&l1==='8')?ok('W4 移位后视图控件功能不变',`显示=${d1} 放大镜=${l1}×`):bad('W4 控件',d1+'/'+l1);
 await p.click('#resetView');

 // W5 结果预览按输出画布比例（宽 / 高 / 方 三种）
 const cases=[['宽','864','300'],['高','300','864'],['方','600','600']];
 for(const [name,w,h] of cases){
   await p.evaluate(([W,H])=>{
     for(const [id,v] of [['inW',W],['inH',H]]){
       const e=document.querySelector('#'+id);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));
     }
   },[w,h]);
   const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#export')]);
   await dl.saveAs(DIR+'/warm_'+name+'.'+dl.suggestedFilename().split('.').pop());
   await p.waitForTimeout(100);
   const m=await p.evaluate(()=>{
     const i=document.querySelector('#resultImg'),r=i.getBoundingClientRect();
     const t=document.querySelector('#resultMeta').textContent.match(/输出 (\d+)×(\d+)/);
     return {w:Math.round(r.width),h:Math.round(r.height),
       ow:t?Number(t[1]):0,oh:t?Number(t[2]):0,
       natural:[i.naturalWidth,i.naturalHeight],
       prev:Math.round(document.querySelector('.preview').getBoundingClientRect().width)};
   });
   const err=Math.abs(m.w/m.h - m.ow/m.oh)/(m.ow/m.oh);
   const longest=Math.max(m.w,m.h);
   (m.ow>0 && err<0.02 && longest>=138 && longest<=140 && m.prev===140 && m.natural[0]===m.ow && m.natural[1]===m.oh)
    ?ok('W5 '+name+'图预览按输出比例显示',
        `输出 ${m.ow}×${m.oh} → 预览 ${m.w}×${m.h}（比例误差 ${(err*100).toFixed(1)}%，最长边 ${longest}）`)
    :bad('W5 '+name,JSON.stringify(m));
 }
 await p.screenshot({path:DIR+'/screenshot_warm.png',fullPage:true});

 // W6 透明转 JPEG 白底契约未被色调改动破坏
 await p.setInputFiles('#file',DIR+'/alpha.png');
 await p.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 600×400'),{timeout:15000});
 await p.selectOption('#fmt','image/jpeg');
 const [d2]=await Promise.all([p.waitForEvent('download'),p.click('#export')]);
 const fp=DIR+'/warm_alpha.jpg'; await d2.saveAs(fp);
 const sharpOK=await p.evaluate(async()=>{
   // 用结果预览图自身读像素（blob URL 同源可读）
   const i=document.querySelector('#resultImg');
   await i.decode();
   const cv=document.createElement('canvas');cv.width=i.naturalWidth;cv.height=i.naturalHeight;
   const x=cv.getContext('2d');x.drawImage(i,0,0);
   const d=x.getImageData(0,0,1,1).data;
   return [d[0],d[1],d[2]];
 });
 (sharpOK[0]>=250&&sharpOK[1]>=250&&sharpOK[2]>=250)
  ?ok('W6 透明转 JPEG 白底仍为纯白（输出字节契约未变）','角点 RGB='+sharpOK.join(','))
  :bad('W6 白底契约','角点 RGB='+sharpOK.join(','));

 // W7 响应式：视图组跟参数栏走，画布仍在上
 const m=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},deviceScaleFactor:2});
 const q=await m.newPage(); await q.goto(URL);
 await q.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
 await q.setInputFiles('#file',DIR+'/test.jpg');
 await q.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
 const ml=await q.evaluate(()=>({ca:document.querySelector('.canvasarea').getBoundingClientRect().y,
   sb:document.querySelector('.sidebar').getBoundingClientRect().y,
   vg:document.querySelector('.viewgroup').getBoundingClientRect().y,
   crop:document.querySelector('.card').getBoundingClientRect().y,
   ex:document.querySelector('#export').getBoundingClientRect().y,
   top:Math.round(document.querySelector('header').getBoundingClientRect().height)}));
 (ml.ca===ml.sb && ml.vg>=ml.sb && ml.vg<ml.crop && ml.ex>ml.crop && ml.top>=64)
  ?ok('W7 响应式：参数栏恒在左与画布同行，视图组→裁剪→导出顺序不变',JSON.stringify(ml))
  :bad('W7 响应式',JSON.stringify(ml));
 await q.screenshot({path:DIR+'/screenshot_warm_mobile.png',fullPage:true});
 await m.close();

 (net.length===0&&errs.length===0)?ok('W8 零外链 / 零报错',`net=${net.length} errs=${errs.length}`)
   :bad('W8',JSON.stringify({net,errs}));
 const pass=R.filter(x=>x.p).length;
 console.log('\n==== 暖咖与布局专项 : '+pass+'/'+R.length+' PASS ====');
 fs.writeFileSync(DIR+'/warm_layout.json',JSON.stringify(R,null,2));
 await b.close();
 if(pass!==R.length) process.exitCode=1;
})().catch(e=>{console.error('FATAL',e);process.exit(2);});
