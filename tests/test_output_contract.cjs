/* 输出意图契约常驻门禁：A/B/C 三版对照 + 新增入口考验 + 5 变异杀伤。
   基线与补丁版是入库的历史对照；变异体由当前产品动态生成，避免基于旧文件给假证据。 */
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const os=require('os');
const ROOT=path.resolve(__dirname,'..');const FIX=ROOT+'/tests/fixtures';const BASE=ROOT+'/tests/baselines';
const PROD=ROOT+'/apps/image-cropper/图片裁剪工具.html';
const EXE=(process.env.CHROMIUM_PATH&&fs.existsSync(process.env.CHROMIUM_PATH))?process.env.CHROMIUM_PATH:
          (fs.existsSync('/usr/local/bin/chromium')?'/usr/local/bin/chromium':undefined);
const FILES=['intent_q40.jpg','intent_pal.png','intent_photo.png','intent_q40.webp'];
const VERS=[{l:'基线',p:BASE+'/图片裁剪工具_意图基线.html'},
            {l:'补丁版',p:BASE+'/图片裁剪工具_意图补丁版.html'},
            {l:'机制版',p:PROD}];
const R=[];const ok=(n,c,d='')=>R.push({n,p:!!c,d:String(d)});
const PROBE=`window.__declared=0; window.__silentReencode=0;
window.__futureEntry=function(kind){ return window.__exportVia(kind); };`;
async function open(b,v){
 const c=await b.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
 await c.addInitScript(PROBE);
 const p=await c.newPage();const errs=[];
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto('file://'+v);await p.waitForTimeout(300);
 return {c,p,errs};
}
async function loadFull(p,f){
 await p.locator('input[type=file]').first().setInputFiles(FIX+'/'+f);
 await p.waitForTimeout(650);
 await p.evaluate(()=>{for(const [i,v] of [['inX',0],['inY',0],['inW',1200],['inH',800]]){
   const e=document.querySelector('#'+i);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}});
 await p.waitForTimeout(750);
}
async function exportOnce(p){
 const dl=p.waitForEvent('download',{timeout:20000}).catch(()=>null);
 await p.locator('#export').click();const d=await dl;
 return d?{name:d.suggestedFilename(),size:fs.statSync(await d.path()).size}:null;
}
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:EXE,args:['--no-sandbox']});
 const table={};
 // ---- A/B：4 类原图 × 3 版，全图原尺寸导出 ----
 for(const v of VERS){
  const {c,p,errs}=await open(b,v.p);table[v.l]=[];
  for(const f of FILES){
   await loadFull(p,f);
   const src=fs.statSync(FIX+'/'+f).size;
   const out=await exportOnce(p);
   await p.waitForTimeout(950);   // 等 finally 的 scheduleEstimate 收敛
   const ui=await p.evaluate(()=>({q:document.querySelector('#qHint').textContent,
     est:document.querySelector('#estimate').textContent,res:document.querySelector('#resultMeta').textContent}));
   table[v.l].push({f,src,out,mult:out?+(out.size/src).toFixed(2):null,ui});
   ok(`A/B ${v.l} ${f} 有下载`,!!out,out?out.name:'无');
  }
  ok(`A/B ${v.l} 零报错`,errs.length===0,errs.join('|'));
  await c.close();
 }
 for(const f of FILES){
  const i=FILES.indexOf(f);const src=fs.statSync(FIX+'/'+f).size;
  ok('C1 基线 '+f+' 体积放大（问题复现）',table['基线'][i].mult>1.2,table['基线'][i].mult+'×');
  ok('C1 补丁版 '+f+' 原字节',table['补丁版'][i].out.size===src,table['补丁版'][i].mult+'×');
  ok('C1 机制版 '+f+' 原字节',table['机制版'][i].out.size===src,table['机制版'][i].mult+'×');
 }
 ok('C2 机制版 全图结果卡声明「原样透传」',table['机制版'].every(x=>x.ui.res.includes('原样透传')));
 ok('C2 机制版 透传显式声明元数据保留',table['机制版'].every(x=>x.ui.res.includes('元数据全部保留')));
 ok('C2 机制版 预估声明「未重新编码」',table['机制版'].every(x=>x.ui.est.includes('未重新编码')));
 ok('C2 机制版 质量文案不冒充原图质量',table['机制版'].every(x=>!x.ui.q.includes('按原图质量输出')));
 ok('C2 基线/补丁版 无代价声明',[...table['基线'],...table['补丁版']].every(x=>!(x.ui.res+x.ui.est).includes('重新编码')));
 // ---- C3 非全图重编码路径带代价行 ----
 {
  const {c,p}=await open(b,PROD);await loadFull(p,FILES[0]);
  await p.evaluate(()=>{for(const [i,v] of [['inX',10],['inY',10],['inW',600],['inH',400]]){
    const e=document.querySelector('#'+i);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}});
  await p.waitForTimeout(650);
  const out=await exportOnce(p);
  const ui=await p.evaluate(()=>({res:document.querySelector('#resultMeta').textContent,
    cost:!!document.querySelector('#costLine'),intent:window.__lastIntent}));
  ok('C3 机制版 非全图走重编码',!!out&&ui.intent&&ui.intent.mode==='re-encode',JSON.stringify(ui.intent));
  ok('C3 机制版 重编码显示代价行',ui.cost&&ui.res.includes('重新编码')&&ui.res.includes('元数据'),ui.res.slice(0,140));
  await c.close();
 }
 // ---- C4 新增入口考验：1/3/5/10 个未来入口，只写业务语义 ----
 for(const N of [1,3,5,10]){
  for(const v of VERS){
   const {c,p}=await open(b,v.p);await loadFull(p,FILES[0]);
   const r=await p.evaluate(N=>{for(let i=0;i<N;i++)window.__futureEntry('future-kind-'+i);
     return {declared:window.__declared,silent:window.__silentReencode};},N);
   const mech=v.l==='机制版';
   ok(`C4 新增入口 ${N} 个 · ${v.l} 声明=${mech?N:0} 静默重编码=${mech?0:N}`,
      r.declared===(mech?N:0)&&r.silent===(mech?0:N),JSON.stringify(r));
   await c.close();
  }
 }
 // ---- C5 变异：从当前产品动态生成 5 个变异体 ----
 const src=fs.readFileSync(PROD,'utf8');
 const MUT={
  M1:["if(clean) return {mode:'pass-through',costs:[]};","if(true) return {mode:'pass-through',costs:[]};"],
  M2:["if(clean) return {mode:'pass-through',costs:[]};","if(false) return {mode:'pass-through',costs:[]};"],
  M3:["const c=['RE_ENCODE','METADATA'];","const c=[];"],
  M4:["window.__exportVia = function(){ const it=OutputContract.resolve(OutputContract.snapshot()); OutputContract.record(it); return it; };",
      "window.__exportVia = function(){ window.__silentReencode++; return {mode:'re-encode',costs:[]}; };"],
  M5:["hint:lossy ? '重新编码 · 估算 q≈'","hint:lossy ? '按原图质量输出 q≈'"]
 };
 const MD=path.join(os.tmpdir(),'intent_mutants');fs.mkdirSync(MD,{recursive:true});
 for(const [m,[a,c]] of Object.entries(MUT)){
  if(!src.includes(a)){ok('C5 变异 '+m+' 目标串存在（防假证据）',false,a.slice(0,50));continue;}
  ok('C5 变异 '+m+' 目标串存在（防假证据）',true);
  const f=path.join(MD,m+'.html');fs.writeFileSync(f,src.replace(a,c));
  const {c:ctx,p}=await open(b,f);await loadFull(p,FILES[0]);
  if(m!=='M2'){
   await p.evaluate(()=>{for(const [i,v] of [['inX',10],['inY',10],['inW',600],['inH',400]]){
     const e=document.querySelector('#'+i);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}});
   await p.waitForTimeout(450);
  }
  const out=await exportOnce(p);
  const ui=await p.evaluate(()=>({res:document.querySelector('#resultMeta').textContent,
    q:document.querySelector('#qHint').textContent}));
  const declared=await p.evaluate(()=>{for(let i=0;i<3;i++)window.__futureEntry('k'+i);return window.__declared;});
  let killed=false;
  if(m==='M1') killed=!!(out&&out.size===fs.statSync(FIX+'/'+FILES[0]).size); // 裁切后仍透传原字节
  if(m==='M2') killed=!!(out&&out.size>fs.statSync(FIX+'/'+FILES[0]).size);  // 全图仍暴涨
  if(m==='M3') killed=!ui.res.includes('元数据');                            // costs 恒空
  if(m==='M4') killed=declared<3;                                            // 绕过单一出口
  if(m==='M5') killed=!ui.q.includes('重新编码');                             // 旧文案回流
  ok('C5 变异 '+m+' 被矩阵杀死',killed,JSON.stringify({out:out&&out.size,res:ui.res.slice(0,70),declared}));
  await ctx.close();
 }
 await b.close();
 console.log('\n==== 体积倍率台账 ====');
 for(const v of VERS)console.log(v.l.padEnd(6),table[v.l].map(x=>x.f+'='+x.mult+'×').join('  '));
 console.log('\n==== 声明文案台账 ====');
 for(const v of VERS)console.log(v.l,JSON.stringify(table[v.l][0].ui.q),'|',
   JSON.stringify(table[v.l][0].ui.est.slice(0,60)),'|',JSON.stringify(table[v.l][0].ui.res.slice(0,70)));
 for(const r of R)if(!r.p)console.log('FAIL  '+r.n+'  | '+r.d);
 const pass=R.filter(x=>x.p).length;
 console.log(`\n==== 输出意图契约 A/B/C : ${pass}/${R.length} PASS ====`);
 fs.writeFileSync(FIX+'/output_contract.json',JSON.stringify(R,null,2));
 process.exit(pass===R.length?0:1);
})().catch(e=>{console.error('FATAL',e);process.exit(1)});
