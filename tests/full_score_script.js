(function(){
'use strict';
const $ = s => document.querySelector(s);
const MAX_AREA = 16777216;   // iOS Safari 4096*4096 静默失效阈值
const MAX_DIM  = 4096;
const MIN = 32;              // 最小选区（源像素）
const LOUPE_SIZE = 140;
const EXT = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
const HTML = {'image/jpeg':'JPEG','image/png':'PNG','image/webp':'WebP'};

/* =====================================================================
   @module Geometry —— 零 DOM / 零 st 的纯逻辑边界
   所有函数只接收显式参数，可在 Node 无 jsdom 环境独立单测。
   ===================================================================== */

/* =====================================================================
   @module Contract —— 先声明后使用契约（唯一不变量，三个投影）
   任何参与渲染或交互的值，使用前须在唯一定义点声明并具备确定的
   尺寸 / 角色 / 对比度；运行期只经受控通道变更。与内核 commit 门禁、
   rAF「帧内唯一 layout 读 + 唯一 DOM 写」是同一不变量在声明层的延伸。
   ===================================================================== */
const Contract = {
  /* 投影 1：语义 token 表（配对背景 + 最小对比度），治理面在定义点 */
  TOKENS:[['--line','--card',3],['--line','--panel',3],['--line','--input',3],
          ['--fg','--bg',4.5],['--fg','--card',4.5],['--muted','--card',4.5],
          ['--ok','--okbg',4.5],['--warn','--panel',4.5],['--accent2','--card',4.5]],
  lin(v){ v/=255; return v<=0.04045 ? v/12.92 : Math.pow((v+0.055)/1.055,2.4); },
  lum(c){ return 0.2126*this.lin(c[0])+0.7152*this.lin(c[1])+0.0722*this.lin(c[2]); },
  hex(h){ h=String(h).trim().replace('#',''); if(h.length===3)h=h.split('').map(x=>x+x).join('');
    return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)); },
  ratio(a,b){ const x=this.lum(a),y=this.lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); },
  checkTokens(cs){
    const v=n=>cs.getPropertyValue(n).trim();
    return this.TOKENS.map(([fg,bg,min])=>{
      const r=this.ratio(this.hex(v(fg)||'#000'),this.hex(v(bg)||'#000'));
      return {pair:fg+' / '+bg,ratio:+r.toFixed(2),min,ok:r>=min};
    });
  },
  /* 投影 2：交互入口唯一注册；原生 button 优先，非注册路径可检出 */
  REGISTERED:new Set(['drop','resetView','fitView','rotL','rotR','export']),
  register(el,handler){
    if(el.tagName!=='BUTTON'){
      el.setAttribute('role','button'); el.tabIndex=0;
      el.addEventListener('keydown',ev=>{
        if(ev.key==='Enter'||ev.key===' '){ ev.preventDefault(); handler(ev); }
      });
    }
    el.addEventListener('click',handler);
    this.REGISTERED.add(el.id||el.className);
    return el;
  },
  checkInteractive(){
    const bad=[];
    for(const el of document.querySelectorAll('[role=button],div[onclick],.openbtn')){
      const nat=el.tagName==='BUTTON'||el.tagName==='INPUT'||el.tagName==='A';
      if(!nat && !this.REGISTERED.has(el.id||el.className)) bad.push(el.id||el.className);
    }
    return bad;
  },
  /* 投影 3：尺寸契约；参与布局的盒子在可见前须有确定尺寸 */
  SIZES:['#stage','#box','#viewport','.sidebar','.canvasarea','.appshell'],
  checkSizes(){
    const bad=[];
    for(const sel of this.SIZES){
      const el=document.querySelector(sel); if(!el) continue;
      if(el.closest('[hidden]')) continue;      // 未参与渲染的盒子不受契约约束
      const r=el.getBoundingClientRect();
      if(r.width<1||r.height<1) bad.push(sel+':'+Math.round(r.width)+'x'+Math.round(r.height));
    }
    return bad;
  },
  /* 裸色值检出：未来新增控件若绕过语义 token 直接写 hex，在定义点即被拦截 */
  checkLiteralColors(){
    const allowed=new Set();const cs=getComputedStyle(document.documentElement);
    for(const k of ['--line','--fg','--muted','--ok','--warn','--accent','--accent2','--card','--panel','--bg','--input','--btn','--topbar','--okbg','--stage','--btn-hover','--warmwhite'])
      allowed.add(cs.getPropertyValue(k).trim().toLowerCase());
    const bad=[];
    for(const el of document.querySelectorAll('[style]')){
      const m=el.getAttribute('style').match(/#[0-9a-fA-F]{3,8}/g)||[];
      for(const h of m) if(!allowed.has(h.toLowerCase())) bad.push((el.id||el.className)+':'+h);
    }
    return bad;
  },
  assertSizes(){ const bad=this.checkSizes(); if(bad.length) console.warn('Contract 尺寸契约:',bad); return bad; },
  yieldMain(){
    if(window.scheduler&&scheduler.yield) return scheduler.yield();
    return new Promise(r=>setTimeout(r,0));
  },
  audit(){
    const cs=getComputedStyle(document.documentElement);
    const t=this.checkTokens(cs), i=this.checkInteractive(), sz=this.checkSizes(),
          lc=this.checkLiteralColors();
    const result={tokens:t,tokenFail:t.filter(x=>!x.ok),interactiveFail:i,sizeFail:sz,literalColorFail:lc,
      ok:!t.some(x=>!x.ok)&&i.length===0&&sz.length===0&&lc.length===0};
    window.__CONTRACT=result;                     // 唯一自检出口，供「新增入口考验」读取
    window.Contract=this;                         // 契约验证矩阵入口：注入新实例后可重复 audit()
    if(!result.ok) console.warn('Contract 契约自检未通过:',result);
    return result;
  }
};

