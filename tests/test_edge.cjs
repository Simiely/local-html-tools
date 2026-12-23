const ROOT=require('path').resolve(__dirname,'..');
const { chromium } = require('playwright');
const fs=require('fs');
const DIR=ROOT+'/tests/fixtures';
const URL='file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html';
const out=[];
const ok=(n,d)=>{out.push({n,s:'PASS',d:d||''});console.log('PASS  '+n+(d?'  | '+d:''));};
const fail=(n,e)=>{out.push({n,s:'FAIL',d:String(e)});console.log('FAIL  '+n+'  | '+e);};
const assert=require('assert');

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:(process.env.CHROMIUM_PATH&&require('fs').existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(require('fs').existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined),args:['--no-sandbox']});

  /* ===== 场景 1：模拟 WebKit——toBlob 请求 WebP 静默回落 PNG ===== */
  {
    const ctx=await browser.newContext({acceptDownloads:true});
    const page=await ctx.newPage();
    await page.addInitScript(()=>{
      const orig=HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob=function(cb,type,q){
        if(type==='image/webp') return orig.call(this,cb,'image/png',q); // Safari 行为
        return orig.call(this,cb,type,q);
      };
    });
    const net=[]; page.on('request',r=>{ if(!/^(file|data|blob):/.test(r.url())) net.push(r.url()); });
    await page.goto(URL);
    await page.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
    const opts=await page.$$eval('#fmt option',e=>e.map(x=>x.value));
    assert(!opts.includes('image/webp'),'探测未生效,仍列出 WebP');
    ok('模拟 WebKit：探测后下拉不列不可编码格式',opts.join(','));
    await page.setInputFiles('#file',DIR+'/sample.webp');
    await page.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图'));
    await page.waitForFunction(()=>document.querySelector('#notes').textContent.includes('无法写出'),{timeout:5000}).catch(()=>{});
    const notes=await page.locator('#notes').innerText();
    assert(notes.includes('无法写出'),notes);
    assert(notes.includes('PNG'));
    ok('原格式不可写时的人话提示',notes.replace(/\n/g,' / '));
    let [dl]=await Promise.all([page.waitForEvent('download'),page.click('#export')]);
    let p=DIR+'/edge_01_keep.webp_fallback.'+dl.suggestedFilename().split('.').pop();
    await dl.saveAs(p);
    assert.equal(dl.suggestedFilename().split('.').pop(),'png');
    const meta=await page.locator('#resultMeta').innerText();
    assert(meta.includes('已回落为 PNG'));
    ok('保持原格式 → 回落 PNG 且按真实 blob.type 命名',dl.suggestedFilename()+' | '+meta.split('\n')[0]);

    // 强制选中一个探测不通过的格式，验证静默回落分支
    await page.evaluate(()=>{
      const o=document.createElement('option');o.value='image/webp';o.textContent='WebP';
      document.querySelector('#fmt').appendChild(o);
      document.querySelector('#fmt').value='image/webp';
    });
    [dl]=await Promise.all([page.waitForEvent('download'),page.click('#export')]);
    p=DIR+'/edge_02_forced_webp.'+dl.suggestedFilename().split('.').pop();
    await dl.saveAs(p);
    const meta2=await page.locator('#resultMeta').innerText();
    assert.equal(dl.suggestedFilename().split('.').pop(),'png');
    assert(meta2.includes('无法写出 WebP') && meta2.includes('已实际导出为 PNG'),meta2);
    ok('请求格式被静默回落时按 blob.type 命名 + 提示',dl.suggestedFilename()+' | '+meta2.split('\n')[1]);
    assert.equal(net.length,0,'存在外部网络请求: '+net.join(','));
    ok('零联网：无任何外部请求','requests='+net.length);
    await ctx.close();
  }

  /* ===== 场景 2：触屏拖拽（Pointer Events + touch-action:none） ===== */
  {
    const ctx=await browser.newContext({acceptDownloads:true,hasTouch:true,isMobile:true,
      viewport:{width:390,height:844},deviceScaleFactor:2});
    const page=await ctx.newPage();
    await page.goto(URL);
    await page.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
    await page.setInputFiles('#file',DIR+'/test.jpg');
    await page.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'));
    await page.selectOption('#dispZoom','1');   // 布局默认自适应，滚动/命中区用例按 100% 验证
    const x0=Number(await page.locator('#inX').inputValue());
    await page.locator('#box').scrollIntoViewIfNeeded();
    const b=await page.locator('#box').boundingBox();
    const cx=b.x+b.width/2, cy=b.y+b.height/2;
    const cdp=await ctx.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy,id:1}]});
    for(let i=1;i<=6;i++)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx+i*8,y:cy+i*5,id:1}]});
    assert(await page.locator('#loupe').isVisible(),'触屏拖动时放大镜未显示');
    const lbox=await page.locator('#loupe').boundingBox();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForTimeout(150);
    const x1=Number(await page.locator('#inX').inputValue());
    assert(x1>x0,'触屏拖拽未生效: '+x0+'→'+x1);
    assert.equal(await page.locator('#loupe').isVisible(),false,'触屏结束后放大镜未隐藏');
    ok('移动视口触屏拖拽（指针捕获 + 手势接管）',`x ${x0}→${x1}，放大镜 (${Math.round(lbox.x)},${Math.round(lbox.y)})`);

    // 放大到 100% 后画布大于视口：触屏在空白处应能平移滚动到边缘
    // 缩小选区，让视口内出现画布空白（默认 100% 显示时大选区会盖满视口）
    await page.evaluate(()=>{const e=document.querySelector('#inW');e.value='100';e.dispatchEvent(new Event('change',{bubbles:true}));});
    const sl0=await page.evaluate(()=>document.querySelector('#viewport').scrollLeft);
    const pt=await page.evaluate(()=>{
      const v=document.querySelector('#viewport').getBoundingClientRect();
      for(let y=v.top+30;y<v.bottom-30;y+=20)
        for(let x=v.left+20;x<v.right-20;x+=20){
          const e=document.elementFromPoint(x,y);
          if(e && (e.id==='stage'||e.id==='view')) return {x,y};
        }
      return null;
    });
    assert(pt,'未找到画布空白点');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pt.x,y:pt.y,id:3}]});
    for(let i=1;i<=6;i++)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:pt.x-i*12,y:pt.y,id:3}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForTimeout(300);
    const sl1=await page.evaluate(()=>document.querySelector('#viewport').scrollLeft);
    assert(sl1!==sl0,'触屏空白处无法滚动视口: '+sl0+'→'+sl1);
    ok('100% 放大后触屏可平移查看边缘',`scrollLeft ${sl0}→${sl1}`);
    // 触屏角手柄：独立页面、独立手势，避免合成手势序列互相干扰
    const p2=await ctx.newPage();
    await p2.goto(URL);
    await p2.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
    await p2.setInputFiles('#file',DIR+'/test.jpg');
    await p2.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'));
    await p2.selectOption('#dispZoom','1');
    const cdp2=await ctx.newCDPSession(p2);
    const w0=Number(await p2.locator('#inW').inputValue());
    await p2.locator('.handle.se').scrollIntoViewIfNeeded();
    const hb=await p2.locator('.handle.se').boundingBox();
    const hx=hb.x+hb.width/2, hy=hb.y+hb.height/2;
    await cdp2.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:hx,y:hy,id:1}]});
    for(let i=1;i<=5;i++)
      await cdp2.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:hx-i*8,y:hy-i*6,id:1}]});
    await cdp2.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const w1=Number(await p2.locator('#inW').inputValue());
    assert(w1<w0,'触屏手柄未生效: '+w0+'→'+w1);
    ok('44px 命中区触屏手柄缩放',`W ${w0}→${w1}`);
    await page.screenshot({path:DIR+'/screenshot_mobile.png',fullPage:true});
    await ctx.close();
  }

  /* ===== 场景 3：拖放载入 / 粘贴载入 / 质量档位 ===== */
  {
    const ctx=await browser.newContext({acceptDownloads:true});
    const page=await ctx.newPage();
    await page.goto(URL);
    await page.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
    // 拖放：构造 DataTransfer 并派发 drop
    await page.evaluate((b64)=>{
      const bin=atob(b64), arr=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++) arr[i]=bin.charCodeAt(i);
      const f=new File([arr],'test.jpg',{type:'image/jpeg'});
      const dt=new DataTransfer(); dt.items.add(f);
      document.querySelector('#drop').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
    }, fs.readFileSync(DIR+'/test.jpg').toString('base64'));
    await page.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'));
    ok('拖放载入','readout='+await page.locator('#readout').innerText());
    // 粘贴
    await page.evaluate((b64)=>{
      const bin=atob(b64), arr=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++) arr[i]=bin.charCodeAt(i);
      const f=new File([arr],'alpha.png',{type:'image/png'});
      const dt=new DataTransfer(); dt.items.add(f);
      document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));
    }, fs.readFileSync(DIR+'/alpha.png').toString('base64'));
    await page.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 600×400'));
    ok('粘贴载入（Ctrl+V / ⌘V）','readout='+await page.locator('#readout').innerText());

    // 压缩百分比档位体积对比 + 预估同步（切回 JPEG 源）
    await page.setInputFiles('#file',DIR+'/test.jpg');
    await page.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'));
    await page.selectOption('#fmt','image/jpeg');
    const sizes=[];
    for(const p of ['0','90']){
      await page.evaluate(v=>{const e=document.querySelector('#compress');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));},p);
      await page.waitForFunction(()=>document.querySelector('#estimate').textContent.includes('预估导出 ≈'),{timeout:15000});
      const est=await page.locator('#estimate').innerText();
      const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#export')]);
      const f=DIR+'/edge_p'+p+'.'+dl.suggestedFilename().split('.').pop();
      await dl.saveAs(f);
      const n=fs.statSync(f).size;
      const estKB=parseFloat(est.match(/≈\s*([\d.]+)\s*(KB|MB)/)[1])*(est.includes('MB')?1024:1);
      assert(Math.abs(estKB-n/1024)/(n/1024)<0.02,'预估不准: '+est+' vs '+n);
      sizes.push([p,n,est.trim()]);
    }
    assert(sizes[0][1]>sizes[1][1]*1.5,'压缩百分比未生效: '+JSON.stringify(sizes));
    ok('压缩百分比生效（Number 传入 toBlob）+ 预估准确',JSON.stringify(sizes));
    await ctx.close();
  }

  fs.writeFileSync(DIR+'/edge_report.json',JSON.stringify(out,null,2));
  await browser.close();
  const bad=out.filter(r=>r.s==='FAIL');
  console.log('\n==== '+(out.length-bad.length)+'/'+out.length+' PASS ====');
  if(bad.length) process.exit(1);
})().catch(e=>{console.error('FATAL',e);process.exit(2);});
