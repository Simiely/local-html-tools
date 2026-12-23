const ROOT=require('path').resolve(__dirname,'..');
/* 满分版验收矩阵：v1 的 10 项 + 定向/收敛/账本 5 项，共 15 项。
   定向注入按 canvas 来源拦截，不依赖调用序号；用于变异杀伤率验证。 */
const { chromium } = require('playwright');
const fs=require('fs');
const DIR=ROOT+'/tests/fixtures';
const TARGET=process.argv[2]||'file://'+ROOT+'/tests/baselines/图片裁剪工具_满分版.html';
const TAG=process.argv[3]||'满分版';
const OUT=process.argv[4]||'full';

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:(process.env.CHROMIUM_PATH&&require('fs').existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(require('fs').existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined),args:['--no-sandbox']});
  const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:1600,height:1200}});
  const page=await ctx.newPage();
  const errs=[];
  page.on('pageerror',e=>errs.push('pageerror: '+e.message));
  page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text());});
  await page.addInitScript(()=>{
    const F=window.__fi={decodeDelays:{},toblobDelays:{},srcDelays:{},decodeSeq:0,toblobSeq:0,
      logs:[],unhandled:[],url:{c:0,r:0,live:new Set()},domWrites:0,textWrites:0,layoutReads:0,exportDelay:0};
    const oCib=window.createImageBitmap?window.createImageBitmap.bind(window):null;
    if(oCib) window.createImageBitmap=function(...a){
      const n=++F.decodeSeq;
      return oCib(...a).then(bmp=>new Promise(res=>{
        const d=F.decodeDelays[n]||0;
        if(d) setTimeout(()=>res(bmp),d); else res(bmp);
      }));
    };
    const oTb=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(cb,type,q){
      const n=++F.toblobSeq, cw=this.width, ch=this.height;
      return oTb.call(this,b=>{
        // srcDelays 按「源画布尺寸」定向：预览用源画布，buildOutput 用选区尺寸
        let d=F.toblobDelays[n]||0;
        if(F.exportDelay && cw>1){ d=F.exportDelay; F.exportDelay=0; }
        for(const k in F.srcDelays) if(cw===Number(k.split('x')[0])&&ch===Number(k.split('x')[1])) d=F.srcDelays[k];
        F.logs.push(['toblob',n,d,cw+'x'+ch,type||'png']);
        if(d) setTimeout(()=>cb&&cb(b),d); else cb&&cb(b);
      },type,q);
    };
    const co=URL.createObjectURL.bind(URL),ro=URL.revokeObjectURL.bind(URL);
    URL.createObjectURL=function(o){F.url.c++;const u=co(o);F.url.live.add(u);return u;};
    URL.revokeObjectURL=function(u){F.url.r++;F.url.live.delete(u);return ro(u);};
    const gb=Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect=function(){F.layoutReads++;return gb.call(this);};
    const te=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');
    Object.defineProperty(Node.prototype,'textContent',{configurable:true,enumerable:te.enumerable,
      get:te.get,set(v){F.domWrites++;F.textWrites++;te.set.call(this,v);}});
    const ih=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
    Object.defineProperty(Element.prototype,'innerHTML',{configurable:true,enumerable:ih.enumerable,
      get:ih.get,set(v){F.domWrites++;F.textWrites++;ih.set.call(this,v);}});
    const iv=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
    Object.defineProperty(HTMLInputElement.prototype,'value',{configurable:true,enumerable:iv.enumerable,
      get:iv.get,set(v){F.domWrites++;iv.set.call(this,v);}});
    window.addEventListener('unhandledrejection',e=>F.unhandled.push(String(e.reason)));
  });
  const setDelays=async(dd,td,sd)=>page.evaluate(([d,t,s])=>{
    window.__fi.decodeDelays=d;window.__fi.toblobDelays=t;window.__fi.srcDelays=s||{};},[dd,td,sd]);
  const reset=async()=>page.evaluate(()=>{
    const F=window.__fi;F.decodeSeq=F.toblobSeq=0;F.decodeDelays={};F.toblobDelays={};F.srcDelays={};
    F.logs.length=0;F.unhandled.length=0;F.domWrites=0;F.textWrites=0;F.layoutReads=0;});
  const read=async()=>page.locator('#readout').innerText();
  const dims=async()=>(await read()).match(/原图 (\d+×\d+)/)?.[1]||'?';
  const results=[];
  const check=(name,pass,detail)=>{results.push({name,pass,detail});console.log((pass?'PASS  ':'FAIL  ')+name+'  | '+detail);};

  await page.goto(TARGET);
  await page.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2,{timeout:10000});

  /* ---- v1 原有 10 项 ---- */
  await reset(); await setDelays({'1':900,'2':0},{},{});
  await page.setInputFiles('#file',DIR+'/big.jpg');
  await page.setInputFiles('#file',DIR+'/alpha.png');
  await page.waitForTimeout(1600);
  const d1=await dims(); check('F1 旧解码后返回不得覆盖新图',d1==='600×400','最终 '+d1);

  await reset(); await setDelays({'1':0,'2':900},{},{});
  await page.setInputFiles('#file',DIR+'/alpha.png');
  await page.setInputFiles('#file',DIR+'/big.jpg');
  await page.waitForTimeout(1600);
  check('F2 反向乱序新图后返回仍应胜出',(await dims())==='4096×2731','最终 '+await dims());

  await reset(); await setDelays({}, {}, {'4096x2731':1200});
  await page.setInputFiles('#file',DIR+'/big.jpg');
  await page.setInputFiles('#file',DIR+'/alpha.png');
  await page.waitForTimeout(1800);
  const v3=await page.evaluate(()=>({w:document.querySelector('#view').naturalWidth,h:document.querySelector('#view').naturalHeight}));
  check('F3 过期预览回调不得覆盖新图预览',v3.w===600&&v3.h===400,'view 实际 '+v3.w+'×'+v3.h);

  await reset(); await setDelays({},{},{});
  await page.setInputFiles('#file',DIR+'/test.jpg');
  await page.waitForFunction(()=>document.querySelector('#estimate').textContent.includes('预估导出 ≈'),{timeout:15000});
  await page.click('#export');
  await page.setInputFiles('#file',DIR+'/alpha.png');
  await page.waitForTimeout(1400);
  const meta4=await page.locator('#resultMeta').innerText();
  check('F4 换图后旧导出不得显示为新图结果', !(await page.locator('#result').isVisible()) || meta4==='' || meta4.includes('432×288'),
    'result 可见='+await page.locator('#result').isVisible()+' meta='+meta4.replace(/\n/g,' / ').slice(0,90));

  await reset();
  await page.setInputFiles('#file',DIR+'/test.jpg');
  await page.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
  const bb=await page.locator('#box').boundingBox();
  const cx=bb.x+bb.width/2, cy=bb.y+bb.height/2;
  await page.mouse.move(cx,cy); await page.mouse.down();
  await page.mouse.move(cx+20,cy+10);
  await page.evaluate(()=>document.querySelector('#stage').dispatchEvent(new PointerEvent('lostpointercapture',{bubbles:true,pointerId:1})));
  await page.waitForTimeout(80);
  check('F5 lostpointercapture 必须结束交互',!(await page.locator('#loupe').isVisible()),'放大镜='+await page.locator('#loupe').isVisible());
  await page.mouse.up();

  await page.mouse.move(cx,cy); await page.mouse.down(); await page.mouse.move(cx+20,cy+10);
  await page.evaluate(()=>document.dispatchEvent(new PointerEvent('lostpointercapture',{bubbles:false,pointerId:1})));
  await page.waitForTimeout(80);
  check('F6 document 级捕获丢失必须结束交互',!(await page.locator('#loupe').isVisible()),'放大镜='+await page.locator('#loupe').isVisible());
  await page.mouse.up();

  await page.mouse.move(cx,cy); await page.mouse.down();
  await page.evaluate(()=>{const s=document.querySelector('#stage');
    s.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:1}));
    s.dispatchEvent(new PointerEvent('lostpointercapture',{bubbles:true,pointerId:1}));
    s.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));});
  await page.mouse.up(); await page.waitForTimeout(80);
  check('F7 重复/逆序终态后交互态干净',!(await page.locator('#loupe').isVisible()),'放大镜='+await page.locator('#loupe').isVisible());

  await reset();
  const p2=await ctx.newPage();
  await p2.addInitScript(()=>{const o=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(cb,t,q){return o.call(this,b=>setTimeout(()=>cb&&cb(b),1200),t,q);};});
  await p2.goto(TARGET);
  await p2.setInputFiles('#file',DIR+'/test.jpg');
  await p2.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
  await p2.waitForTimeout(1500);
  const [dl8]=await Promise.all([p2.waitForEvent('download'),p2.click('#export')]);
  const ext8=dl8.suggestedFilename().split('.').pop();
  await dl8.saveAs(DIR+'/fi_init2.'+ext8);
  check('F8 探测未就绪时载入不得误回落',ext8==='jpg','实际导出 .'+ext8);
  await p2.close();

  await page.mouse.move(cx,cy); await page.mouse.down(); await page.mouse.move(cx+20,cy+10);
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
    document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForTimeout(80);
  check('F9 visibilitychange 后交互态收敛',!(await page.locator('#loupe').isVisible()),'放大镜='+await page.locator('#loupe').isVisible());
  await page.mouse.up();

  /* ---- v2 新增 5 项：定向 / 收敛 / 账本 ---- */
  /* T1 直接按来源定向延迟旧大图预览：杀 commit 门禁与预览世代校验 */
  await reset(); await setDelays({}, {}, {'4096x2731':900});
  await page.setInputFiles('#file',DIR+'/big.jpg');
  await page.setInputFiles('#file',DIR+'/alpha.png');
  await page.waitForTimeout(1600);
  const t1=await page.evaluate(()=>({dims:document.querySelector('#readout').textContent,
    vw:document.querySelector('#view').naturalWidth}));
  check('T1 定向：旧大图预览迟到不得改写当前图与预览',
    t1.dims.includes('原图 600×400')&&t1.vw===600,JSON.stringify(t1));

  /* T2 末帧冲刷：同帧 pointerdown + move + up，不等待 rAF */
  await reset();
  await page.setInputFiles('#file',DIR+'/test.jpg');
  await page.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
  const b2=await page.locator('#box').boundingBox();
  const bx=b2.x+b2.width/2, by=b2.y+b2.height/2;
  const x0=await page.evaluate(()=>Number(document.querySelector('#inX').value));
  await page.evaluate(([x,y])=>{
    const s=document.querySelector('#stage');
    const ev=(t,dx,dy,b)=>new PointerEvent(t,{bubbles:true,pointerId:1,pointerType:'mouse',
      clientX:x+dx,clientY:y+dy,isPrimary:true,button:0,buttons:b});
    s.dispatchEvent(ev('pointerdown',0,0,1));
    for(let i=1;i<=12;i++) s.dispatchEvent(ev('pointermove',i*5,i*3,1));
    s.dispatchEvent(ev('pointerup',60,36,0));
  },[bx,by]);
  await page.waitForTimeout(60);
  const x1=await page.evaluate(()=>Number(document.querySelector('#inX').value));
  check('T2 末帧冲刷：同帧松手后几何等于最后坐标',x1>x0+30,'inX '+x0+'→'+x1+'（期望接近 +60 源px）');

  /* T3 合帧：同帧 1000 次 move 的 DOM 写与 layout 读预算 */
  await reset();
  await page.evaluate(([x,y])=>{
    const s=document.querySelector('#stage');
    const ev=(t,dx,dy,b)=>new PointerEvent(t,{bubbles:true,pointerId:1,pointerType:'mouse',
      clientX:x+dx,clientY:y+dy,isPrimary:true,button:0,buttons:b});
    s.dispatchEvent(ev('pointerdown',0,0,1));
    for(let i=1;i<=1000;i++) s.dispatchEvent(ev('pointermove',i,i/2,1));
  },[bx,by]);
  await page.waitForTimeout(120);
  const C3=await page.evaluate(()=>({w:window.__fi.domWrites,l:window.__fi.layoutReads}));
  await page.evaluate(([x,y])=>document.querySelector('#stage').dispatchEvent(
    new PointerEvent('pointerup',{bubbles:true,pointerId:1,pointerType:'mouse',clientX:x+1000,clientY:y+500,isPrimary:true,button:0,buttons:0})),[bx,by]);
  check('T3 1000 次同帧 move 的 DOM 写 ≤20 且 layout 读 ≤20',C3.w<=20&&C3.l<=20,
    'DOM 写='+C3.w+' layout 读='+C3.l+'（原型基线 6000 / 1002）');

  /* T4 预估文本去重：参数高频变化不应产生高频文本写 */
  await reset();
  await page.evaluate(()=>{
    const c=document.querySelector('#compress');
    for(let i=0;i<60;i++){ c.value=(i%10)*10; c.dispatchEvent(new Event('input',{bubbles:true})); }
  });
  await page.waitForTimeout(80);
  const C4=await page.evaluate(()=>({t:window.__fi.textWrites,w:window.__fi.domWrites}));
  check('T4 60 次参数变化的文本 DOM 写 ≤10（预估提示去重）',C4.t<=10,
    'textContent 写='+C4.t+' | 总 DOM 写='+C4.w+'（其中 60 次为测试自身设置 slider.value）');

  /* T7 定向：导出编码迟到到换图之后，旧导出不得写当前会话 */
  await reset();
  await page.setInputFiles('#file',DIR+'/test.jpg');
  await page.waitForFunction(()=>document.querySelector('#estimate').textContent.includes('预估导出 ≈'),{timeout:15000});
  await page.evaluate(()=>{window.__fi.exportDelay=900;});
  await page.click('#export');
  await page.setInputFiles('#file',DIR+'/alpha.png');
  await page.waitForTimeout(1600);
  const c7=await page.evaluate(()=>({vis:!document.querySelector('#result').hidden,
    meta:document.querySelector('#resultMeta').textContent,readout:document.querySelector('#readout').textContent}));
  check('T7 导出编码迟到：旧导出不得显示为新图结果',
    !c7.vis || c7.meta.includes('432×288'),JSON.stringify(c7).slice(0,200));

  /* T6 退化尺寸：W 或 H < MIN 时选区不得越出源图 */
  await reset();
  await page.setInputFiles('#file',DIR+'/tiny.png');
  await page.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 20×10'),{timeout:15000});
  const c6=await page.evaluate(()=>({w:Number(document.querySelector('#inW').value),
    h:Number(document.querySelector('#inH').value),x:Number(document.querySelector('#inX').value)}));
  check('T6 退化尺寸 20×10 选区不越界',c6.w<=20&&c6.h<=10&&c6.x>=0,JSON.stringify(c6));

  /* T5 teardown：pagehide 后对象 URL live 归零 */
  await reset();
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(80);
  const C5=await page.evaluate(()=>({live:window.__fi.url.live.size,c:window.__fi.url.c,r:window.__fi.url.r}));
  check('T5 pagehide teardown 后对象 URL live=0',C5.live===0,JSON.stringify(C5));

  const unhandled=await page.evaluate(()=>window.__fi.unhandled);
  check('F10 全程无未处理拒绝 / 控制台错误',unhandled.length===0&&errs.length===0,
    'unhandled='+JSON.stringify(unhandled)+' errs='+JSON.stringify(errs.slice(0,3)));

  const pass=results.filter(r=>r.pass).length;
  console.log('\n==== '+TAG+' : '+pass+'/'+results.length+' PASS ====');
  fs.writeFileSync(DIR+'/fault_'+OUT+'.json',JSON.stringify({tag:TAG,target:TARGET,results,errs},null,2));
  await browser.close();
})().catch(e=>{console.error('FATAL',e);process.exit(2);});
