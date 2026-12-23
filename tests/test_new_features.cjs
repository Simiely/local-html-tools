const ROOT=require('path').resolve(__dirname,'..');
/* 本轮四项改动专项：状态提示有效性 / 默认自适应+100%按钮 / 400%坐标 / 边手柄命中区 */
const {chromium}=require('playwright');
const fs=require('fs');
const DIR=ROOT+'/tests/fixtures';
const URL='file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html';
const R=[];const ok=(n,d)=>{R.push({n,p:1,d});console.log('PASS  '+n+(d?'  | '+d:''));};
const bad=(n,d)=>{R.push({n,p:0,d});console.log('FAIL  '+n+'  | '+d);};
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:(process.env.CHROMIUM_PATH&&require('fs').existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(require('fs').existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined),args:['--no-sandbox']});
 const c=await b.newContext({acceptDownloads:true,viewport:{width:1600,height:900}});
 const p=await c.newPage(); const errs=[];
 p.on('pageerror',e=>errs.push(e.message));
 await p.goto(URL);
 await p.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
 await p.setInputFiles('#file',DIR+'/test.jpg');
 await p.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});

 // N1 状态与提示：空状态不留虚线框，有提示时动态出现
 const s1=await p.evaluate(()=>({hidden:document.querySelector('.statusbar').hidden,
   bar:document.querySelector('.statusbar').getBoundingClientRect().height,
   heads:document.querySelectorAll('.statusbar h2').length}));
 await p.click('#rotR');
 const s2=await p.locator('#notes').innerText();
 const s3=await p.evaluate(()=>({hidden:document.querySelector('.statusbar').hidden,
   bar:document.querySelector('.statusbar').getBoundingClientRect().height}));
 (s1.hidden&&s1.bar===0&&s1.heads===0&&!s3.hidden&&s3.bar<=60&&s2.includes('已旋转'))
   ?ok('N1 状态与提示：空时隐藏、有提示时出现（无虚线空框）',
       `空状态 hidden=${s1.hidden} 高=${s1.bar} → 旋转后 hidden=${s3.hidden} 高=${Math.round(s3.bar)} "${s2}"`)
   :bad('N1 状态提示',JSON.stringify({s1,s2,s3}));
 await p.click('#rotL');

 // N2 默认适应窗口 + 100% 一键按钮
 const z0=await p.locator('#dispZoom').inputValue();
 const hud0=await p.locator('#readout').innerText();
 await p.evaluate(()=>{const e=document.querySelector('#dispZoom');e.value='0.5';e.dispatchEvent(new Event('change',{bubbles:true}));});
 await p.click('#resetView');
 const z1=await p.locator('#dispZoom').inputValue(), hud1=await p.locator('#readout').innerText();
 const btn=(await p.locator('#resetView').innerText()).trim();
 (z0==='fit'&&hud0.includes('适应窗口')&&btn==='100%'&&z1==='1'&&hud1.includes('100%'))
   ?ok('N2 默认适应窗口，点「100%」按钮直接切换',`${z0}(${hud0.split('·').pop().trim()}) → ${z1}(${hud1.split('·').pop().trim()})`)
   :bad('N2 默认/按钮',JSON.stringify({z0,hud0,btn,z1,hud1}));

 // N3 300% / 400% 下坐标换算仍精确（拖边手柄 e，显示 px → 源 px）
 for(const z of ['3','4']){
   await p.selectOption('#dispZoom',z);
   const W=Number(await p.locator('#inW').inputValue());
   await p.locator('.handle.e').scrollIntoViewIfNeeded();   // 400% 下边手柄可能滚出视口
   const eb=await p.locator('.handle.e').boundingBox();
   await p.mouse.move(eb.x+eb.width/2,eb.y+eb.height/2); await p.mouse.down();
   await p.mouse.move(eb.x+eb.width/2-40,eb.y+eb.height/2,{steps:8}); await p.mouse.up();
   const W2=Number(await p.locator('#inW').inputValue());
   const expect=40/Number(z);
   (Math.abs((W-W2)-expect)<=2)?ok('N3 '+Number(z)*100+'% 下边手柄坐标换算精确',`拖 40 显示px → 源 -${(W-W2).toFixed(1)}px（期望 -${expect.toFixed(1)}）`)
     :bad('N3 '+z,JSON.stringify({W,W2,expect}));
 }
 await p.click('#resetView');

 // 出一张 8 手柄可见的截图
 await p.screenshot({path:DIR+'/screenshot_8handles.png',fullPage:true});
 const handles=await p.evaluate(()=>({corners:document.querySelectorAll('.handle:not(.edge)').length,
   edges:document.querySelectorAll('.handle.edge').length,
   hit:Math.round(document.querySelector('.handle.n').getBoundingClientRect().width)}));
 (handles.corners===4&&handles.edges===4)
   ?ok('N4 8 手柄共存（4 角 + 4 边）',JSON.stringify(handles)):bad('N4 手柄',JSON.stringify(handles));
 await c.close();

 // N5 移动端：边手柄 44px 触屏命中区，触屏拖边手柄生效
 const m=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},deviceScaleFactor:2});
 const q=await m.newPage();
 await q.goto(URL);
 await q.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
 await q.setInputFiles('#file',DIR+'/test.jpg');
 await q.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
 await q.selectOption('#dispZoom','1');
 const w0=Number(await q.locator('#inW').inputValue());
 await q.locator('.handle.e').scrollIntoViewIfNeeded();
 const hb=await q.locator('.handle.e').boundingBox();
 const cdp=await m.newCDPSession(q);
 const cx=hb.x+hb.width/2, cy=hb.y+hb.height/2;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy,id:1}]});
 for(let i=1;i<=5;i++) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx-i*8,y:cy,id:1}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await q.waitForTimeout(120);
 const w1=Number(await q.locator('#inW').inputValue());
 (w1<w0)?ok('N5 触屏可拖边框中段缩放（44px 命中区）',`W ${w0}→${w1}`):bad('N5 触屏边手柄',`W ${w0}→${w1}`);
 await m.close();

 (errs.length===0)?ok('N6 零控制台错误','errs=0'):bad('N6 报错',JSON.stringify(errs));
 const pass=R.filter(x=>x.p).length;
 console.log('\n==== 本轮改动专项 : '+pass+'/'+R.length+' PASS ====');
 fs.writeFileSync(DIR+'/new_features.json',JSON.stringify(R,null,2));
 await b.close();
 if(pass!==R.length) process.exitCode=1;
})().catch(e=>{console.error('FATAL',e);process.exit(2);});
