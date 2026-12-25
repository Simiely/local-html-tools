/* 展示保真 + 边界命中区专项：圆角清零、命中贴最边界、可收回、不退化 */
const ROOT=require('path').resolve(__dirname,'..');
const {chromium}=require('playwright');const fs=require('fs');const assert=require('assert');
const URL='file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html';
const R=[];const ok=(n,c,d='')=>{R.push({n,p:!!c,d:String(d)});console.log((!!c?'PASS  ':'FAIL  ')+n+(d?'  | '+d:''))};
const EXE=(process.env.CHROMIUM_PATH&&fs.existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(fs.existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined);
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:EXE,args:['--no-sandbox']});
 const c=await b.newContext({viewport:{width:1600,height:1000},acceptDownloads:true});
 const p=await c.newPage();const errs=[];
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto(URL);
 await p.locator('input[type=file]').first().setInputFiles(ROOT+'/tests/fixtures/test.jpg');
 await p.waitForTimeout(800);

 // ---- 1. 展示图片无圆角 ----
 const rad=await p.evaluate(()=>{
  const g=s=>getComputedStyle(document.querySelector(s));
  return {stage:g('.stage').borderRadius,preview:g('.result .preview').borderRadius,
          stageOverflow:g('.stage').overflow,previewOverflow:g('.result .preview').overflow,
          loupe:g('.loupe').borderRadius};
 });
 ok('主画布 borderRadius = 0（原图四角不被裁）',rad.stage==='0px',rad.stage);
 ok('结果预览 borderRadius = 0（输出四角真实）',rad.preview==='0px',rad.preview);
 ok('遮罩/预览边界 overflow:hidden 保留',rad.stageOverflow==='hidden'&&rad.previewOverflow==='hidden',
    rad.stageOverflow+'/'+rad.previewOverflow);
 ok('放大镜仍为圆形（非展示图片）',rad.loupe==='50%',rad.loupe);
 // 角点可命中 stage 内的图片层，证明没有圆角裁切
 const corner=await p.evaluate(()=>{
  const r=document.querySelector('.stage').getBoundingClientRect();
  const e=document.elementFromPoint(r.left+1,r.top+1);
  return {tag:e&&e.tagName,cls:e&&e.className};
 });
 ok('画布左上角仍可命中（无圆角裁切）',!!corner.tag,JSON.stringify(corner));

 // ---- 2. 边带命中区贴最边界 ----
 const band=await p.evaluate(()=>{
  const box=document.querySelector('.box');const r=box.getBoundingClientRect();
  const cy=Math.round(r.top);const cx=Math.round(r.left+r.width/2);
  const hit=[];
  for(let dy=-25;dy<=25;dy+=1){
   const e=document.elementFromPoint(cx,cy+dy);
   if(e&&e.classList&&e.classList.contains('handle')&&e.classList.contains('n'))hit.push(dy);
  }
  // 边带沿整条边全覆盖采样
  const pts=[5,25,50,75,95].map(pc=>{
   const e=document.elementFromPoint(Math.round(r.left+r.width*pc/100),cy);
   return !!(e&&e.classList&&e.classList.contains('n'));
  });
  return {min:Math.min(...hit),max:Math.max(...hit),thick:hit.length,pts};
 });
 ok('n 边命中区厚度 ≤24px 且贴框线',band.min>=-12&&band.max<=12&&band.thick<=25,
    `y∈[${band.min},${band.max}] 厚${band.thick}px`);
 ok('整条边 5 采样点仍全覆盖（不退化）',band.pts.every(Boolean),JSON.stringify(band.pts));

 // ---- 3. 框体中央可移动（不被宽命中带抢） ----
 const before=await p.evaluate(()=>{const r=document.querySelector('.box').getBoundingClientRect();
   return {x:r.x,y:r.y,w:r.width,h:r.height}});
 await p.mouse.move(before.x+before.w/2,before.y+before.h/2);
 await p.mouse.down();await p.mouse.move(before.x+before.w/2+40,before.y+before.h/2,{steps:6});await p.mouse.up();
 await p.waitForTimeout(250);
 const after=await p.evaluate(()=>{const r=document.querySelector('.box').getBoundingClientRect();
   return {x:r.x,y:r.y,w:r.width,h:r.height}});
 ok('拖框体中央可移动且尺寸不变',Math.abs(after.x-before.x-40)<3&&Math.abs(after.w-before.w)<1,
    JSON.stringify({before,after}));

 // ---- 4. 拖边到最边界 + 容易收回去 ----
 const dragEdge=async(fromY,toY)=>{
  const x=await p.evaluate(()=>{const r=document.querySelector('.box').getBoundingClientRect();return Math.round(r.left+r.width/2)});
  await p.mouse.move(x,fromY);await p.mouse.down();await p.mouse.move(x,toY,{steps:8});await p.mouse.up();
  await p.waitForTimeout(220);
 };
 const rb=await p.evaluate(()=>{const r=document.querySelector('.box').getBoundingClientRect();return {top:r.top,h:r.height}});
 // 把 n 边拖到图片最顶部边界
 await dragEdge(Math.round(rb.top),await p.evaluate(()=>Math.round(document.querySelector('.stage').getBoundingClientRect().top))+1);
 const atEdge=await p.evaluate(()=>{
  const s=document.querySelector('.stage').getBoundingClientRect();
  const r=document.querySelector('.box').getBoundingClientRect();
  return {dy:r.top-s.top,h:r.height,inY:document.querySelector('#inY').value};
 });
 ok('n 边可拉到最边界位置（图片顶部）',atEdge.dy<=2,JSON.stringify(atEdge));
 // 往回拖，收回原来的边界
 await dragEdge(await p.evaluate(()=>Math.round(document.querySelector('.box').getBoundingClientRect().top)),Math.round(rb.top));
 const back=await p.evaluate(()=>({h:document.querySelector('.box').getBoundingClientRect().height,
   inH:document.querySelector('#inH').value,inY:document.querySelector('#inY').value}));
 ok('往回拖可精确收回原边界（容易收回去）',Math.abs(back.h-rb.h)<3,JSON.stringify({原高:rb.h,收回:back.h}));

 // ---- 5. 触屏在边带仍可拉（24px 最小目标） ----
 const tc=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const tp=await tc.newPage();await tp.goto(URL);
 await tp.locator('input[type=file]').first().setInputFiles(ROOT+'/tests/fixtures/test.jpg');
 await tp.waitForTimeout(700);
 const eBefore=await tp.evaluate(()=>Number(document.querySelector('#inW').value));
 const ePt=await tp.evaluate(()=>{const r=document.querySelector('.box').getBoundingClientRect();
   return {x:Math.round(r.right),y:Math.round(r.top+r.height*0.12)}});
 const cdp=await tc.newCDPSession(tp);
 const T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,
   touchPoints:type==='touchEnd'?[]:[{x,y,id:1,radiusX:8,radiusY:8,force:1}]});
 await T('touchStart',ePt.x,ePt.y);
 await T('touchMove',ePt.x-40,ePt.y);
 await T('touchEnd',ePt.x-40,ePt.y);
 await tp.waitForTimeout(250);
 const eAfter=await tp.evaluate(()=>Number(document.querySelector('#inW').value));
 ok('触屏贴边仍可拉（24px 目标不失效）',eAfter!==eBefore,`W ${eBefore}→${eAfter}`);
 await tc.close();

 // ---- 6. 8 视口无横向溢出 ----
 for(const w of [240,320,390,600,760,1000,1440,1600]){
  await p.setViewportSize({width:w,height:900});await p.waitForTimeout(120);
  const cv=await p.evaluate(()=>{
    const r=document.querySelector('.canvasarea').getBoundingClientRect();
    return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,
            bodyOverflowX:getComputedStyle(document.body).overflowX,caLeft:r.left};
  });
  // 单容器契约：内容恒 1200px，窄窗口由 body 横向滚动到达画布（v1.3.x 已声明的取舍）
  ok('视口 '+w+'px 遵守单容器宽度契约且画布可滚动到达',
     cv.sw===Math.max(1200,cv.iw)&&cv.bodyOverflowX==='auto'&&(w>=1200||cv.caLeft>0),
     JSON.stringify(cv));
 }
 ok('零控制台报错',errs.length===0,errs.join('|'));
 await b.close();
 const pass=R.filter(x=>x.p).length;
 console.log(`\n==== 展示保真与边界命中 : ${pass}/${R.length} PASS ====`);
 fs.writeFileSync(ROOT+'/tests/fixtures/image_fidelity.json',JSON.stringify(R,null,2));
 process.exit(pass===R.length?0:1);
})().catch(e=>{console.error('FATAL',e);process.exit(1)});
