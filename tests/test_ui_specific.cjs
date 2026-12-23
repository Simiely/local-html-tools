const ROOT=require('path').resolve(__dirname,'..');
/* UI 重构专项：新增入口（工作区拖放）、去重、悬浮层不占行高、响应式分区、零外链 */
const {chromium}=require('playwright');
const fs=require('fs');
const DIR=ROOT+'/tests/fixtures';
const URL='file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html';
const results=[];
const ok=(n,d)=>{results.push({n,p:1,d});console.log('PASS  '+n+(d?'  | '+d:''));};
const bad=(n,d)=>{results.push({n,p:0,d});console.log('FAIL  '+n+'  | '+d);};

(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:(process.env.CHROMIUM_PATH&&require('fs').existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(require('fs').existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined),args:['--no-sandbox']});
 const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:1600,height:900}});
 const page=await ctx.newPage();
 const errs=[],net=[];
 page.on('pageerror',e=>errs.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
 page.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('blob:'))net.push(r.url());});
 await page.addInitScript(()=>{window.__dec=0;
   const o=window.createImageBitmap?window.createImageBitmap.bind(window):null;
   if(o)window.createImageBitmap=function(...a){window.__dec++;return o(...a);};});
 await page.goto(URL);
 await page.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);

 // U1 顶栏按钮载入（原 #drop 大区域 → 顶栏小按钮），ID 与接线未变
 await page.setInputFiles('#file',DIR+'/test.jpg');
 await page.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
 const brand=await page.locator('.brand h1').innerText();
 const dropBox=await page.locator('#drop').boundingBox();
 const okU1=brand==='图片裁剪' && dropBox.y<64 && dropBox.width<160;
 okU1?ok('U1 顶栏「打开图片」按钮化且可用',`${brand} | 按钮 ${Math.round(dropBox.width)}×${Math.round(dropBox.height)} @y=${Math.round(dropBox.y)}`)
     :bad('U1 顶栏按钮',JSON.stringify({brand,dropBox}));

 // U2 工作区拖放（新增 document 接线）：字节由 Node 侧读入，避免 file:// XHR 的 CORS 限制
 const bytes=Array.from(fs.readFileSync(DIR+'/alpha.png'));
 await page.evaluate(arr=>{window.__buf=arr;},bytes);
 const hasBuf=await page.evaluate(()=>Array.isArray(window.__buf)&&window.__buf.length>0);
 if(hasBuf){
   await page.evaluate(()=>{
     const d=new DataTransfer();
     d.items.add(new File([new Uint8Array(window.__buf)],'alpha.png',{type:'image/png'}));
     const c=document.querySelector('.canvasarea');
     c.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:d}));
     c.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:d}));
   });
   await page.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 600×400'),{timeout:15000}).catch(()=>{});
   const t=await page.locator('#readout').innerText();
   t.includes('原图 600×400')?ok('U2 工作区任意位置拖放可载入','readout='+t):bad('U2 工作区拖放','readout='+t);
 } else bad('U2 工作区拖放','无法预读测试图片');

 // U3 在 #drop 按钮上拖放不得重复解码（去重接线）
 await page.evaluate(()=>{window.__dec=0;});
 if(hasBuf){
   await page.evaluate(()=>{
     const d=new DataTransfer();
     d.items.add(new File([new Uint8Array(window.__buf)],'alpha.png',{type:'image/png'}));
     const t=document.querySelector('#drop');
     t.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:d}));
     t.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:d}));
   });
   await page.waitForTimeout(600);
   const n=await page.evaluate(()=>window.__dec);
   n===1?ok('U3 顶栏按钮拖放不重复载入（解码 1 次）','createImageBitmap 调用='+n)
        :bad('U3 拖放去重','createImageBitmap 调用='+n+'（期望 1）');
 } else bad('U3 拖放去重','缺少测试图片');

 // U4 悬浮层不占行高：HUD 与结果卡显示前后 viewport 几何不变
 await page.setInputFiles('#file',DIR+'/test.jpg');
 await page.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
 const g0=await page.evaluate(()=>{const v=document.querySelector('#viewport').getBoundingClientRect();
   return {x:Math.round(v.x),y:Math.round(v.y),w:Math.round(v.width),h:Math.round(v.height)};});
 const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#export')]);
 await dl.saveAs(DIR+'/ui_specific.jpg');
 await page.waitForTimeout(150);
 const g1=await page.evaluate(()=>{const v=document.querySelector('#viewport').getBoundingClientRect();
   return {x:Math.round(v.x),y:Math.round(v.y),w:Math.round(v.width),h:Math.round(v.height)};});
 const r=await page.locator('#result').boundingBox();
 const cv=await page.locator('.canvasarea').boundingBox();
 const stable=JSON.stringify(g0)===JSON.stringify(g1);
 const anchored=r.x+r.width<=cv.x+cv.width+1 && r.y+r.height<=cv.y+cv.height+1 && r.x>cv.x+cv.width/2;
 (stable&&anchored)?ok('U4 结果卡/HUD 不占行高且结果卡锚定右下',`viewport 前后 ${JSON.stringify(g0)} | 结果卡 y=${Math.round(r.y)}`)
   :bad('U4 悬浮层',JSON.stringify({g0,g1,r,cv}));

 // U5 HUD 显示实时倍率且跟随显示倍率变化
 await page.selectOption('#dispZoom','0.5');
 await page.waitForTimeout(80);
 const z=await page.locator('#readout').innerText();
 z.includes('50%')?ok('U5 悬浮信息条实时倍率','readout='+z):bad('U5 实时倍率','readout='+z);
 await page.selectOption('#dispZoom','1');

 // U6 fit 收敛到画布区可视高度
 await page.selectOption('#dispZoom','fit');
 const fit=await page.evaluate(()=>({sh:document.querySelector('#stage').clientHeight,
   vh:document.querySelector('#viewport').clientHeight,sw:document.querySelector('#stage').clientWidth,
   vw:document.querySelector('#viewport').clientWidth}));
 (fit.sh<=fit.vh+1&&fit.sw<=fit.vw+1)?ok('U6 适应窗口收敛到画布区可视范围',JSON.stringify(fit))
   :bad('U6 fit 收敛',JSON.stringify(fit));
 await page.click('#resetView');

 // U7 响应式：画布在上、参数在下、顶栏两行
 const m=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},deviceScaleFactor:2});
 const p2=await m.newPage();
 await p2.goto(URL);
 await p2.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
 await p2.setInputFiles('#file',DIR+'/test.jpg');
 await p2.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
 const lay=await p2.evaluate(()=>{const R=s=>{const r=document.querySelector(s).getBoundingClientRect();
     return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width)};};
   return {ca:R('.canvasarea'),sb:R('.sidebar'),vg:R('.viewgroup'),
     t:Math.round(document.querySelector('.topbar').getBoundingClientRect().height),
     hit:Math.round(document.querySelector('.handle.se').getBoundingClientRect().width)};});
 (lay.sb.x===0&&lay.ca.x>=lay.sb.w-1&&lay.ca.y===lay.sb.y&&lay.vg.y>=lay.sb.y&&lay.t===64)
   ?ok('U7 响应式：参数栏恒在左、画布在右且同行（不再移到下方）',JSON.stringify(lay))
   :bad('U7 响应式',JSON.stringify(lay));
 await p2.screenshot({path:DIR+'/screenshot_ui_mobile.png',fullPage:true});
 await m.close();

 // U8 零外链 / 零报错
 (net.length===0&&errs.length===0)?ok('U8 零外部请求 / 零控制台错误',`net=${net.length} errs=${errs.length}`)
   :bad('U8 外链/报错',JSON.stringify({net,errs}));

 const pass=results.filter(x=>x.p).length;
 console.log('\n==== UI 重构专项 : '+pass+'/'+results.length+' PASS ====');
 fs.writeFileSync(DIR+'/ui_specific.json',JSON.stringify(results,null,2));
 await browser.close();
 if(pass!==results.length) process.exitCode=1;
})().catch(e=>{console.error('FATAL',e);process.exit(2);});