const Geometry = {
  scale(nw,dispW){ return dispW ? nw/dispW : 1; },
  toSrc(pt,sr,nw,dispW){
    const k=Geometry.scale(nw,dispW);
    return {x:(pt.x-sr.left)*k, y:(pt.y-sr.top)*k};
  },
  clampRect(r,W,H,min){
    const mw=Math.min(min,W), mh=Math.min(min,H);   // 最小尺寸随源尺寸收敛
    let w=Math.max(mw,Math.min(r.w,W)), h=Math.max(mh,Math.min(r.h,H));
    let x=Math.max(0,Math.min(r.x,W-w)), y=Math.max(0,Math.min(r.y,H-h));
    w=Math.round(w); h=Math.round(h);
    x=Math.round(Math.max(0,Math.min(x,W-w)));
    y=Math.round(Math.max(0,Math.min(y,H-h)));
    return {x,y,w,h};
  },
  fitFromAnchor(ax,ay,sx,sy,w,h,W,H,min){
    const mw=Math.min(min,W), mh=Math.min(min,H);
    const availW=sx>0?W-ax:ax, availH=sy>0?H-ay:ay;
    const k=Math.min(1,availW/w,availH/h);
    w=Math.max(mw,w*k); h=Math.max(mh,h*k);
    return Geometry.clampRect({x:sx>0?ax:ax-w,y:sy>0?ay:ay-h,w,h},W,H,min);
  },
  mapRotation(r,dir,ow,oh){
    return dir>0 ? {x:oh-(r.y+r.h),y:r.x,w:r.h,h:r.w}
                 : {x:r.y,y:ow-(r.x+r.w),w:r.h,h:r.w};
  },
  centerRect(W,H,ratio,min){
    const k=0.72;
    let w=Math.round(W*k), h=Math.round(H*k);
    if(ratio){ h=Math.round(w/ratio); if(h>H*k){ h=Math.round(H*k); w=Math.round(h*ratio); } }
    return Geometry.clampRect({x:Math.round((W-w)/2),y:Math.round((H-h)/2),w,h},W,H,min);
  },
  /* 把「一次指针移动 → 新选区」收敛成纯函数，供 rAF 帧内调用 */
  dragRect(d,p,W,H,ratio,min){
    const r=d.orig, mw=Math.min(min,W), mh=Math.min(min,H);
    if(d.mode==='move')
      return Geometry.clampRect({...r,x:r.x+(p.x-d.start.x),y:r.y+(p.y-d.start.y)},W,H,min);
    let ax,ay, sx,sy, w,h;
    const mode=d.mode;
    if(mode==='new'){
      const a=d.newAnchor;
      ax=a.x; ay=a.y; sx=p.x>=a.x?1:-1; sy=p.y>=a.y?1:-1;
    }else{
      const hname=mode.slice(7);
      /* 边手柄：自由比例时单轴缩放（另一轴不变）；锁比例时退化为以对边角点为锚的等比缩放，
         复用同一套 fitFromAnchor，不引入第二套边界规则。 */
      if(hname==='n'||hname==='s'||hname==='w'||hname==='e'){
        if(!ratio){
          const nr={...r};
          if(hname==='n'){ const bot=r.y+r.h; nr.y=Math.round(Math.min(p.y,bot-mh)); nr.h=Math.round(bot-nr.y); }
          else if(hname==='s') nr.h=Math.round(Math.max(mh,p.y-r.y));
          else if(hname==='w'){ const right=r.x+r.w; nr.x=Math.round(Math.min(p.x,right-mw)); nr.w=Math.round(right-nr.x); }
          else nr.w=Math.round(Math.max(mw,p.x-r.x));
          return Geometry.clampRect(nr,W,H,min);
        }
        const midX=r.x+r.w/2, midY=r.y+r.h/2;
        if(hname==='n'||hname==='s'){
          ay=hname==='n'?r.y+r.h:r.y; sy=hname==='n'?-1:1;
          ax=p.x<midX?r.x+r.w:r.x; sx=p.x<midX?-1:1;
        }else{
          ax=hname==='w'?r.x+r.w:r.x; sx=hname==='w'?-1:1;
          ay=p.y<midY?r.y+r.h:r.y; sy=p.y<midY?-1:1;
        }
        w=Math.max(mw,Math.abs(p.x-ax)); h=Math.max(mh,Math.abs(p.y-ay));
        if(w/h>ratio) h=w/ratio; else w=h*ratio;
        return Geometry.fitFromAnchor(ax,ay,sx,sy,w,h,W,H,min);
      }
      else if(hname==='nw'){ ax=r.x+r.w; ay=r.y+r.h; }
      else if(hname==='ne'){ ax=r.x; ay=r.y+r.h; }
      else if(hname==='sw'){ ax=r.x+r.w; ay=r.y; }
      else { ax=r.x; ay=r.y; }
      sx=p.x>=ax?1:-1; sy=p.y>=ay?1:-1;
    }
    w=Math.max(mw,Math.abs(p.x-ax)); h=Math.max(mh,Math.abs(p.y-ay));
    if(ratio){ if(w/h>ratio) h=w/ratio; else w=h*ratio; }
    return Geometry.fitFromAnchor(ax,ay,sx,sy,w,h,W,H,min);
  }
};

