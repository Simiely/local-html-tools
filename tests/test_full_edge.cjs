const ROOT=require('path').resolve(__dirname,'..');
/* 专项：边框任意位置可拉（透明全覆盖）/ 无额外 UI / 四角仍归角手柄 / 框体仍可移动 */
const {chromium}=require('playwright');
const fs=require('fs');
const DIR=ROOT+'/tests/fixtures';
const URL='file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html';
const R=[];const ok=(n,d)=>{R.push({n,p:1,d});console.log('PASS  '+n+(d?'  | '+d:''));};
const bad=(n,d)=>{R.push({n,p:0,d});console.log('FAIL  '+n+'  | '+d);};
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:(process.env.CHROMIUM_PATH&&require('fs').existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(require('fs').existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined),args:['--no-sandbox']});
 const c=await b.newContext({viewport:{width:1600,height:900}});
 const p=await c.newPage(); const errs=[];
 p.on('pageerror',e=>errs.push(e.message));
 await p.goto(URL);
 await p.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
 await p.setInputFiles('#file',DIR+'/test.jpg');
 await p.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
 await p.click('#resetView');   // 100% 显示，显示 px == 源 px，便于精确断言

 const axis=()=>p.evaluate(()=>({x:Number(document.querySelector('#inX').value),
   y:Number(document.querySelector('#inY').value),
   w:Number(document.querySelector('#inW').value),
   h:Number(document.querySelector('#inH').value)}));
 const boxBB=()=>p.locator('#box').boundingBox();
 const drag=async(x1,y1,x2,y2)=>{
   await p.mouse.move(x1,y1);await p.mouse.down();
   await p.mouse.move(x2,y2,{steps:8});await p.mouse.up();
   await p.waitForTimeout(60);
 };

 // E1 四条边带铺满整边、完全透明无边框
 const E=await p.evaluate(()=>{
   const box=document.querySelector('#box'), br=box.getBoundingClientRect();
   const g=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect(),cs=getComputedStyle(e);
     return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),
       bg:cs.backgroundColor,border:cs.borderTopWidth,opacity:cs.opacity,z:cs.zIndex};};
   return {box:{w:Math.round(br.width),h:Math.round(br.height)},
     n:g('.handle.edge.n'),s:g('.handle.edge.s'),w:g('.handle.edge.w'),e:g('.handle.edge.e'),
     cornerZ:getComputedStyle(document.querySelector('.handle.nw')).zIndex,
     cornerHit:document.querySelector('.handle.nw').getBoundingClientRect().width};
 });
 const transparent=v=>v==='rgba(0, 0, 0, 0)'||v==='transparent';
 const full=(Math.abs(E.n.w-E.box.w)<=3&&Math.abs(E.s.w-E.box.w)<=3
   &&Math.abs(E.w.h-E.box.h)<=3&&Math.abs(E.e.h-E.box.h)<=3)
   &&[E.n,E.s,E.w,E.e].every(x=>transparent(x.bg)&&x.border==='0px'&&x.opacity==='1');
 full?ok('E1 四条透明边带铺满整条边框、无任何视觉显示',
   `box=${E.box.w}×${E.box.h} | n/s 宽=${E.n.w}/${E.s.w} w/e 高=${E.w.h}/${E.e.h} | bg=${E.n.bg} border=${E.n.border}`)
   :bad('E1 全覆盖/无 UI',JSON.stringify(E));
 (Number(E.cornerZ)>Number(E.n.z))
   ?ok('E2 四角手柄层级高于边带，角点不被抢',`角 z=${E.cornerZ} > 边带 z=${E.n.z}`)
   :bad('E2 层级',JSON.stringify(E));

 // E3 边框近角位置（原 20%~80% 覆盖之外）也能单轴缩放
 const probes=[['n 边 x=8%','n',.08,0,-50],['n 边 x=92%','n',.92,0,-50],
               ['e 边 y=8%','e',0,.08,-50,true],['e 边 y=92%','e',0,.92,-50,true]];
 for(const [name,side,fx,fy,delta,vertical] of probes){
   const bb=await boxBB();
   const a0=await axis();
   const x=side==='n'?bb.x+bb.width*fx:(side==='e'?bb.x+bb.width-1:bb.x+1);
   const y=side==='n'?bb.y+1:bb.y+bb.height*fy;
   const hit=await p.evaluate(([px,py])=>{
     const e=document.elementFromPoint(px,py);return e?(e.className||e.id):'null';
   },[x,y]);
   if(vertical) await drag(x,y,x+delta,y);
   else await drag(x,y,x,y+delta);
   const a1=await axis();
   const changed=(name[0]==='n')?(Math.abs(a1.h-a0.h)>20&&a1.w===a0.w):(Math.abs(a1.w-a0.w)>20&&a1.h===a0.h);
   changed?ok('E3 '+name+' 可拉且只改对应轴',
     `${name[0]==='n'?'H':'W'} ${name[0]==='n'?a0.h+'→'+a1.h:a0.w+'→'+a1.w}，另一轴不变 | hit=${hit}`)
     :bad('E3 '+name,JSON.stringify({a0,a1,hit}));
 }

 // E4 整条边逐点命中：n 边 5%/25%/50%/75%/95% 均为边带或角手柄，无一处落回 move
 const bb=await boxBB();
 const hits=await p.evaluate(({x,y,w})=>[.05,.25,.5,.75,.95].map(f=>{
   const e=document.elementFromPoint(x+w*f,y+1);return e?(e.className||e.id):'null';
 }),{x:bb.x,y:bb.y,w:bb.width});
 const badHit=hits.filter(t=>!String(t).includes('handle'));
 badHit.length===0?ok('E4 整条边 5 个采样点全部命中边带/角手柄',
   hits.join(' | ')):bad('E4 全边命中',hits.join(' | '));

 // E5 四角仍归角手柄（w 与 h 同时变，非单轴）
 await p.selectOption('#ratio','0');
 let a0=await axis();
 let cb=await p.locator('.handle.se').boundingBox();
 await drag(cb.x+cb.width/2,cb.y+cb.height/2,cb.x+cb.width/2-60,cb.y+cb.height/2-40);
 let a1=await axis();
 (a1.w<a0.w-20&&a1.h<a0.h-20)
  ?ok('E5 角手柄仍双向缩放（未被透明边带吞掉）',`W ${a0.w}→${a1.w}, H ${a0.h}→${a1.h}`)
  :bad('E5 角手柄',JSON.stringify({a0,a1}));

 // E6 框体中央仍可移动（边带未吞掉内部）
 a0=await axis();const ib=await boxBB();
 await drag(ib.x+ib.width/2,ib.y+ib.height/2,ib.x+ib.width/2+40,ib.y+ib.height/2+30);
 a1=await axis();
 (a1.x>a0.x+20&&a1.w===a0.w&&a1.h===a0.h)
  ?ok('E6 框体中央仍可拖动，边带只占边框区域',`x ${a0.x}→${a1.x}, 尺寸不变`)
  :bad('E6 框体移动',JSON.stringify({a0,a1}));

 // E7 锁比例下边框任意段仍等比（复用既有归约）
 await p.selectOption('#ratio','1');
 a0=await axis();const nb=await boxBB();
 await drag(nb.x+nb.width*.3,nb.y+1,nb.x+nb.width*.3,nb.y+1-50);
 a1=await axis();
 (Math.abs(a1.w-a1.h)<=1&&a1.w!==a0.w)
  ?ok('E7 锁比例时边框任意段等比缩放',`${a0.w}×${a0.h} → ${a1.w}×${a1.h}`)
  :bad('E7 锁比例',JSON.stringify({a0,a1}));
 await p.selectOption('#ratio','0');
 await p.screenshot({path:DIR+'/screenshot_full_edge.png',fullPage:true});

 // E8 触屏在边框近角段生效（44px 命中区）
 const m=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},deviceScaleFactor:2});
 const q=await m.newPage();await q.goto(URL);
 await q.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
 await q.setInputFiles('#file',DIR+'/test.jpg');
 await q.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
 await q.selectOption('#dispZoom','1');
 const w0=Number(await q.locator('#inW').inputValue());
 await q.locator('.handle.e').scrollIntoViewIfNeeded();
 const eb=await q.locator('.handle.e').boundingBox();
 const cdp=await m.newCDPSession(q);
 const tx=eb.x+eb.width/2, ty=eb.y+eb.height*.12;   // e 边靠上 12%，原覆盖外
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tx,y:ty,id:1}]});
 for(let i=1;i<=5;i++) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:tx-i*8,y:ty,id:1}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await q.waitForTimeout(120);
 const w1=Number(await q.locator('#inW').inputValue());
 (w1<w0)?ok('E8 触屏在边框近角段仍可拉（44px 命中区）',`W ${w0}→${w1} @ e 边 y=12%`)
   :bad('E8 触屏',`W ${w0}→${w1}`);
 await m.close();

 (errs.length===0)?ok('E9 零控制台错误','errs=0'):bad('E9 报错',JSON.stringify(errs));
 const pass=R.filter(x=>x.p).length;
 console.log('\n==== 全边框覆盖专项 : '+pass+'/'+R.length+' PASS ====');
 fs.writeFileSync(DIR+'/full_edge.json',JSON.stringify(R,null,2));
 await b.close();
 if(pass!==R.length) process.exitCode=1;
})().catch(e=>{console.error('FATAL',e);process.exit(2);});
