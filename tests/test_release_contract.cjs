const ROOT=require('path').resolve(__dirname,'..');
/* 常驻发布门禁：产品自身的「先声明后使用契约」自检 + 新增入口考验 + 恢复性 */
const {chromium}=require('playwright');
const fs=require('fs');
const URL='file://'+ROOT+'/apps/image-cropper/图片裁剪工具.html';
const DIR=ROOT+'/tests/fixtures';
const R=[];const ok=(n,d)=>{R.push({n,p:1,d});console.log('PASS  '+n+'  | '+d);};
const bad=(n,d)=>{R.push({n,p:0,d});console.log('FAIL  '+n+'  | '+d);};
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:(process.env.CHROMIUM_PATH&&require('fs').existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:(require('fs').existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined),args:['--no-sandbox']});
 const c=await b.newContext({acceptDownloads:true,viewport:{width:1600,height:900}});
 const p=await c.newPage();const errs=[],net=[];
 p.on('pageerror',e=>errs.push(e.message));
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+':'+m.text());});
 p.on('request',r=>{const u=r.url();if(!u.startsWith('file:')&&!u.startsWith('data:')&&!u.startsWith('blob:'))net.push(u);});
 await p.goto(URL);
 await p.waitForFunction(()=>document.querySelectorAll('#fmt option').length>=2);
 await p.setInputFiles('#file',DIR+'/test.jpg');
 await p.waitForFunction(()=>document.querySelector('#readout').textContent.includes('原图 1200×800'),{timeout:15000});
 await p.waitForTimeout(500);

 // G1 启动契约自检必须通过（定义点治理生效）
 const init=await p.evaluate(()=>window.__CONTRACT||null);
 (init&&init.ok&&init.tokenFail.length===0&&init.interactiveFail.length===0
   &&init.literalColorFail.length===0&&init.sizeFail.length===0)
  ?ok('G1 启动契约自检通过（9 组 token / 交互入口 / 尺寸 / 裸色值）',
      `tokens=${init.tokens.length} 最低 ${Math.min(...init.tokens.map(t=>t.ratio))}:1 ok=${init.ok}`)
  :bad('G1 启动自检',JSON.stringify(init));

 // G2 载入后 assertSizes() 不报零尺寸盒子
 const sizes=await p.evaluate(()=>Contract.checkSizes());
 (sizes.length===0)?ok('G2 尺寸契约：可见盒子无非零尺寸缺失',JSON.stringify(sizes)):bad('G2 尺寸契约',JSON.stringify(sizes));

 // G3 主流程可用性未被契约改动破坏
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#export')]);
 const f=await d.path();
 (fs.existsSync(f)&&fs.statSync(f).size>0)
  ?ok('G3 导出主流程可用',`${d.suggestedFilename()} ${fs.statSync(f).size}B`):bad('G3 导出','文件无效');

 // G4 新增入口考验：注入 3 类同类型实例，只写业务语义
 const injected=await p.evaluate(()=>{
   const a=document.createElement('div');a.id='gateBtn';a.className='openbtn';a.textContent='新按钮';
   a.addEventListener('click',()=>{});document.querySelector('.sidebar').append(a);
   const b=document.createElement('div');b.id='gateColor';
   b.setAttribute('style','border:1px solid #4a392d');b.textContent='新面板';
   document.querySelector('.sidebar').append(b);
   const c=document.createElement('div');c.id='gateSize';
   c.setAttribute('style','height:0;overflow:hidden');c.textContent='零尺寸';
   document.querySelector('.sidebar').append(c);
   return true;});
 await p.waitForTimeout(80);
 const after=await p.evaluate(()=>Contract.audit());
 (after.ok===false && after.interactiveFail.includes('gateBtn')
   && after.literalColorFail.some(x=>x.includes('gateColor')))
  ?ok('G4 新增入口考验：非注册交互 + 裸色值被自动检出',
      JSON.stringify({i:after.interactiveFail,l:after.literalColorFail,ok:after.ok}))
  :bad('G4 新增入口考验',JSON.stringify(after));

 // G5 恢复性：移除注入后契约回到通过态（不是一次性报警）
 const restored=await p.evaluate(()=>{
   ['gateBtn','gateColor','gateSize'].forEach(id=>document.getElementById(id).remove());
   return Contract.audit();});
 (restored.ok===true)?ok('G5 移除违规实例后契约恢复通过（可重复判定）',JSON.stringify({ok:restored.ok}))
  :bad('G5 恢复性',JSON.stringify(restored));

 // G6 编码受控通道接线仍在
 const yieldWired=await p.evaluate(()=>typeof Contract.yieldMain==='function'
   && /Contract\.yieldMain\(\)/.test(document.querySelector('script').textContent));
 (yieldWired)?ok('G6 编码受控通道（yieldMain 让出主线程）接线存在','Contract.yieldMain 已接入导出')
  :bad('G6 受控通道','yieldMain 未接线');
 // G7 精确归因：G4 由门禁显式注入违规实例后 Contract.audit() 的报警是预期输出，
 //    应断言它确实出现（证明报警能力生效），其余 console 错误/警告与外链必须为零。
 const contractWarnings=errs.filter(x=>x.includes('Contract 契约自检未通过'));
 const realErrs=errs.filter(x=>!x.includes('Contract 契约自检未通过'));
 (realErrs.length===0&&net.length===0&&contractWarnings.length>=1)
  ?ok('G7 零程序错误 / 零外部请求；契约报警按预期出现 '+contractWarnings.length+' 次',
      JSON.stringify({realErrs,net,contractWarnings:contractWarnings.length}))
  :bad('G7',JSON.stringify({realErrs,net,contractWarnings}));

 const pass=R.filter(x=>x.p).length;
 console.log('\n==== 常驻契约门禁 : '+pass+'/'+R.length+' PASS ====');
 fs.writeFileSync(DIR+'/release_contract.json',JSON.stringify({R,init,after,restored,errs,net},null,2));
 await b.close();if(pass!==R.length)process.exitCode=1;
})().catch(e=>{console.error('FATAL',e);process.exit(2);});