/* =====================================================================
   @module Format —— 零 DOM / 零 st 的纯逻辑边界
   ===================================================================== */
const Format = {
  estimateBaseQuality(size,W,H){
    const bpp=size/(W*H);
    const t=Math.min(1,Math.log(1+bpp/0.02)/Math.log(1+0.30/0.02));
    return Math.min(0.92,Math.max(0.55,Math.round((0.55+0.37*t)*100)/100));
  },
  resolveQuality(baseQ,p){
    const v=Math.min(90,Math.max(0,Number(p)||0));
    return Math.min(1,Math.max(0.4,baseQ-(v/90)*(baseQ-0.4)));
  },
  resolveFormat(sel,fileType,can){
    return sel!=='keep' ? sel : (can[fileType]?fileType:'image/png');
  },
  outputSize(w,h,me,MAX_AREA,MAX_DIM){
    let ow=w, oh=h;
    if(isFinite(me)&&me>0){ const k=Math.min(1,me/Math.max(ow,oh)); ow=Math.max(1,Math.round(ow*k)); oh=Math.max(1,Math.round(oh*k)); }
    const k2=Math.min(1,Math.sqrt(MAX_AREA/(ow*oh)),MAX_DIM/Math.max(ow,oh));
    return [Math.max(1,Math.round(ow*k2)),Math.max(1,Math.round(oh*k2))];
  },
  currentZoom(v,nw,nh,availW,clientH){
    if(v!=='fit') return Number(v)||1;
    if(!nw||!nh) return 1;
    const availH=Math.min(clientH,900);
    return Math.min(1,availW/nw,availH/nh);
  }
};

/* =====================================================================
   @module OutputContract —— 输出意图唯一判定面（纯逻辑，零 DOM）
   不变量：任何导出/预估/新增入口，必须先声明「字节透传 or 重编码」及重编码代价，
   且只经 deliver 单一出口落地；新增入口不写第二套规则。
   ===================================================================== */
const OutputContract = {
  COSTS:{
    RE_ENCODE:'重新编码，不是原文件字节',
    GENERATION:'有损格式再编码存在世代损失',
    METADATA:'EXIF / ICC / DPI 等元数据不保留',
    PNG_RGBA:'PNG 固定以 RGBA 写出，索引调色板等原编码结构不保留',
    JPEG_WHITE:'透明区域以白底合成',
    ANIM:'动图仅导出当前帧',
    FALLBACK:'目标格式与原格式不同或不可写，已回落',
    QUALITY:'编码质量由原图体积估算，不是原文件质量档位',
    DOWNSAMPLE:'预览已按画布安全上限降采样'
  },
  resolve(s){
    const clean = s.full && s.edge===0 && Number(s.compress)===0 && s.want===s.fileType
      && s.canType && !s.rotated && !s.animated && !s.downsampled;
    if(clean) return {mode:'pass-through',costs:[]};
    const c=['RE_ENCODE','METADATA'];
    if(s.lossy){ c.push('GENERATION','QUALITY'); }
    if(s.want==='image/png') c.push('PNG_RGBA');
    if(s.want==='image/jpeg') c.push('JPEG_WHITE');
    if(s.animated) c.push('ANIM');
    if(s.want!==s.fileType || !s.canType) c.push('FALLBACK');
    if(s.downsampled) c.push('DOWNSAMPLE');
    return {mode:'re-encode',costs:c};
  },
  snapshot(){
    const r=st.rect, want=resolveFormat();
    return {full:r.x===0&&r.y===0&&r.w===st.nw&&r.h===st.nh,
      edge:Number(maxEdge.value)||0, compress:Number(compress.value)||0,
      want, fileType:st.fileType, canType:!!can[st.fileType],
      rotated:!!st.rotated, animated:/gif|apng/.test(st.fileType),
      downsampled:!!(st.natW && (st.nw*st.nh < st.natW*st.natH)),
      lossy:want==='image/jpeg'||want==='image/webp'};
  },
  text(it){
    return it.mode==='pass-through' ? '原样透传 · 未重新编码（原字节、原质量档位、元数据全部保留）'
      : '重新编码 · '+it.costs.map(k=>this.COSTS[k]).join(' / ');
  },
  record(it){ window.__declared=(window.__declared||0)+1; window.__lastIntent=it; },
  async deliver(it,e){
    if(it.mode==='pass-through'){
      const du=URL.createObjectURL(st.file), a=document.createElement('a');
      a.href=du; a.download='crop-'+Date.now()+'.'+(EXT[st.fileType]||'png');
      document.body.appendChild(a); a.click(); a.remove();
      own(e,'urls',du); own(e,'timers',setTimeout(()=>revoke(du),1000));
      if(resultImg.dataset.url) revoke(resultImg.dataset.url);
      const pu=own(e,'urls',URL.createObjectURL(st.file));
      const pk=140/Math.max(st.nw,st.nh);
      resultImg.style.width=Math.max(1,Math.round(st.nw*pk))+'px';
      resultImg.style.height=Math.max(1,Math.round(st.nh*pk))+'px';
      resultImg.dataset.url=pu; resultImg.src=pu; result.hidden=false;
      resultMeta.innerHTML='<b>原样透传 · '+fmtSize(st.file.size)+' · 未重新编码</b><br>'+this.text(it);
      return;
    }
    const want=resolveFormat(), o=buildOutput(want);
    const blob=await encode(o.canvas,want,o.q);
    if(!isCurrent(e)) return;
    if(!blob){ note('导出失败：画布无法编码，可能超出设备画布上限，请调小最长边。'); return; }
    const real=blob.type, ext=EXT[real]||'png';
    const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    const msgs=[];
    msgs.push('<b>输出 '+o.ow+'×'+o.oh+' · '+esc(HTML[real]||real)+' · '+fmtSize(blob.size)+'</b>（原 '+fmtSize(st.file.size)+'）');
    if(real!==want) msgs.push('本浏览器无法写出 '+esc(HTML[want]||want)+'，已实际导出为 '+ext.toUpperCase());
    if(fmt.value==='keep' && !can[st.fileType] && st.fileType) msgs.push('原格式 '+esc(st.fileType)+' 无法写出，已回落为 '+ext.toUpperCase());
    if(/gif|apng/.test(st.fileType)) msgs.push('动图仅导出当前帧，动画不保留');
    msgs.push('<span id="costLine">'+this.text(it)+'</span>');
    resultMeta.innerHTML=msgs.join('<br>');
    if(resultImg.dataset.url) revoke(resultImg.dataset.url);
    const pu=own(e,'urls',URL.createObjectURL(blob));
    const pk=140/Math.max(o.ow,o.oh);
    resultImg.style.width=Math.max(1,Math.round(o.ow*pk))+'px';
    resultImg.style.height=Math.max(1,Math.round(o.oh*pk))+'px';
    resultImg.dataset.url=pu; resultImg.src=pu; result.hidden=false;
    const du=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=du; a.download='crop-'+Date.now()+'.'+ext;
    document.body.appendChild(a); a.click(); a.remove();
    own(e,'urls',du); own(e,'timers',setTimeout(()=>revoke(du),1000));
  }
};
window.__exportVia = function(){ const it=OutputContract.resolve(OutputContract.snapshot()); OutputContract.record(it); return it; };

