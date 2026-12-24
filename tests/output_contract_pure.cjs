/* OutputContract.resolve 纯逻辑枚举（Node 无 jsdom）：从产品提取模块，不复制第二份实现 */
const fs=require('fs'),vm=require('vm'),path=require('path');
const ROOT=path.resolve(__dirname,'..');
const html=fs.readFileSync(ROOT+'/apps/image-cropper/图片裁剪工具.html','utf8');
const m=html.match(/const OutputContract = \{[\s\S]*?\n\};/);
if(!m)throw new Error('OutputContract 模块未找到');
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(m[0]+'\nthis.OC=OutputContract;',ctx);
const OC=ctx.OC;let a=0,f=0;
const chk=(c,d)=>{a++;if(!c){f++;console.log('FAIL',d);}};
const MIME=['image/jpeg','image/png','image/webp'];
let seed=42;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
const b=()=>rnd()<0.5;
for(let i=0;i<1200;i++){
 const s={full:b(),edge:b()?0:(1+Math.floor(rnd()*4000)),compress:b()?0:(5*Math.floor(rnd()*18)),
  want:MIME[Math.floor(rnd()*3)],fileType:MIME[Math.floor(rnd()*3)],canType:b(),rotated:b(),animated:b(),
  downsampled:b()};
 s.lossy=(s.want==='image/jpeg'||s.want==='image/webp');
 const it=OC.resolve(s);
 const clean=s.full&&s.edge===0&&Number(s.compress)===0&&s.want===s.fileType&&s.canType&&!s.rotated&&!s.animated&&!s.downsampled;
 chk(it.mode===(clean?'pass-through':'re-encode'),'mode 错 '+JSON.stringify(s)+' → '+it.mode);
 if(clean)chk(it.costs.length===0,'透传带 costs');
 else{
  chk(it.costs.includes('RE_ENCODE')&&it.costs.includes('METADATA'),'缺基础声明');
  chk(it.costs.every(k=>k in OC.COSTS),'未知 cost');
  chk(new Set(it.costs).size===it.costs.length,'cost 重复');
  if(s.lossy)chk(it.costs.includes('GENERATION')&&it.costs.includes('QUALITY'),'缺有损声明');
  if(s.want==='image/png')chk(it.costs.includes('PNG_RGBA'),'缺 PNG_RGBA');
  if(s.want==='image/jpeg')chk(it.costs.includes('JPEG_WHITE'),'缺 JPEG_WHITE');
  if(s.animated)chk(it.costs.includes('ANIM'),'缺 ANIM');
  if(s.want!==s.fileType||!s.canType)chk(it.costs.includes('FALLBACK'),'缺 FALLBACK');
  if(s.downsampled)chk(it.costs.includes('DOWNSAMPLE'),'缺 DOWNSAMPLE');
 }
 const txt=OC.text(it);
 chk(typeof txt==='string'&&txt.length>0,'text 空');
 if(it.mode==='pass-through')chk(txt.includes('未重新编码'),'透传文案');
}
console.log(`断言数: ${a} | 失败: ${f}`);
process.exit(f?1:0);
