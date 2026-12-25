/* 显示缩放 + 进度条无框：专项验证 */
const { chromium } = require('playwright');
const fs=require('fs'), path=require('path'), os=require('os');
const EXE = (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH))
  ? process.env.CHROMIUM_PATH : (fs.existsSync('/usr/local/bin/chromium') ? '/usr/local/bin/chromium' : undefined);
const ROOT=path.resolve(__dirname,'..');
const DIR=path.join(ROOT,'tests/fixtures');
const FILE=process.env.PRODUCT||path.join(ROOT,'apps/previewer/本地预览器.html');
const URL='file://'+FILE;
const PAGF=DIR+'/like.pag', WIDE=DIR+'/wide_2130x474.png';
const IMG=path.join(ROOT,'tests/fixtures/alpha.png');
const J={name:'anim.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({v:'5.12.2',fr:30,ip:0,op:60,w:200,h:200,assets:[],layers:[{ddd:0,ind:1,ty:4,nm:'r',sr:1,ks:{o:{a:0,k:100},r:{a:0,k:0},p:{a:0,k:[100,100,0]},a:{a:0,k:[0,0,0]},s:{a:0,k:[100,100,100]}},ao:0,shapes:[],ip:0,op:60,st:0,bm:0}]}))};
const R=[];const ok=(n,c,d='')=>{R.push({n,p:!!c,d:String(d)});console.log((c?'PASS  ':'FAIL  ')+n+(d?'  | '+d:''))};
const geom=p=>p.evaluate(()=>{const el=document.querySelector('#stage canvas, #stage svg'),st=document.getElementById('stage');
 const r=el.getBoundingClientRect(),s=st.getBoundingClientRect(),f=document.getElementById('frameRow');
 return {tag:el.tagName,attr:[el.width||0,el.height||0],base:[+(el.getAttribute('width'))||el.width||0,+(el.getAttribute('height'))||el.height||0],
  css:[Math.round(r.width),Math.round(r.height)],stage:[Math.round(s.width),Math.round(s.height)],
  ratio:+(r.width/r.height).toFixed(3),zoom:Cap.zoomNow(),frameRowHidden:f.hidden,
  rngDisabled:document.getElementById('rngFrame').disabled,
  trackBg:getComputedStyle(document.getElementById('rngFrame')).backgroundColor,
  appearance:getComputedStyle(document.getElementById('rngFrame')).appearance,
  scroll:[st.scrollWidth,st.clientWidth,st.scrollHeight,st.clientHeight],
  docOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth};});
const setZoom=(p,v)=>p.evaluate(v=>{const s=document.getElementById('selZoom');s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}));},v);
(async()=>{const b=await chromium.launch({headless:true,executablePath:EXE,args:['--no-sandbox']});
const open=async()=>{const c=await b.newContext({viewport:{width:1280,height:820}});const p=await c.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto(URL);await p.waitForTimeout(1100);return {c,p,errs}};

/* 1. 默认自适应：三格式 */
console.log('\n==== 1. 默认自适应 ====');
for(const [k,f] of [['json',J],['image',IMG],['pag',PAGF],['wide',WIDE]]){
 const {c,p,errs}=await open();await p.locator('#fileInput').setInputFiles(f);await p.waitForTimeout(850);
 const g=await geom(p);console.log(` ${k}:`,JSON.stringify(g));
 /* svg 载体由 lottie-web 设 100% 铺满，内容靠 preserveAspectRatio 等比居中；
    canvas 载体尺寸即内容尺寸。两者判据不同，不是放宽断言。 */
 const fitOK = g.tag==='svg'
   ? (g.css[0]===g.stage[0]&&g.css[1]===g.stage[1])
   : (g.css[0]<=g.stage[0]+1&&g.css[1]<=g.stage[1]+1&&Math.abs(g.ratio-g.base[0]/g.base[1])<0.02);
 ok(`Z1-${k} 默认 zoom=adapt 且按载体语义 contain`,g.zoom==='adapt'&&fitOK,JSON.stringify(g));
 if(k==='image')ok('Z2 静态图片隐藏进度条整行（无框）',g.frameRowHidden===true&&g.rngDisabled===true,JSON.stringify({h:g.frameRowHidden,d:g.rngDisabled}));
 if(k==='pag')ok('Z3 有帧动画显示进度条且轨道无槽框',g.frameRowHidden===false&&g.appearance==='none'&&g.trackBg==='rgba(0, 0, 0, 0)',JSON.stringify({h:g.frameRowHidden,a:g.appearance,bg:g.trackBg}));
 await c.close();}

/* 2. 百分比缩放矩阵：三格式 × 8 档 */
console.log('\n==== 2. 百分比缩放 ====');
const levels=['0.5','0.75','1','1.25','1.5','2','3','4'];
const results={};
for(const [k,f] of [['json',J],['image',IMG],['pag',PAGF]]){
 const {c,p,errs}=await open();await p.locator('#fileInput').setInputFiles(f);await p.waitForTimeout(850);
 const rows=[];for(const z of levels){await setZoom(p,z);await p.waitForTimeout(40);
  const g=await geom(p);rows.push({z,css:g.css,want:[Math.round(g.base[0]*+z),Math.round(g.base[1]*+z)],ratio:g.ratio,scroll:g.scroll});}
 results[k]={rows,errs:errs.length};console.log(` ${k}:`,JSON.stringify(rows));
 ok(`Z4-${k} 8 档尺寸 = 基准 × 倍率，比例恒定`,
  rows.every(r=>r.css[0]===r.want[0]&&r.css[1]===r.want[1]),JSON.stringify(rows.filter(r=>r.css[0]!==r.want[0]||r.css[1]!==r.want[1])));
 // 回到自适应
 await setZoom(p,'adapt');await p.waitForTimeout(40);
 const back=await geom(p);
 ok(`Z5-${k} 切回自适应恢复 contain`,back.css[0]<=back.stage[0]+1&&back.css[1]<=back.stage[1]+1,JSON.stringify(back));
 await c.close();}
ok('Z6 三格式全程零报错',Object.values(results).every(r=>r.errs===0),JSON.stringify(Object.fromEntries(Object.entries(results).map(([k,v])=>[k,v.errs]))));

/* 3. 放大后不裁切、可滚动查看且不影响会话 */
console.log('\n==== 3. 放大与会话 ====');
{const {c,p,errs}=await open();await p.locator('#fileInput').setInputFiles(PAGF);await p.waitForTimeout(700);
 await setZoom(p,'4');await p.waitForTimeout(100);
 const g=await geom(p);console.log(' 400%:',JSON.stringify(g));
 ok('Z7 400% 放大尺寸正确且舞台可滚动不裁切',
  g.css[0]===244*4&&g.css[1]===244*4&&g.scroll[2]>g.scroll[3]&&g.docOverflow===false,
  JSON.stringify({css:g.css,scroll:g.scroll}));
 const before=await p.evaluate(()=>({epoch:Cap.tickEpoch(),frame:Cap.frame(),rng:+document.getElementById('rngFrame').value}));
 const sam=[];for(let i=0;i<3;i++){await p.waitForTimeout(160);sam.push(await p.evaluate(()=>({f:Cap.frame(),r:+document.getElementById('rngFrame').value})));}
 console.log(' 放大后播放:',JSON.stringify(sam));
 ok('Z8 缩放不换代、播放与进度条跟随不中断',
  sam.every(s=>s.r===s.f)&&sam.some(s=>s.f>0)&&errs.length===0,JSON.stringify({sam,errs}));
 await c.close();}

/* 4. 会话内缩放持久：切文件后仍应用当前 zoom */
console.log('\n==== 4. 跨文件继承 ====');
{const {c,p}=await open();await p.locator('#fileInput').setInputFiles(PAGF);await p.waitForTimeout(700);
 await setZoom(p,'2');await p.waitForTimeout(60);
 await p.locator('#fileInput').setInputFiles(IMG);await p.waitForTimeout(800);
 const g=await geom(p);console.log(' 切到图片:',JSON.stringify(g));
 ok('Z9 新文件自动继承当前 zoom（syncView 唯一同步面）',g.zoom==='2'&&g.css[0]===600*2&&g.css[1]===400*2,JSON.stringify(g));
 ok('Z10 切到静态图片后进度条仍隐藏',g.frameRowHidden===true,JSON.stringify(g.frameRowHidden));
 await c.close();}

/* 5. 变异：显示缩放契约 4/4 */
console.log('\n==== 5. 变异 ====');
const src=fs.readFileSync(FILE,'utf8');
const muts=[
 ['V1 百分比按舞台尺寸而非内容尺寸',s=>s.replace("Math.round(bw * parseFloat(s.zoom)) + 'px'","Math.round(stageEl.clientWidth * parseFloat(s.zoom)) + 'px'")],
 ['V2 无时间轴不隐藏进度条',s=>s.replace("$('frameRow').hidden = !n;","$('frameRow').hidden = false;")],
 ['V3 缩放换代（破坏会话所有权）',s=>s.replace("  function setZoom(v) { transition('zoom/set', { value: v }); project('fit'); }","  function setZoom(v) { transition('zoom/set', { value: v }); newSession(); project('fit'); }")],
 ['V4 恢复原生槽框',s=>s.replace("#rngFrame { appearance: none; -webkit-appearance: none;","#rngFrame { appearance: auto; -webkit-appearance: auto;")]
];
const profile=async url=>{const c=await b.newContext({viewport:{width:1280,height:820}});const p=await c.newPage();
 await p.goto(url);await p.waitForTimeout(1100);
 await p.locator('#fileInput').setInputFiles(PAGF);await p.waitForTimeout(700);
 await setZoom(p,'2');await p.waitForTimeout(60);const a=await geom(p);
 await p.locator('#fileInput').setInputFiles(IMG);await p.waitForTimeout(750);const z=await geom(p);
 const f=await p.evaluate(()=>({hidden:document.getElementById('frameRow').hidden,epoch:Cap.tickEpoch()}));
 await c.close();return {pag2:a.css,img2:z.css,imgHidden:z.frameRowHidden,appearance:a.appearance,epoch:f.epoch};};
const base=await profile(URL);console.log(' 基准:',JSON.stringify(base));
let killed=0;
for(const [n,fn] of muts){const txt=fn(src);const ch=txt!==src;
 if(!ch){console.log('FAIL  注入未生效（目标字符串已漂移）: '+n);process.exit(2);}
 fs.writeFileSync(path.join(os.tmpdir(),'mut_disp_'+n.slice(0,2)+'.html'),txt);const g=await profile('file://'+path.join(os.tmpdir(),'mut_disp_'+n.slice(0,2)+'.html'));
 const diff=Object.keys(base).filter(k=>JSON.stringify(base[k])!==JSON.stringify(g[k]));
 if(diff.length)killed++;
 console.log(` ${n}: ${diff.length?'KILLED':'SURVIVED'} ${JSON.stringify(diff)} ${JSON.stringify(g)} changed=${ch}`);}
ok('Z11 4/4 显示契约变异被杀',killed===4,`killed=${killed}`);

await b.close();const pass=R.filter(x=>x.p).length;
console.log(`\n==== 显示缩放专项 : ${pass}/${R.length} PASS ====`);
fs.writeFileSync(DIR+'/display_result.json',JSON.stringify(R,null,2));
process.exit(pass===R.length?0:1);
})().catch(e=>{console.error('FATAL',e);process.exit(1)});
