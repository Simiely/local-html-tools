/* 教研常驻门禁：把自查发现的 5 个问题变成可复跑断言。
   判定口径全部修正为「可观测差异」，不再用声明自证声明。
   输出统一 ==== 教研常驻门禁 : N/N PASS ==== 便于接进发布门禁。 */
const { chromium } = require('playwright');
const fs = require('fs'), cp = require('child_process'), path = require('path');
const EXE = (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH))
  ? process.env.CHROMIUM_PATH : (fs.existsSync('/usr/local/bin/chromium') ? '/usr/local/bin/chromium' : undefined);
const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'tests/fixtures');
const BUILD = path.join(ROOT, 'apps/previewer');
const FILE = process.env.PRODUCT || path.join(ROOT, 'apps/previewer/本地预览器.html');
const URL = 'file://' + FILE;
const PAGF = DIR + '/like.pag', WIDE = DIR + '/wide_2130x474.png';
const J = { name:'anim.json', mimeType:'application/json', buffer: Buffer.from(JSON.stringify({
  v:'5.12.2', fr:30, ip:0, op:60, w:200, h:200, assets:[], layers:[{ddd:0,ind:1,ty:4,nm:'r',sr:1,
  ks:{o:{a:0,k:100},r:{a:0,k:0},p:{a:0,k:[100,100,0]},a:{a:0,k:[0,0,0]},s:{a:0,k:[100,100,100]}},ao:0,shapes:[],ip:0,op:60,st:0,bm:0}]})) };
const R=[]; const ok=(n,c,d='')=>{R.push({n,p:!!c,d:String(d)});console.log((c?'PASS  ':'FAIL  ')+n+(d?'  | '+d:''))};
const open=async(b,w,h)=>{const c=await b.newContext({viewport:{width:w,height:h}});const p=await c.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto(URL);await p.waitForTimeout(1100);return {c,p,errs}};

