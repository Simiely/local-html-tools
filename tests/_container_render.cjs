const ROOT=require('path').resolve(__dirname,'..');
/* 高效性满分门槛的实测锚点：DOM 写 / layout 读 / 帧提交次数对照 */
const {chromium}=require('playwright');
const DIR=ROOT+'/tests/fixtures';
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:(process.env.CHROMIUM_PATH&&require('fs').existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(require('fs').existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined),args:['--no-sandbox']});
 for(const [tag,url] of [['单容器前','file://'+ROOT+'/tests/baselines/图片裁剪工具_满分版.html'],
                        ['单容器版','file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html']]){
  const c=await b.newContext({viewport:{width:1600,height:1200}});
  const p=await c.newPage();
  await p.addInitScript(()=>{
    const C=window.__C={style:0,input:0,text:0,rect:0,raf:0,draw140:0,frames:[]};
    const d=CSSStyleDeclaration.prototype;
    for(const prop of ['left','top','width','height']){
      const desc=Object.getOwnPropertyDescriptor(d,prop);
      if(desc&&desc.set) Object.defineProperty(d,prop,{configurable:true,enumerable:desc.enumerable,
        get:desc.get,set(v){C.style++;desc.set.call(this,v);}});
    }
    const iv=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
    Object.defineProperty(HTMLInputElement.prototype,'value',{configurable:true,enumerable:iv.enumerable,
      get:iv.get,set(v){C.input++;iv.set.call(this,v);}});
    const tc=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');
    Object.defineProperty(Node.prototype,'textContent',{configurable:true,enumerable:tc.enumerable,
      get:tc.get,set(v){C.text++;tc.set.call(this,v);}});
    const gb=Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect=function(){C.rect++;return gb.call(this);};
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=function(cb){C.raf++;return raf(cb);};
    const di=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(...a){
      if(this.canvas.width===140&&this.canvas.height===140)C.draw140++;
      return di.apply(this,a);};
  });
  await p.goto(url);
  await p.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
  await p.setInputFiles('#file',DIR+'/test.jpg');
  await p.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
  await p.evaluate(()=>{const C=window.__C;C.style=C.input=C.text=C.rect=C.raf=C.draw140=0;});
  const bx=await p.locator('#box').boundingBox();
  const cx=bx.x+bx.width/2, cy=bx.y+bx.height/2;
  // 同一 task 内密集派发 1000 次 pointermove（模拟高频指针 / Chromium 合帧前的输入队列）
  await p.evaluate(([x,y])=>{
    const s=document.querySelector('#stage');
    const ev=(t,dx,dy)=>new PointerEvent(t,{bubbles:true,pointerId:1,pointerType:'mouse',
      clientX:x+dx,clientY:y+dy,isPrimary:true,button:0,buttons:t==='pointerup'?0:1});
    s.dispatchEvent(ev('pointerdown',0,0));
    for(let i=1;i<=1000;i++) s.dispatchEvent(ev('pointermove',i,i/2));
  },[cx,cy]);
  await p.waitForTimeout(200);
  await p.evaluate(([x,y])=>{
    const s=document.querySelector('#stage');
    s.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,pointerType:'mouse',clientX:x+1000,clientY:y+500,isPrimary:true,button:0,buttons:0}));
  },[cx,cy]);
  await p.waitForTimeout(100);
  const C=await p.evaluate(()=>({...window.__C,frames:undefined}));
  console.log(tag+': 同一 task 内 1000 次 pointermove →',JSON.stringify(C));
  console.log('  → 每次事件平均 DOM 写 '+((C.style+C.input+C.text)/1000).toFixed(3)+
    ' 次 | layout 读 '+C.rect+' 次 | rAF 提交 '+C.raf+' 帧 | 放大镜绘制 '+C.draw140+' 次');
  await c.close();
 }
 await b.close();
})();