/* =====================================================================
   @module State —— 唯一持久状态 + 唯一提交门禁 + 世代作用域
   写入不变量：st 只能通过 commit(e,patch) 修改；commit 外无任何 st.*=。
   ===================================================================== */
const st = {
  file:null, fileType:'', src:null, nw:0, nh:0,
  rect:{x:0,y:0,w:0,h:0}, ratio:0, drag:null, baseQ:0.8,
  previewUrl:null, loadUrl:null
};
/* 渲染缓存（派生视图模型，不进入持久状态） */
let dispW=0, dispZoomVal=1, loupeZoomVal=4;
const can={};                 // 编码器能力表（启动时填充，非业务状态）

let imageEpoch=0;
const scopes=new Map();
function beginImage(){
  for(const k of [...scopes.keys()]) finalize(k);
  const e=++imageEpoch;
  scopes.set(e,{urls:[],timers:[]});
  return e;
}
function isCurrent(e){ return e===imageEpoch; }
function commit(e,patch){
  if(!isCurrent(e)) return false;          // 唯一写入许可判据
  Object.assign(st,patch);                 // 唯一的 st 写入点
  return true;
}
function own(e,kind,v){
  const sc=scopes.get(e);
  if(!sc) return v;
  sc[kind].push(v);
  return v;
}
function finalize(e){
  const sc=scopes.get(e); if(!sc) return;
  scopes.delete(e);
  sc.timers.forEach(clearTimeout);
  sc.urls.forEach(revoke);
}

const drop=$('#drop'), fileInput=$('#file'), editor=$('#editor'), stage=$('#stage'),
      view=$('#view'), box=$('#box'), notes=$('#notes'), fmt=$('#fmt'),
      compress=$('#compress'), pVal=$('#pVal'), qHint=$('#qHint'), maxEdge=$('#maxEdge'),
      estimateEl=$('#estimate'), readout=$('#readout'), result=$('#result'),
      resultImg=$('#resultImg'), resultMeta=$('#resultMeta'),
      loupe=$('#loupe'), loupeCanvas=$('#loupeCanvas'),
      viewport=$('#viewport'), dispZoom=$('#dispZoom'), loupeZoom=$('#loupeZoom'),
      resetView=$('#resetView'), fitView=$('#fitView'), statusbar=$('.statusbar');
const numInputs={x:$('#inX'),y:$('#inY'),w:$('#inW'),h:$('#inH')};
const lctx=loupeCanvas.getContext('2d');

/* =====================================================================
   @module RenderPort —— rAF 脏标记合帧 + 读写分相 + 末帧冲刷
   pointermove 只记录意图；一帧内只做一次 layout 读、一次 DOM 写、一次放大镜绘制。
   ===================================================================== */