(async()=>{
const b=await chromium.launch({headless:true,executablePath:EXE,args:['--no-sandbox']});

/* G1 多视口 contain（独立口径） */
console.log('\n==== 1. 多视口显示 ====');
const vp=[];
for(const [w,h] of [[390,844],[768,900],[1280,820],[1600,900]]){
 const {c,p,errs}=await open(b,w,h);
 await p.locator('#fileInput').setInputFiles(WIDE);await p.waitForTimeout(800);
 const r=await p.evaluate(()=>{const el=document.querySelector('#stage canvas'),st=document.getElementById('stage');
  const a=el.getBoundingClientRect(),s=st.getBoundingClientRect(),m=document.getElementById('metaLine');
  return {attr:[el.width,el.height],rect:[Math.round(a.width),Math.round(a.height)],
   stage:[Math.round(s.width),Math.round(s.height)],ratio:+(a.width/a.height).toFixed(3),
   wanted:+(2130/474).toFixed(3),docOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,
   metaOverflow:m.scrollWidth>m.clientWidth}});
 vp.push({w,h,...r,errs:errs.length});await c.close();
}
console.log(' ',JSON.stringify(vp.map(v=>[v.w+'x'+v.h,v.rect,v.ratio,v.errs])));
ok('G1 四视口等比 contain、无溢出、零报错',
 vp.every(v=>Math.abs(v.ratio-v.wanted)<0.02&&v.rect[0]<=v.stage[0]+1&&v.rect[1]<=v.stage[1]+1&&!v.docOverflow&&!v.metaOverflow&&v.errs===0),
 JSON.stringify(vp.map(v=>v.rect)));

/* G2 瞬时错误态：精确判定 -1 / max=0（旧口径把合法 val=0 误算） */
console.log('\n==== 2. 载入瞬时状态 ====');
{const {c,p}=await open(b,1280,820);
 await p.evaluate(()=>{window.__log=[];const r=document.getElementById('rngFrame'),l=document.getElementById('lblFrame');
  new MutationObserver(()=>window.__log.push({max:r.max,val:r.value,lbl:l.textContent}))
   .observe(document.body,{attributes:true,childList:true,subtree:true,characterData:true});});
 await p.locator('#fileInput').setInputFiles(PAGF);await p.waitForTimeout(1000);
 const log=await p.evaluate(()=>window.__log);
 const bad=log.filter(x=>x.max==='0'||x.max==='-1'||/-1/.test(x.lbl));
 console.log(' 变更',log.length,'精确错误态',bad.length,'前3',JSON.stringify(log.slice(0,3)));
 ok('G2 载入瞬时错误态 0 条（无 -1、无 max=0）',bad.length===0,JSON.stringify(bad.slice(0,3)));
 // 如实登记：上一代合法值短暂可见（非错误态），记录时长不作为失败
 const stale=log.filter(x=>x.max==='59');
 console.log(' 如实登记：上一代合法时间轴值条目',stale.length,'（非错误态，不判失败）');
 await c.close();}

/* G3 绑定唯一性：每控件每代 aria-disabled ≤1 */
console.log('\n==== 3. 绑定唯一性 ====');
{const {c,p}=await open(b,1280,820);
 await p.evaluate(()=>{window.__aria=[];new MutationObserver(rs=>{for(const r of rs)
  if(r.attributeName==='aria-disabled')window.__aria.push(r.target.id)})
  .observe(document.body,{attributes:true,subtree:true});});
 await p.locator('#fileInput').setInputFiles(PAGF);await p.waitForTimeout(900);
 const a=await p.evaluate(()=>window.__aria),by={};for(const id of a)by[id]=(by[id]||0)+1;
 console.log(' 写入总数',a.length,'按控件',JSON.stringify(by));
 ok('G3 每控件 aria-disabled ≤1 次/代（唯一绑定面）',
  Object.values(by).every(n=>n<=1)&&a.length>=8,JSON.stringify(by));
 await c.close();}

/* G4 会话收尾：Esc 换代后驱动停止（只取 Esc 之后的采样） */
console.log('\n==== 4. 驱动归属会话 ====');
{const {c,p}=await open(b,1280,820);
 await p.locator('#fileInput').setInputFiles(PAGF);await p.waitForTimeout(600);
 await p.evaluate(()=>{window.__f=[];const f=()=>{window.__f.push(Cap.frame());requestAnimationFrame(f)};requestAnimationFrame(f);});
 await p.waitForTimeout(120);
 const pre=await p.evaluate(()=>({frame:Cap.frame(),rng:+document.getElementById('rngFrame').value}));
 await p.evaluate(()=>{window.__mark=window.__f.length});
 await p.keyboard.press('Escape');await p.waitForTimeout(300);
 const post=await p.evaluate(()=>({frame:Cap.frame(),rng:+document.getElementById('rngFrame').value,
  after:window.__f.slice(window.__mark),epoch:Cap.tickEpoch?Cap.tickEpoch():-1}));
 console.log(' Esc前',JSON.stringify(pre),'Esc后',JSON.stringify(post));
 ok('G4 Esc 换代后驱动停止（Esc 后帧与 rng 不再推进）',
  /* 判据以「Esc 之后采样恒定」为准：Esc 事件与 rAF 之间允许一帧合法竞态，
     不要求 post.frame 严格等于 Esc 前的 pre.frame（原判据会把正常行为误判为缺陷）。 */
  post.after.length>5&&new Set(post.after).size===1&&post.frame===post.after[0]&&post.rng===post.after[0],
  JSON.stringify({unique:new Set(post.after).size,frame:post.frame,pre:pre.frame}));
 await c.close();}

/* G5 驱动负对照：禁用 startTick 必红（C1 证伪力） */
console.log('\n==== 5. 驱动断言证伪力 ====');
{const driveObserve=async url=>{const c=await b.newContext({viewport:{width:1280,height:820}});const p=await c.newPage();
  await p.goto(url);await p.waitForTimeout(1100);await p.locator('#fileInput').setInputFiles(PAGF);await p.waitForTimeout(700);
  /* 负载下内核首帧可能晚到：等帧真正推进后再采样，避免把「等待不足」误判成「驱动没跟随」 */
  try{await p.waitForFunction(()=>typeof Cap!=='undefined'&&Cap.frame()>0,null,{timeout:4000});}catch(e){}
  const a=[];for(let i=0;i<5;i++){await p.waitForTimeout(200);a.push(await p.evaluate(()=>({
   frame:Cap.frame(),rng:+document.getElementById('rngFrame').value})));}
  await c.close();return {follows:a.every(x=>x.rng===x.frame),advanced:new Set(a.map(x=>x.frame)).size>1};};
 const src=fs.readFileSync(FILE,'utf8');
 const neg=src.replace("    var c = capsNow(); if (c.drive !== 'poll') return;","    return; var c = capsNow(); if (c.drive !== 'poll') return;");
 ok('G5-0 负对照变异确实改变源码',neg!==src);
 fs.writeFileSync(DIR+'/mut_drive_neg.html',neg);
 const n=await driveObserve(URL),z=await driveObserve('file://'+DIR+'/mut_drive_neg.html');
 console.log(' 正常',JSON.stringify(n),'负对照',JSON.stringify(z));
 ok('G5 正常驱动跟随 + 负对照必红（断言有证伪力）',n.follows&&n.advanced&&!z.follows,
  JSON.stringify({normal:n,neg:z}));}

/* G6 播放按钮文案复位（收编引入回归的常驻防线） */
console.log('\n==== 6. 控件文案复位 ====');
{const {c,p}=await open(b,1280,820);
 await p.locator('#fileInput').setInputFiles(PAGF);await p.waitForTimeout(700);
 const a=await p.evaluate(()=>document.getElementById('btnPlay').textContent);
 await p.locator('#fileInput').setInputFiles(path.join(ROOT,'tests/fixtures/alpha.png'));await p.waitForTimeout(700);
 const z=await p.evaluate(()=>({play:document.getElementById('btnPlay').textContent,
  dis:document.getElementById('btnPlay').disabled,meta:document.getElementById('animMeta').textContent,
  name:document.getElementById('animName').textContent}));
 console.log(' PAG:',a,'切图片:',JSON.stringify(z));
 ok('G6 切到无播放能力格式时文案复位为「播放」且元信息正确',
  z.play==='播放'&&z.dis===true&&/静态图片/.test(z.meta),JSON.stringify(z));
 await c.close();}

/* G7 timelineMap 三种帧数（防过拟合） */
console.log('\n==== 7. 映射普适性 ====');
{const pag=fs.readFileSync(FILE,'utf8');
 const lib=pag.match(/<script id="k-libpag" type="text\/plain">([\s\S]*?)<\/script>/)[1];
 const wasm=pag.match(/<script id="k-wasm" type="text\/plain">([\s\S]*?)<\/script>/)[1];
 const buf=[...fs.readFileSync(PAGF)];
 const c=await b.newContext({viewport:{width:1280,height:820}});const p=await c.newPage();await p.goto(URL);
 const rows=await p.evaluate(async({lib,wasm,buf})=>{
  const sc=document.createElement('script');sc.textContent=lib;document.head.appendChild(sc);
  const PAG=await window.libpag.PAGInit({wasmBinary:Uint8Array.from(atob(wasm),c=>c.charCodeAt(0))});
  const out=[];
  for(const dur of [1166667,2000000,500000]){
   const f=await PAG.PAGFile.load(new Uint8Array(buf).buffer);
   if(dur!==1166667)f.setDuration(dur);
   const cv=document.createElement('canvas');cv.width=f.width();cv.height=f.height();document.body.appendChild(cv);
   const v=await PAG.PAGView.init(f,cv),n=Math.round(f.duration()/1e6*f.frameRate());
   let maxErr=0;
   for(const t of [0,Math.floor(n/4),Math.floor(n/2),n-1]){
    v.setProgress(n>1?t/(n-1):0);v.flush();
    const got=Math.min(n-1,Math.max(0,Math.floor(v.getProgress()*n+0.0001)));
    maxErr=Math.max(maxErr,Math.abs(got-t));
   }
   out.push({n,maxErr});v.destroy();f.destroy();cv.remove();
  }
  return out;
 },{lib,wasm,buf});
 await c.close();console.log(' ',JSON.stringify(rows));
 ok('G7 12/28/48 帧三种 composition 映射误差全 0',rows.length===3&&rows.every(r=>r.maxErr===0),JSON.stringify(rows));}

/* G8 全链构建幂等 */
console.log('\n==== 8. 构建链 ====');
const before=cp.execSync('sha256sum '+FILE).toString().split(' ')[0];
cp.execSync('python3 build.py >/dev/null',{cwd:BUILD});
cp.execSync('python3 verify_layers.py',{cwd:BUILD});
const after=cp.execSync('sha256sum '+FILE).toString().split(' ')[0];
console.log(' ',{before,after});
ok('G8 全链重跑 sha256 一致',before===after,before.slice(0,16));

await b.close();
const pass=R.filter(x=>x.p).length;
console.log(`\n==== 教研常驻门禁 : ${pass}/${R.length} PASS ====`);
fs.writeFileSync(DIR+'/gate_research_result.json',JSON.stringify({R,vp},null,2));
process.exit(pass===R.length?0:1);
})().catch(e=>{console.error('FATAL',e);process.exit(1)});
