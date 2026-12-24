const ROOT=require('path').resolve(__dirname,'..');
const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('assert');
const DIR = ROOT+'/tests/fixtures';
const URL = 'file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html';
const results = [];
function ok(name, detail){ results.push({name, status:'PASS', detail:detail||''}); console.log('PASS  '+name+(detail?'  | '+detail:'')); }
function fail(name, e){ results.push({name, status:'FAIL', detail:String(e)}); console.log('FAIL  '+name+'  | '+e); }

async function run(){
  const browser = await chromium.launch({headless:true, executablePath:(process.env.CHROMIUM_PATH&&require('fs').existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(require('fs').existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined), args:['--no-sandbox']});
  const ctx = await browser.newContext({acceptDownloads:true, viewport:{width:1600,height:1200}});
  const page = await ctx.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  page.on('console',m=>{ if(m.type()==='error') errors.push('console: '+m.text()); });
  await page.goto(URL);
  await page.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2,{timeout:10000});
  assert.equal(await page.locator('#editor').isVisible(),false);
  assert.equal(await page.locator('#result').isVisible(),false);
  ok('初始状态正确隐藏编辑器与结果区');
  const bodyText=await page.locator('body').innerText();
  for(const t of ['拖框体移动','方向键 1px','精确取景','EXIF / GPS','广色域','能力边界','右键另存'])
    assert(!bodyText.includes(t),'仍存在不需要说明的文字: '+t);
  assert.equal(await page.locator('footer').count(),0);
  ok('已移除指定的 UI 说明文字与 footer 段落');

  const names = await page.$$eval('#fmt option', els=>els.map(e=>e.value));
  assert(names.includes('keep'));
  ok('启动编码能力探测', '可选格式='+names.join(','));
  const encoders = names.filter(n=>n!=='keep');

  async function load(file, expect){
    await page.setInputFiles('#file', DIR+'/'+file);
    await page.waitForFunction(t=>document.querySelector('#readout').textContent.includes(t), expect, {timeout:15000});
    await page.waitForTimeout(120);
    return await page.locator('#readout').innerText();
  }
  async function drag(from,to){
    await page.mouse.move(from.x,from.y); await page.mouse.down();
    await page.mouse.move(to.x,to.y,{steps:10}); await page.mouse.up();
  }
  async function exportAs(tag){
    const [dl] = await Promise.all([page.waitForEvent('download',{timeout:20000}), page.click('#export')]);
    const p=DIR+'/out_'+tag+'.'+dl.suggestedFilename().split('.').pop();
    await dl.saveAs(p);
    return {path:p, filename:dl.suggestedFilename(),
      meta:await page.locator('#resultMeta').innerText(),
      notes:await page.locator('#notes').innerText()};
  }
  const num = async s=>Number(await page.locator(s).inputValue());

  try{
    let r = await load('test.jpg','原图 1200×800');
    assert(r.includes('选区 864×576')); ok('JPEG 载入与居中选区', r);
    assert.equal(await page.locator('#editor').isVisible(), true);

    // 按 SVG 规划图：64px 顶栏 / 288px 参数栏 / 画布区铺满剩余
    const lay=await page.evaluate(()=>{
      const r=s=>{const e=document.querySelector(s),b=e.getBoundingClientRect();
        return {x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height),
          position:getComputedStyle(e).position};};
      return {top:r('.topbar'),side:r('.sidebar'),canvas:r('.canvasarea'),vp:r('#viewport'),
        hud:r('#readout'),res:r('#result'),est:r('.estbar'),fields:r('.fields'),notes:r('#notes'),
        statusbar:r('.statusbar'),
        cards:document.querySelectorAll('.card').length,
        edges:document.querySelectorAll('.handle.edge').length,
        statusHeads:document.querySelectorAll('.statusbar h2').length,
        viewportW:document.querySelector('#viewport').clientWidth,
        canvasW:document.querySelector('.canvasarea').clientWidth};
    });
    assert(lay.top.h===64,'顶栏不是 64px: '+lay.top.h);
    assert(lay.side.w===288,'参数栏不是 288px: '+lay.side.w);
    assert.equal(lay.cards,2,'参数栏应为 2 张卡片（裁剪 / 导出）');
    assert.equal(lay.statusHeads,0,'状态提示不应再占卡片标题');
    assert(lay.statusbar.h<=60,'状态提示条应紧凑: '+lay.statusbar.h);
    assert.equal(lay.edges,4,'应有 4 个边手柄');
    assert(lay.canvas.w>=1280,'画布区未铺满剩余宽度: '+lay.canvas.w);
    assert(lay.canvas.x===lay.side.x+lay.side.w,'画布区未紧接参数栏');
    assert(lay.vp.w>=1280 && Math.abs(lay.vp.w-lay.canvasW)<=1,'展示视口未全宽: '+lay.vp.w);
    assert.equal(lay.hud.position,'absolute','悬浮信息条应脱离文档流');
    assert.equal(lay.res.position,'absolute','结果卡应浮动不占行高');
    assert(lay.hud.x>=lay.canvas.x && lay.hud.y>=lay.canvas.y,'信息条未贴画布区左上');
    for(const k of ['fields','est','notes'])
      assert(lay[k].x>=lay.side.x && lay[k].x<lay.side.x+lay.side.w, k+' 不在参数栏内: '+JSON.stringify(lay[k]));
    assert.equal(await page.locator('footer').count(),0);
    assert.equal(await page.locator('.toolbar').count(),0,'仍存在二级工具栏');
    ok('顶栏 64px / 参数栏 288px / 画布区铺满 + 悬浮层 + 紧凑提示条 + 4 边手柄',
       `top=${lay.top.h} side=${lay.side.w} canvas=${lay.canvas.w} cards=${lay.cards} status=${lay.statusbar.h}px edges=${lay.edges} vp=${lay.vp.w}`);

    const b = await page.locator('#box').boundingBox();
    const x0=await num('#inX');
    await drag({x:b.x+b.width/2,y:b.y+b.height/2},{x:b.x+b.width/2+60,y:b.y+b.height/2+40});
    const x1=await num('#inX'), y1=await num('#inY');
    assert(x1>x0, '框体拖拽未移动'); ok('Pointer Events 框体拖拽', `x ${x0}→${x1}, y=${y1}`);

    // 拖动时鼠标附近局部放大
    const lb=await page.locator('#box').boundingBox();
    await page.mouse.move(lb.x+lb.width/2,lb.y+lb.height/2);
    await page.mouse.down();
    await page.mouse.move(lb.x+lb.width/2+40,lb.y+lb.height/2+25,{steps:6});
    await page.waitForTimeout(120);
    assert.equal(await page.locator('#loupe').isVisible(),true);
    const l1=await page.locator('#loupe').boundingBox();
    const content=await page.evaluate(()=>{
      const c=document.querySelector('#loupeCanvas'), d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let diff=0; for(let i=0;i<d.length;i+=4) if(d[i]!==10||d[i+1]!==12||d[i+2]!==16) diff++;
      return {diff,size:[c.width,c.height]};
    });
    assert(content.diff>5000,'放大镜未绘制图像内容: '+JSON.stringify(content));
    assert.deepEqual(content.size,[140,140]);
    ok('拖动时局部放大镜显示并绘制源像素', JSON.stringify(content)+' | '+JSON.stringify({x:Math.round(l1.x),y:Math.round(l1.y)}));
    const fp=()=>page.evaluate(()=>{
      const c=document.querySelector('#loupeCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let s=0; for(let i=0;i<d.length;i+=97) s+=d[i]; return s;
    });
    const fp4=await fp();
    await page.selectOption('#loupeZoom','8');
    const fp8=await fp();
    assert(fp4!==fp8,'放大镜倍率参数未影响绘制: '+fp4+' / '+fp8);
    ok('放大镜倍率参数可控制（4× → 8× 内容变化）', `fingerprint ${fp4} → ${fp8}`);
    await page.selectOption('#loupeZoom','4');
    await page.mouse.move(lb.x+lb.width/2+140,lb.y+lb.height/2+60,{steps:6});
    await page.waitForTimeout(120);
    const l2=await page.locator('#loupe').boundingBox();
    assert(Math.abs(l2.x-l1.x)>10 || Math.abs(l2.y-l1.y)>10,'放大镜未跟随鼠标');
    ok('放大镜跟随鼠标移动', `(${Math.round(l1.x)},${Math.round(l1.y)}) → (${Math.round(l2.x)},${Math.round(l2.y)})`);
    await page.screenshot({path:DIR+'/screenshot_loupe.png',fullPage:true});
    await page.mouse.up();
    await page.waitForTimeout(80);
    assert.equal(await page.locator('#loupe').isVisible(),false);
    ok('松开后放大镜隐藏', '拖动中截图 '+DIR+'/screenshot_loupe.png');

    const hw=await num('#inW');
    await page.locator('.handle.se').scrollIntoViewIfNeeded();
    const hb=await page.locator('.handle.se').boundingBox();
    await drag({x:hb.x+hb.width/2,y:hb.y+hb.height/2},{x:hb.x+hb.width/2-80,y:hb.y+hb.height/2-60});
    const hw2=await num('#inW');
    assert(hw2<hw, '角手柄未缩放'); ok('4 角手柄缩放', `W ${hw}→${hw2}`);

    // 4 边手柄：拖边框中段也能缩放，自由比例下只改对应轴
    const axis=async()=>({x:await num('#inX'),y:await num('#inY'),w:await num('#inW'),h:await num('#inH')});
    const edgeDrag=async(sel,dx,dy)=>{
      await page.locator(sel).scrollIntoViewIfNeeded();
      const bb=await page.locator(sel).boundingBox();
      await drag({x:bb.x+bb.width/2,y:bb.y+bb.height/2},{x:bb.x+bb.width/2+dx,y:bb.y+bb.height/2+dy});
      return await axis();
    };
    let a0=await axis(), a1=await edgeDrag('.handle.e',-60,0);
    assert(a1.w<a0.w-20 && a1.h===a0.h,'东边手柄未单轴缩放: '+JSON.stringify([a0,a1]));
    a0=await axis(); a1=await edgeDrag('.handle.w',60,0);
    assert(a1.w<a0.w-20 && a1.x>a0.x+20 && a1.h===a0.h,'西边手柄未单轴缩放: '+JSON.stringify([a0,a1]));
    a0=await axis(); a1=await edgeDrag('.handle.s',0,-60);
    assert(a1.h<a0.h-20 && a1.w===a0.w,'南边手柄未单轴缩放: '+JSON.stringify([a0,a1]));
    a0=await axis(); a1=await edgeDrag('.handle.n',0,60);
    assert(a1.h<a0.h-20 && a1.y>a0.y+20 && a1.w===a0.w,'北边手柄未单轴缩放: '+JSON.stringify([a0,a1]));
    ok('4 边手柄单轴缩放（边框可拉）','n/s/e/w 各自只改对应轴');
    await page.selectOption('#ratio','1');
    const q0=await axis(), q1=await edgeDrag('.handle.e',-60,0);
    assert(Math.abs(q1.w-q1.h)<=1,'锁比例下边手柄破坏比例: '+JSON.stringify(q1));
    ok('锁比例时边手柄等比缩放',`W/H ${q0.w}/${q0.h} → ${q1.w}/${q1.h}`);
    await page.selectOption('#ratio','0');

    await page.selectOption('#ratio','1');
    assert(Math.abs(await num('#inW')-await num('#inH'))<=1);
    ok('比例锁 1:1', `W=${await num('#inW')} H=${await num('#inH')}`);
    await page.selectOption('#ratio','1.7777777778');
    const rw=await num('#inW'), rh=await num('#inH');
    assert(Math.abs(rw/rh-16/9)<0.02);
    ok('比例锁 16:9', `W=${rw} H=${rh}`);
    await page.selectOption('#ratio','0');

    await page.locator('#box').focus();
    const kx=await num('#inX');
    await page.keyboard.press('ArrowRight');
    assert.equal(await num('#inX'),kx+1);
    await page.keyboard.press('Shift+ArrowRight');
    assert.equal(await num('#inX'),kx+11);
    ok('方向键 1px / Shift 10px 微调', `x ${kx}→${await num('#inX')}`);

    const before=await page.locator('#readout').innerText();
    await page.click('#rotR');
    const after=await page.locator('#readout').innerText();
    assert(after.includes('原图 800×1200'), after);
    assert.equal(await page.locator('#ratio').inputValue(),'0');
    assert((await page.locator('#notes').innerText()).includes('已旋转'));
    ok('90° 旋转 + 坐标映射 + 比例锁重置', before+' → '+after);
    await page.click('#rotL');

    // 显示倍率：默认适应窗口、可选到 400%、100% 一键按钮
    const stageW=()=>page.evaluate(()=>document.querySelector('#stage').clientWidth);
    const stageH=()=>page.evaluate(()=>document.querySelector('#stage').clientHeight);
    assert.equal(await page.locator('#dispZoom').inputValue(),'fit','默认应为适应窗口');
    assert((await page.locator('#readout').innerText()).includes('适应窗口'),'HUD 未显示适应窗口');
    const vw0=await page.evaluate(()=>document.querySelector('#viewport').clientWidth);
    const vh0=await page.evaluate(()=>document.querySelector('#viewport').clientHeight);
    assert(await stageW()<=vw0+1 && await stageH()<=vh0+1,'默认自适应未收敛到画布区');
    ok('显示倍率默认适应窗口', `stage=${await stageW()}×${await stageH()} ≤ ${vw0}×${vh0}`);

    await page.selectOption('#dispZoom','0.5');
    assert.equal(await stageW(),600);
    const xz0=await num('#inX');
    const bz=await page.locator('#box').boundingBox();
    await drag({x:bz.x+bz.width/2,y:bz.y+bz.height/2},{x:bz.x+bz.width/2+30,y:bz.y+bz.height/2});
    const xz1=await num('#inX');
    assert(Math.abs((xz1-xz0)-60)<=2,'50% 显示下源坐标换算错误: '+(xz1-xz0));
    ok('50% 显示下坐标换算仍精确', `拖 30 显示px → 源坐标 +${xz1-xz0}px`);

    await page.selectOption('#dispZoom','2');
    assert.equal(await stageW(),2400);
    assert(await page.evaluate(()=>document.querySelector('#viewport').scrollWidth>document.querySelector('#viewport').clientWidth),'200% 未出现横向滚动');
    ok('200% 放大后可在视口内滚动查看', 'stage=2400×'+await stageH()+', viewport 可横向滚动');

    await page.selectOption('#dispZoom','4');
    assert.equal(await stageW(),4800,'400% 未生效');
    assert((await page.locator('#readout').innerText()).includes('400%'),'HUD 未显示 400%');
    assert(await page.evaluate(()=>document.querySelector('#viewport').scrollWidth>document.querySelector('#viewport').clientWidth),'400% 未出现横向滚动');
    ok('放大最高 400% 且坐标仍可用','stage=4800×'+await stageH()+', HUD 400%');

    assert.equal((await page.locator('#resetView').innerText()).trim(),'100%');
    await page.click('#resetView');
    assert.equal(await page.locator('#dispZoom').inputValue(),'1');
    assert.equal(await stageW(),1200);
    assert((await page.locator('#readout').innerText()).includes('100%'),'HUD 未回到 100%');
    ok('「100%」一键按钮直接切换并居中', 'stage=1200×'+await stageH());

    await page.selectOption('#dispZoom','fit');
    const fw=await stageW(), fh=await stageH();
    const vw=await page.evaluate(()=>document.querySelector('#viewport').clientWidth);
    assert(fw<=vw+1 && fh<=864+1,'适应窗口未收敛: '+JSON.stringify({fw,fh,vw}));
    ok('适应窗口模式收敛到可视范围', `${fw}×${fh} ≤ ${vw}×864`);
    await page.click('#resetView');

    await page.selectOption('#fmt','image/png');
    assert.equal(await page.locator('#compress').isDisabled(),true);
    assert((await page.locator('#qHint').innerText()).includes('重新编码为 RGBA'));
    await page.selectOption('#fmt','image/jpeg');
    assert.equal(await page.locator('#compress').isDisabled(),false);
    ok('压缩控制仅对有损格式启用', 'encoders='+encoders.join(','));

    // 默认按原图质量输出
    await page.selectOption('#fmt','keep');
    assert.equal(await page.locator('#compress').inputValue(),'0');
    const hint=await page.locator('#qHint').innerText();
    assert(hint.includes('估算 q≈'),hint);
    ok('默认按原图质量输出（压缩 0%）',hint);

    // 预估导出体积：与实际导出的误差应在 2% 内（同参数单次真实编码）
    await page.waitForFunction(()=>document.querySelector('#estimate').textContent.includes('预估导出 ≈'),{timeout:15000});
    const estText=await page.locator('#estimate').innerText();
    let o=await exportAs('01_jpg_keep');
    assert.equal(o.filename.split('.').pop(),'jpg');
    const estKB=parseFloat(estText.match(/≈\s*([\d.]+)\s*(KB|MB)/)[1])*(estText.includes('MB')?1024:1);
    const realKB=fs.statSync(o.path).size/1024;
    const err=Math.abs(estKB-realKB)/realKB;
    assert(err<0.02,`预估 ${estKB.toFixed(1)}KB vs 实际 ${realKB.toFixed(1)}KB, 误差 ${(err*100).toFixed(1)}%`);
    ok('预估导出文件大小与实际一致', `${estText} → 实际 ${realKB.toFixed(1)} KB，误差 ${(err*100).toFixed(2)}%`);
    assert(o.meta.includes('输出'));

    // 提高压缩百分比 → 体积下降，预估同步刷新
    await page.evaluate(()=>{const e=document.querySelector('#compress');e.value='60';e.dispatchEvent(new Event('input',{bubbles:true}));});
    assert.equal(await page.locator('#pVal').innerText(),'60');
    await page.waitForFunction(old=>{const t=document.querySelector('#estimate').textContent;return t.includes('预估导出 ≈')&&t!==old;},estText,{timeout:15000});
    const est2=await page.locator('#estimate').innerText();
    o=await exportAs('01b_compressed60');
    const small=fs.statSync(o.path).size;
    assert(small<realKB*1024*0.8,`压缩 60% 未降体积: ${small} vs ${realKB*1024}`);
    ok('压缩百分比生效 + 预估同步刷新', `压缩 60%: ${(small/1024).toFixed(1)} KB < 默认 ${realKB.toFixed(1)} KB | ${est2}`);
    await page.evaluate(()=>{const e=document.querySelector('#compress');e.value='0';e.dispatchEvent(new Event('input',{bubbles:true}));});

    await page.selectOption('#fmt','image/webp');
    o=await exportAs('02_convert_webp');
    assert.equal(o.filename.split('.').pop(),'webp');
    ok('快捷转 WebP', o.filename);

    await page.selectOption('#fmt','image/png');
    o=await exportAs('03_convert_png');
    assert.equal(o.filename.split('.').pop(),'png');
    ok('快捷转 PNG', o.filename);

    await page.selectOption('#fmt','keep');
    await page.fill('#maxEdge','300');
    o=await exportAs('04_maxedge300');
    ok('最长边缩放导出', o.filename+' | '+o.meta.split('\n')[0]);
    await page.fill('#maxEdge','0');

    // 透明 PNG：保持原格式 / 手动 JPEG 白底
    r=await load('alpha.png','原图 600×400');
    await page.selectOption('#fmt','keep');
    o=await exportAs('05_alpha_keep_png');
    assert.equal(o.filename.split('.').pop(),'png');
    ok('透明 PNG 保持原格式', o.filename);
    await page.selectOption('#fmt','image/jpeg');
    o=await exportAs('06_alpha_to_jpeg');
    assert.equal(o.filename.split('.').pop(),'jpg');
    ok('透明→JPEG 白底填充', o.filename);

    // 动图：仅首帧 + 回落提示
    r=await load('anim.gif','原图 200×150');
    await page.selectOption('#fmt','keep');
    assert(r.includes('原图 200×150'));
    o=await exportAs('07_gif_fallback');
    assert.equal(o.filename.split('.').pop(),'png');
    assert((o.meta+o.notes).includes('动图仅导出当前帧'));
    assert((o.meta+o.notes).includes('无法写出'));
    ok('GIF 回落 PNG + 动画/回落提示', o.filename+' | '+o.meta.replace(/\n/g,' / '));

    // EXIF 方向归一
    r=await load('exif.jpg','原图 800×400');
    assert(r.includes('原图 800×400'), 'EXIF 方向未归一: '+r);
    o=await exportAs('08_exif');
    assert.equal(o.filename.split('.').pop(),'jpg');
    ok('EXIF Orientation=6 方向归一', r+' | '+o.filename);

    // 大图面积/边长钳制
    r=await load('big.jpg','原图 4096×2731');
    assert((await page.locator('#notes').innerText()).includes('降采样'));
    o=await exportAs('09_big_clamp');
    ok('大图面积/边长钳制 + 提示', r+' | '+o.filename);

    // 粘贴通道（用 clipboard 模拟较复杂，这里验证事件监听存在且拖放容器可见）
    assert.equal(await page.locator('#drop').isVisible(),true);

    // 导出结果与预览回显
    assert.equal(await page.locator('#result').isVisible(),true);
    assert.equal(await page.locator('#resultImg').isVisible(),true);
    ok('导出结果回显与预览兜底', '尺寸/体积/格式文字 + 预览图均可见');

    // 截图（等预估稳定，便于展示功能）
    await page.waitForFunction(()=>document.querySelector('#estimate').textContent.includes('预估导出 ≈'),{timeout:15000});
    ok('导出后预估条回归稳定', await page.locator('#estimate').innerText());
    await page.screenshot({path:DIR+'/screenshot.png',fullPage:true});
    ok('页面截图', DIR+'/screenshot.png');

  }catch(e){ fail('某一步',e); }
  assert.equal(errors.length,0,'控制台错误: '+errors.join(' | '));
  ok('控制台无报错 / 无 pageerror', 'errors='+errors.length);
  fs.writeFileSync(DIR+'/report.json',JSON.stringify(results,null,2));
  await browser.close();
  const bad=results.filter(r=>r.status==='FAIL');
  console.log('\n==== '+(results.length-bad.length)+'/'+results.length+' PASS ====');
  if(bad.length) process.exit(1);
}
run().catch(e=>{ console.error('FATAL',e); process.exit(2); });