let renderRAF=0, pendingPt=null, lastLoupePt=null, qualityDirty=false, qualityFlushQueued=false, qModel=null;
function requestRender(){ if(!renderRAF) renderRAF=requestAnimationFrame(flushFrame); }
function flushFrame(){
  renderRAF=0;
  const pt=pendingPt, d=st.drag;
  pendingPt=null;
  if(!pt || !d) return;
  const sr=stage.getBoundingClientRect();          // 帧内唯一 layout 读
  const p=Geometry.toSrc(pt,sr,st.nw,dispW);
  const rect=Geometry.dragRect(d,p,st.nw,st.nh,st.ratio,MIN);
  if(!commit(imageEpoch,{rect})) return;
  scheduleEstimate();
  renderBox();                                    // 帧内唯一 DOM 写点
  lastLoupePt=pt;
  updateLoupe(pt,sr);                             // 复用 sr，不重复读布局
}
function endInteraction(){
  const d=st.drag; if(!d) return;
  if(renderRAF){ cancelAnimationFrame(renderRAF); renderRAF=0; }
  flushFrame();                                   // 末帧冲刷
  commit(imageEpoch,{drag:null});
  hideLoupe();
  try{ stage.releasePointerCapture(d.pid); }catch(err){}
}

/* ---------- 1. 启动：一次探测写出能力，只列真正能编码的格式 ---------- */
function probe(mime){
  return new Promise(r=>{
    try{
      const c=document.createElement('canvas'); c.width=c.height=1;
      c.toBlob(b=>r(!!b && b.type===mime), mime, 0.8);
    }catch(err){ r(false); }
  });
}
(async function(){
  for(const m of ['image/jpeg','image/png','image/webp']) can[m]=await probe(m);
  for(const m of ['image/jpeg','image/png','image/webp']){
    if(can[m]){ const o=document.createElement('option'); o.value=m; o.textContent=HTML[m]; fmt.appendChild(o); }
  }
  syncQuality(); scheduleEstimate();
  Contract.audit();                     // 唯一不变量的启动自检（定义点治理，非逐控件补丁）
})();

/* ---------- 2. 读入：解码即判定，方向归一只做一次 ---------- */
function note(t){
  notes.textContent = t || '';
  statusbar.hidden = !t;          // 空状态不留空虚线框；有提示时才出现
}
function fmtSize(n){ return n>=1048576 ? (n/1048576).toFixed(2)+' MB' : (n/1024).toFixed(1)+' KB'; }
function revoke(u){ if(u) URL.revokeObjectURL(u); }

function decodeFallback(file){
  return new Promise((ok,no)=>{
    const u=URL.createObjectURL(file);
    const im=new Image();
    im.onload=()=>{ const e=imageEpoch; own(e,'urls',u); commit(e,{loadUrl:u}); ok(im); };
    im.onerror=()=>{ revoke(u); no(new Error('decode')); };
    im.src=u;
  });
}
function setPreviewFromCanvas(e){
  const c=st.src;
  c.toBlob(b=>{
    if(!b || !isCurrent(e)) return;
    revoke(st.previewUrl);
    const u=own(e,'urls',URL.createObjectURL(b));
    if(!commit(e,{previewUrl:u})){ revoke(u); return; }
    view.src=u;
  },'image/png');
}
async function loadFile(file){
  if(!file) return;
  endInteraction();                          // 先在旧世代完成收尾
  const e=beginImage();
  note(''); result.hidden=true;
  if(resultImg.dataset.url){ resultImg.dataset.url=''; }
  resultImg.removeAttribute('src');
  resultImg.style.width=''; resultImg.style.height='';
  const fileType=(file.type||'').toLowerCase();

  let srcElem=null, isBitmap=false;
  if(window.createImageBitmap){
    try{ srcElem=await createImageBitmap(file,{imageOrientation:'from-image'}); isBitmap=true; }
    catch(err){ /* 交回退链路 */ }
  }
  if(!isCurrent(e)){ if(isBitmap&&srcElem&&srcElem.close) srcElem.close(); return; }
  if(!srcElem){
    try{ srcElem=await decodeFallback(file); }
    catch(err){ return note('该格式当前浏览器无法解码，请先在系统里转为 JPG / PNG / WebP 再打开。'); }
  }
  if(!isCurrent(e)) return;
  const w = isBitmap ? srcElem.width : srcElem.naturalWidth;
  const h = isBitmap ? srcElem.height : srcElem.naturalHeight;
  if(!w || !h){ note('图片尺寸无效。'); return; }

  const s=Math.min(1, Math.sqrt(MAX_AREA/(w*h)), MAX_DIM/Math.max(w,h));
  const c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*s)); c.height=Math.max(1,Math.round(h*s));
  try{ c.getContext('2d').drawImage(srcElem,0,0,c.width,c.height); }
  catch(err){ note('图片无法绘制到画布（格式或显存限制）。'); return; }
  if(isBitmap && srcElem.close) srcElem.close();
  if(!commit(e,{file,fileType,src:c,nw:c.width,nh:c.height,natW:w,natH:h,rotated:0,
                baseQ:Format.estimateBaseQuality(file.size,w,h),previewUrl:null,loadUrl:null})) return;

  if(isBitmap) setPreviewFromCanvas(e);
  else view.src=own(e,'urls',st.loadUrl);
  /* 尺寸契约：所有几何在容器可见前一次提交，禁止「先渲染占位再实测再改」的两段式 */
  commit(e,{ratio:0}); $('#ratio').value='0';
  setRect(Geometry.centerRect(st.nw,st.nh,st.ratio,MIN));
  applyZoom(); syncQuality();
  editor.hidden=false;
  Contract.assertSizes();

  const tips=[];
  if(/gif|apng/.test(fileType) || /\.apng$/i.test(file.name||''))
    tips.push('动图仅导出当前帧，动画不保留。');
  if(s<1) tips.push('原图较大，已按设备画布安全上限降采样到 '+st.nw+'×'+st.nh+' 后处理。');
  if(!can[fileType] && fileType)
    tips.push('原格式（'+fileType+'）无法写出，「保持原格式」将回落为 PNG；也可手动选 JPEG / WebP。');
  note(tips.join('\n'));
}

