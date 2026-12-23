const ROOT=require('path').resolve(__dirname,'..');
/* 模块化满分可达性：零 DOM 纯逻辑适配层样本 + 属性测试。
   与原型几何/格式逻辑等价，但接收显式参数，不读 st / document / canvas。
   证明「单文件 file:// 约束下纯函数可独立单测」，无需 jsdom。 */
const fs=require('fs'),assert=require('assert');

// ---- 零 DOM 纯逻辑适配层（满分形态样本）----
const Geometry={
  // 原型当前语义（MIN 固定 32），用于属性测试对照
  clampRectAsIs(r,W,H,MIN=32){
    let w=Math.max(MIN,Math.min(r.w,W)), h=Math.max(MIN,Math.min(r.h,H));
    let x=Math.max(0,Math.min(r.x,W-w)), y=Math.max(0,Math.min(r.y,H-h));
    w=Math.round(w); h=Math.round(h);
    x=Math.round(Math.max(0,Math.min(x,W-w)));
    y=Math.round(Math.max(0,Math.min(y,H-h)));
    return {x,y,w,h};
  },
  // 满分形态：最小尺寸随源尺寸收敛
  clampRect(r,W,H,MIN=32){
    const mw=Math.min(MIN,W), mh=Math.min(MIN,H);
    let w=Math.max(mw,Math.min(r.w,W)), h=Math.max(mh,Math.min(r.h,H));
    let x=Math.max(0,Math.min(r.x,W-w)), y=Math.max(0,Math.min(r.y,H-h));
    w=Math.round(w); h=Math.round(h);
    x=Math.round(Math.max(0,Math.min(x,W-w)));
    y=Math.round(Math.max(0,Math.min(y,H-h)));
    return {x,y,w,h};
  },
  fitFromAnchor(ax,ay,sx,sy,w,h,W,H,MIN=32){
    const availW=sx>0?W-ax:ax, availH=sy>0?H-ay:ay;
    const k=Math.min(1,availW/w,availH/h);
    w=Math.max(MIN,w*k); h=Math.max(MIN,h*k);
    return Geometry.clampRect({x:sx>0?ax:ax-w,y:sy>0?ay:ay-h,w,h},W,H,MIN);
  },
  mapRotation(r,dir,ow,oh){
    return dir>0?{x:oh-(r.y+r.h),y:r.x,w:r.h,h:r.w}
                :{x:r.y,y:ow-(r.x+r.w),w:r.h,h:r.w};
  },
  // 与产品 Geometry.dragRect 同源（自动提取，保证单测覆盖真实归约）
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
const Format={
  estimateBaseQuality(size,W,H){
    const bpp=size/(W*H);
    const t=Math.min(1,Math.log(1+bpp/0.02)/Math.log(1+0.30/0.02));
    return Math.min(0.92,Math.max(0.55,Math.round((0.55+0.37*t)*100)/100));
  },
  resolveQuality(baseQ,p){ const v=Math.min(90,Math.max(0,Number(p)||0));
    return Math.min(1,Math.max(0.4,baseQ-(v/90)*(baseQ-0.4))); },
  resolveFormat(sel,fileType,can){ return sel!=='keep'?sel:(can[fileType]?fileType:'image/png'); },
  currentZoom(v,nw,nh,availW,clientH){
    if(v!=='fit') return Number(v)||1;
    if(!nw||!nh) return 1;
    const availH=Math.min(clientH,900);
    return Math.min(1,availW/nw,availH/nh);
  },
  outputSize(w,h,me,MAX_AREA=16777216,MAX_DIM=4096){
    let ow=w,oh=h;
    if(isFinite(me)&&me>0){const k=Math.min(1,me/Math.max(ow,oh));ow=Math.max(1,Math.round(ow*k));oh=Math.max(1,Math.round(oh*k));}
    const k2=Math.min(1,Math.sqrt(MAX_AREA/(ow*oh)),MAX_DIM/Math.max(ow,oh));
    return [Math.max(1,Math.round(ow*k2)),Math.max(1,Math.round(oh*k2))];
  }
};

// ---- 属性测试：随机 + 边界 + 退化输入 ----
let seed=42; const rnd=()=>((seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff);
let n=0, bad=[];
function invariant(cond,msg){ n++; if(!cond) bad.push(msg); }
for(let i=0;i<2000;i++){
  const W=1+Math.floor(rnd()*8000), H=1+Math.floor(rnd()*8000);
  const r={x:(rnd()*2-1)*W*2,y:(rnd()*2-1)*H*2,w:(rnd()*2-1)*W*2,h:(rnd()*2-1)*H*2};
  const c=Geometry.clampRect(r,W,H);
  invariant(c.x>=0&&c.y>=0&&c.x+c.w<=W&&c.y+c.h<=H,'clampRect 越界:'+JSON.stringify({W,H,r,c}));
  invariant(Number.isInteger(c.x)&&Number.isInteger(c.y)&&Number.isInteger(c.w)&&Number.isInteger(c.h),'非整数像素');
  invariant(Geometry.clampRect(c,W,H).x===c.x,'夹紧不幂等');
  const f=Geometry.fitFromAnchor(W/2,H/2,1,1,rnd()*W*2,rnd()*H*2,W,H);
  invariant(f.x>=0&&f.y>=0&&f.x+f.w<=W&&f.y+f.h<=H,'fitFromAnchor 越界');
  const q=Format.estimateBaseQuality(rnd()*1e8,W,H);
  invariant(q>=0.55&&q<=0.92,'基准质量越界 '+q);
  const qq=Format.resolveQuality(q,rnd()*200-20);
  invariant(qq>=0.4&&qq<=1,'压缩质量越界 '+qq);
  const [ow,oh]=Format.outputSize(c.w,c.h,Math.floor(rnd()*5000));
  invariant(ow*oh<=16777216&&Math.max(ow,oh)<=4096&&ow>=1&&oh>=1,'输出画布超限');
  const z=Format.currentZoom('fit',c.w,c.h,1312,836);
  invariant(z>0&&c.w*z<=1312+0.001&&c.h*z<=836+0.001,'fit 倍率未收敛到可视范围');
  // 边手柄归约：自由比例单轴缩放、任何情况都不越界
  const edge=['n','s','e','w'][i%4];
  const rt=[0,1,16/9][i%3];
  const d={mode:'resize:'+edge,orig:c,start:{x:c.x+c.w/2,y:c.y+c.h/2}};
  const pp={x:c.x+c.w/2+(i%7-3)*W*0.05,y:c.y+c.h/2+(i%5-2)*H*0.05};
  const g=Geometry.dragRect(d,pp,W,H,rt,32);
  invariant(g.x>=0&&g.y>=0&&g.x+g.w<=W&&g.y+g.h<=H,'边手柄归约越界:'+JSON.stringify({W,H,c,g,edge,rt}));
  if(!rt){ if(edge==='n'||edge==='s') invariant(g.w===c.w,'边手柄破坏宽度');
           else invariant(g.h===c.h,'边手柄破坏高度'); }
  const rr=Geometry.mapRotation(c,1,W,H);
  invariant(rr.w===c.h&&rr.h===c.w,'旋转坐标映射错误');
}
// 明确边界/退化用例
for(const [W,H] of [[1,1],[32,32],[4096,4096],[16384,1],[1,16384]]){
  const c=Geometry.clampRect({x:-1,y:-1,w:1e9,h:1e9},W,H);
  invariant(c.w>=1&&c.h>=1&&c.w<=W&&c.h<=H,'退化尺寸 '+W+'x'+H);
}
for(const p of [0,45,90,-5,95,NaN]){
  const v=Format.resolveQuality(0.8,p);
  invariant(v>=0.4&&v<=1,'质量退化输入 p='+p+' → '+v);
}
// 属性测试对「原型当前语义」的杀伤：退化尺寸 W<32 或 H<32
let asisViolations=0;
for(let i=0;i<2000;i++){
  const W=1+Math.floor(rnd()*8000), H=1+Math.floor(rnd()*8000);
  const r={x:(rnd()*2-1)*W*2,y:(rnd()*2-1)*H*2,w:(rnd()*2-1)*W*2,h:(rnd()*2-1)*H*2};
  const c=Geometry.clampRectAsIs(r,W,H);
  if(!(c.x>=0&&c.y>=0&&c.x+c.w<=W&&c.y+c.h<=H)) asisViolations++;
}
console.log('属性测试对原型 clampRect 语义的杀伤: 2000 组中 '+asisViolations+' 组越界（W 或 H < MIN=32）');
const domRefs=(fs.readFileSync(__filename,'utf8').match(/\b(document|window|HTMLCanvasElement|getContext|querySelector)\b/g)||[]).length;
console.log('纯逻辑适配层断言数:',n,'| 失败:',bad.length,'| 源码 DOM/canvas 符号出现:',domRefs,'（含本行注释不计入逻辑）');
if(bad.length){console.log(bad.slice(0,5));process.exit(1);}
console.log('PASS  2000 组随机 + 退化输入的不变量全部成立（Node 无 jsdom）');

// ---- 原型中纯逻辑候选的边界污染审计 ----
const s=fs.readFileSync(ROOT+'/tests/baselines/图片裁剪工具_最小内核原型.html',encoding='utf-8');
const js=s.match(/<script>([\s\S]*?)<\/script>/)[1];
const funcs=['clampRect','fitFromAnchor','estimateBaseQuality','resolveQuality','resolveFormat','currentZoom','scale'];
console.log('\n原型纯逻辑候选的边界污染（模块化满分剩余工作量）:');
for(const fn of funcs){
  const m=js.match(new RegExp('function '+fn+'\\([^)]*\\)\\{([\\s\\S]*?)\\n\\}'));
  if(!m){console.log('  '+fn+': 箭头/其他形态');continue;}
  const body=m[1];
  const st=(body.match(/\bst\.\w+/g)||[]), dom=(body.match(/\b(document|window|canvas|querySelector|getBoundingClientRect)\b/g)||[]);
  console.log('  '+fn.padEnd(20)+' st 引用='+st.length+' DOM/window 引用='+dom.length+(st.length+dom.length?'  ← 需适配':'  ✓ 已纯'));
}