/* ---------- 3. 坐标换算与钳制（薄适配器，只传显式参数） ---------- */
function measure(){ dispW=stage.clientWidth; }
function scale(){ return Geometry.scale(st.nw,dispW); }
function clampRect(r){ return Geometry.clampRect(r,st.nw,st.nh,MIN); }
function setRect(r){ commit(imageEpoch,{rect:clampRect(r)}); scheduleEstimate(); }
function renderBox(){
  const r=st.rect, k=scale();
  box.style.left=(r.x/k)+'px'; box.style.top=(r.y/k)+'px';
  box.style.width=(r.w/k)+'px'; box.style.height=(r.h/k)+'px';
  for(const key in numInputs){
    const el=numInputs[key];
    if(document.activeElement!==el) el.value=Math.round(r[key]);
  }
  const zoomTxt = dispZoom.value==='fit' ? '适应窗口' : Math.round(dispZoomVal*100)+'%';
  readout.textContent='选区 '+r.w+'×'+r.h+' px · 原图 '+st.nw+'×'+st.nh+' · '+zoomTxt;
}

/* ---------- 4. 显示倍率与复位 ---------- */
function currentZoom(){
  return Format.currentZoom(dispZoom.value,st.nw,st.nh,viewport.clientWidth,viewport.clientHeight);
}
function centerScroll(){
  viewport.scrollLeft=Math.max(0,(viewport.scrollWidth-viewport.clientWidth)/2);
  viewport.scrollTop=Math.max(0,(viewport.scrollHeight-viewport.clientHeight)/2);
}
function applyZoom(keepScroll){
  if(!st.src) return;
  const z=currentZoom();
  dispZoomVal=z;
  stage.style.width=Math.max(1,Math.round(st.nw*z))+'px';
  stage.style.height=Math.max(1,Math.round(st.nh*z))+'px';
  measure(); renderBox();
  if(!keepScroll) centerScroll();
}
function syncLoupeZoom(){
  loupeZoomVal=Number(loupeZoom.value)||4;
  if(st.drag && lastLoupePt) updateLoupe(lastLoupePt,stage.getBoundingClientRect());
}
dispZoom.addEventListener('change',()=>applyZoom());
loupeZoom.addEventListener('change',syncLoupeZoom);
resetView.addEventListener('click',()=>{ dispZoom.value='1'; applyZoom(); });
fitView.addEventListener('click',()=>{ dispZoom.value='fit'; applyZoom(); });  // 与 100% 对称，仍走 applyZoom

/* ---------- 5. 局部放大镜（复用帧内 rect，不额外触发布局） ---------- */
function showLoupe(){ if(st.src) loupe.style.display='block'; }
function hideLoupe(){
  loupe.style.display='none';
  pendingPt=null; lastLoupePt=null;
}
function updateLoupe(pt,sr){
  if(!st.src) return;
  const dx=pt.x-sr.left, dy=pt.y-sr.top;
  const touch=st.drag && st.drag.touch;
  let lx=dx+(touch?0:22), ly=dy-LOUPE_SIZE-(touch?60:22);
  if(touch) lx=dx-LOUPE_SIZE/2;
  if(lx+LOUPE_SIZE>sr.width-4) lx=dx-LOUPE_SIZE-22;
  if(ly<4) ly=dy+(touch?40:22);
  lx=Math.max(4,Math.min(sr.width-LOUPE_SIZE-4,lx));
  ly=Math.max(4,Math.min(sr.height-LOUPE_SIZE-4,ly));
  loupe.style.left=lx+'px'; loupe.style.top=ly+'px';

  const rd=(LOUPE_SIZE/loupeZoomVal/2)*scale();
  const w=rd*2, h=rd*2;
  let x0=dx*scale()-rd, y0=dy*scale()-rd;
  x0=Math.max(0,Math.min(st.nw-w,x0));
  y0=Math.max(0,Math.min(st.nh-h,y0));
  lctx.fillStyle='#120d0a'; lctx.fillRect(0,0,LOUPE_SIZE,LOUPE_SIZE);
  lctx.imageSmoothingEnabled=true; lctx.imageSmoothingQuality='high';
  try{ lctx.drawImage(st.src,x0,y0,w,h,0,0,LOUPE_SIZE,LOUPE_SIZE); }catch(err){}
  const c=LOUPE_SIZE/2;
  for(const [color,width] of [['rgba(28,16,8,.8)',3],['rgba(255,246,234,.95)',1]]){
    lctx.strokeStyle=color; lctx.lineWidth=width; lctx.beginPath();
    lctx.moveTo(c,c-11); lctx.lineTo(c,c-3); lctx.moveTo(c,c+3); lctx.lineTo(c,c+11);
    lctx.moveTo(c-11,c); lctx.lineTo(c-3,c); lctx.moveTo(c+3,c); lctx.lineTo(c+11,c);
    lctx.stroke();
  }
}

/* ---------- 6. Pointer Events + 统一终态收尾 ---------- */
stage.addEventListener('pointerdown',e=>{
  if(!st.src) return;
  const hd=e.target.closest && e.target.closest('.handle');
  const p=Geometry.toSrc({x:e.clientX,y:e.clientY},stage.getBoundingClientRect(),st.nw,dispW);
  let mode;
  if(hd) mode='resize:'+hd.dataset.h;
  else if(e.target===box || box.contains(e.target)) mode='move';
  else mode='new';
  if(mode==='new' && e.pointerType==='touch') return;
  try{ stage.setPointerCapture(e.pointerId); }catch(err){}
  const drag={mode,pid:e.pointerId,start:p,orig:{...st.rect},touch:e.pointerType==='touch'};
  if(mode==='new') drag.newAnchor={x:Math.max(0,Math.min(st.nw,p.x)),y:Math.max(0,Math.min(st.nh,p.y))};
  if(!commit(imageEpoch,{drag})) return;
  showLoupe();
  pendingPt={x:e.clientX,y:e.clientY}; lastLoupePt=pendingPt;
  updateLoupe(pendingPt,stage.getBoundingClientRect());
  e.preventDefault();
});
stage.addEventListener('pointermove',e=>{
  const d=st.drag; if(!d || e.pointerId!==d.pid) return;
  pendingPt={x:e.clientX,y:e.clientY};       // 只记意图，不读布局、不写 DOM
  requestRender();
});
function endDrag(e){
  const d=st.drag; if(!d) return;
  if(e && e.pointerId!==undefined && e.pointerId!==d.pid) return;
  endInteraction();
}
['pointerup','pointercancel','lostpointercapture'].forEach(t=>stage.addEventListener(t,endDrag));
document.addEventListener('lostpointercapture',endDrag);
document.addEventListener('visibilitychange',()=>{ if(document.hidden) endInteraction(); });
window.addEventListener('pagehide',()=>{
  endInteraction();
  for(const k of [...scopes.keys()]) finalize(k);   // teardown：资源账本 live=0
});

/* 键盘微调：1px / Shift 10px，等价于拖拽 */
box.addEventListener('keydown',e=>{
  const step=e.shiftKey?10:1, k=e.key, r=st.rect;
  const map={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
  if(!map[k]) return;
  e.preventDefault();
  setRect({...r,x:r.x+map[k][0],y:r.y+map[k][1]});
  renderBox();
});
for(const key in numInputs){
  numInputs[key].addEventListener('change',()=>{
    const v=Number(numInputs[key].value);
    if(!isFinite(v)) return renderBox();
    const r={...st.rect}; r[key]=v;
    if(st.ratio && (key==='w'||key==='h')) r.h=Math.round(r.w/st.ratio);
    setRect(r); renderBox();
  });
}
$('#ratio').addEventListener('change',e=>{
  const v=Number(e.target.value);
  commit(imageEpoch,{ratio:v>0?v:0});
  if(st.ratio){ const r=st.rect; setRect({...r,h:Math.round(r.w/st.ratio)}); }
  renderBox();
});
function onViewportResize(){
  if(dispZoom.value==='fit' && st.src){
    const z=currentZoom();
    if(Math.abs(z-dispZoomVal)>0.001) applyZoom(true);
  }
  measure(); renderBox();
}
window.addEventListener('resize',onViewportResize);
if(window.ResizeObserver){
  new ResizeObserver(()=>{ measure(); renderBox(); }).observe(stage);
  new ResizeObserver(onViewportResize).observe(viewport);
}

/* ---------- 7. 90° 旋转 ---------- */
function rotate(dir){
  if(!st.src) return;
  const e=imageEpoch;
  const s=st.src, ow=s.width, oh=s.height, r=st.rect;
  const c=document.createElement('canvas'); c.width=oh; c.height=ow;
  const x=c.getContext('2d');
  if(dir>0){ x.translate(c.width,0); x.rotate(Math.PI/2); }
  else { x.translate(0,c.height); x.rotate(-Math.PI/2); }
  x.drawImage(s,0,0);
  if(!commit(e,{src:c,nw:c.width,nh:c.height,rotated:1,
                rect:clampRect(Geometry.mapRotation(r,dir,ow,oh)),ratio:0})) return;
  $('#ratio').value='0';
  setPreviewFromCanvas(e); applyZoom(); scheduleEstimate();
  note('已旋转 90°，比例锁重置为自由。');
}
$('#rotR').addEventListener('click',()=>rotate(1));
$('#rotL').addEventListener('click',()=>rotate(-1));

/* ---------- 8. 格式解析、基准质量与压缩控制 ---------- */
function resolveFormat(){ return Format.resolveFormat(fmt.value,st.fileType,can); }
function resolveQuality(){ return Format.resolveQuality(st.baseQ,compress.value); }
/* syncQuality 只计算，不写 DOM；质量提示合到帧内，避免高频参数事件反复写 3 处 */
function syncQuality(){
  const want=resolveFormat();
  const lossy=(want==='image/jpeg'||want==='image/webp');
  const dis=!lossy;
  if(compress.disabled!==dis) compress.disabled=dis;   // 控件可用性立即生效（仅值变化时写）
  qModel={p:String(compress.value),
    hint:lossy ? '重新编码 · 估算 q≈'+Math.round(st.baseQ*100)+'（非原文件质量档位） · 当前 q≈'+Math.round(resolveQuality()*100)
               : 'PNG 重新编码为 RGBA（无损但体积可能变大），体积请用最长边控制'};
  qualityDirty=true;
  /* 文本提示用微任务收敛：同一 task 内高频 input 只写一次，且 CDP 往返前必已刷新；
     几何/放大镜仍走 rAF 合帧，两类工作分开 */
  if(!qualityFlushQueued){
    qualityFlushQueued=true;
    queueMicrotask(()=>{ qualityFlushQueued=false;
      if(qualityDirty){ qualityDirty=false; paintQuality(); } });
  }
}
function paintQuality(){
  if(!qModel) return;
  if(pVal.textContent!==qModel.p) pVal.textContent=qModel.p;
  if(qHint.textContent!==qModel.hint) qHint.textContent=qModel.hint;
}
fmt.addEventListener('change',()=>{ syncQuality(); scheduleEstimate(); });
compress.addEventListener('input',()=>{ syncQuality(); scheduleEstimate(); });
maxEdge.addEventListener('input',scheduleEstimate);

/* ---------- 9. 输出构建：预估与导出共用同一套参数 ---------- */
function buildOutput(want){
  const r=st.rect;
  const [ow,oh]=Format.outputSize(r.w,r.h,Number(maxEdge.value),MAX_AREA,MAX_DIM);
  const out=document.createElement('canvas'); out.width=ow; out.height=oh;
  const x=out.getContext('2d');
  x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high';
  if(want==='image/jpeg'){ x.fillStyle='#fff'; x.fillRect(0,0,ow,oh); }
  x.drawImage(st.src,r.x,r.y,r.w,r.h,0,0,ow,oh);
  const q=(want==='image/jpeg'||want==='image/webp') ? resolveQuality() : undefined;
  return {canvas:out, ow, oh, q};
}
function encode(c,want,q){
  return new Promise(res=>{
    try{ c.toBlob(res,want,q); }catch(err){ res(null); }
  });
}

/* 预估：单次真实尺寸编码；大图延后到空闲时段，避免与交互争主线程。
   文本写经 showEstimate 去重，同帧多次参数变化只写一次 DOM。 */
let estTimer=null, estSeq=0, estHTML='';
function showEstimate(html){
  if(estHTML===html) return;
  estHTML=html; estimateEl.innerHTML=html;
}
function estDelay(){
  const [w,h]=Format.outputSize(st.rect.w,st.rect.h,Number(maxEdge.value),MAX_AREA,MAX_DIM);
  return w*h>4000000 ? 600 : 300;
}
function scheduleEstimate(){
  if(!st.src) return;
  clearTimeout(estTimer);
  showEstimate('预估中…');
  estTimer=own(imageEpoch,'timers',setTimeout(runEstimate,estDelay()));
}
async function runEstimate(){
  if(!st.src) return;
  const e=imageEpoch, seq=++estSeq;
  const [w,h]=Format.outputSize(st.rect.w,st.rect.h,Number(maxEdge.value),MAX_AREA,MAX_DIM);
  if(w*h>4000000 && window.requestIdleCallback){
    await new Promise(r=>requestIdleCallback(r,{timeout:1000}));
    if(seq!==estSeq || !isCurrent(e)) return;
  }
  const it=OutputContract.resolve(OutputContract.snapshot());
  if(it.mode==='pass-through'){ showEstimate('原样透传 ≈ <b>'+fmtSize(st.file.size)+'</b>（未重新编码）'); return; }
  const want=resolveFormat(), o=buildOutput(want);
  const blob=await encode(o.canvas,want,o.q);
  if(seq!==estSeq || !isCurrent(e)) return;
  if(!blob){ showEstimate('预估失败'); return; }
  const d=blob.size-st.file.size, pct=st.file.size?Math.round(Math.abs(d)/st.file.size*100):0;
  showEstimate('预估导出 ≈ <b>'+fmtSize(blob.size)+'</b>（原 '+fmtSize(st.file.size)+'，'
    +(d<=0?'−'+pct+'%':'+'+pct+'%')+'）');
}

/* ---------- 10. 导出：按 blob.type 命名 + 真实体积回显 ---------- */
$('#export').addEventListener('click',async()=>{
  if(!st.src) return;
  const e=imageEpoch;
  const btn=$('#export'); btn.disabled=true;
  try{
    await Contract.yieldMain();          // 让出主线程，把 >50ms 同步编码移出交互响应链路
    if(!isCurrent(e)) return;
    const it=OutputContract.resolve(OutputContract.snapshot());
    OutputContract.record(it);
    await OutputContract.deliver(it,e);   // 单一出口：透传与重编码都在此落地
  } finally { btn.disabled=false; scheduleEstimate(); }
});

/* ---------- 11. 输入通道：选择 / 拖放 / 粘贴 ---------- */
drop.addEventListener('click',()=>fileInput.click());
fileInput.addEventListener('change',e=>{ loadFile(e.target.files&&e.target.files[0]); fileInput.value=''; });
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{ e.preventDefault(); drop.classList.add('over'); }));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{ e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop',e=>{ const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0]; if(f) loadFile(f); });
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',e=>{
  e.preventDefault();
  if(e.target.closest && e.target.closest('#drop')) return;   // #drop 自身已处理
  const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];
  if(f) loadFile(f);
});
document.addEventListener('paste',e=>{
  const items=e.clipboardData&&e.clipboardData.files;
  if(items&&items[0]) loadFile(items[0]);
});
})();
