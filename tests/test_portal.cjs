const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const os = require('os');
const ROOT = path.resolve(__dirname, '..');
const OUT = os.tmpdir();
const EXE = (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH))
  ? process.env.CHROMIUM_PATH : (fs.existsSync('/usr/local/bin/chromium') ? '/usr/local/bin/chromium' : undefined);
const R = [];
const ok = (n, c, d='') => R.push({n, pass: !!c, d: String(d)});

(async () => {
  const browser = await chromium.launch({headless:true, executablePath:EXE, args:['--no-sandbox']});
  const ctx = await browser.newContext({viewport:{width:1440,height:900}, deviceScaleFactor:1});
  const page = await ctx.newPage();
  const errors=[], requests=[];
  page.on('pageerror', e=>errors.push(String(e)));
  page.on('console', m=>{ if(m.type()==='error') errors.push(m.text()); });
  page.on('request', r=>requests.push(r.url()));
  await page.goto('file://'+ROOT+'/index.html');
  await page.waitForTimeout(300);

  // 结构
  ok('标题', (await page.title())==='本地网页工具 local-html-tools', await page.title());
  ok('顶栏品牌 h1', (await page.locator('header h1').innerText())==='本地网页工具 local-html-tools');
  ok('Hero 主标题', await page.locator('#hero-title').isVisible());
  const declared = Number(await page.locator('.count').getAttribute('data-tools'));
  const cards = await page.locator('.grid .tool[data-href]').count();
  ok('可点工具卡片 = data-tools 声明', cards===declared && cards>=1, `${cards} / ${declared}`);
  ok('数量唯一声明合法', Number.isInteger(declared) && declared>=1, declared);
  // 首图轮播：左右箭头在首图两侧，卡片为唯一真源
  const cardLinks = await page.locator('.grid .tool[data-href]').evaluateAll(as=>as.map(a=>a.getAttribute('data-href')));
  const names = await page.locator('.grid .tool[data-href] h3').allInnerTexts();
  const descs = await page.locator('.grid .tool[data-href] p').allInnerTexts();
  const uis = await page.locator('.grid .tool[data-href]').evaluateAll(as=>as.map(a=>a.getAttribute('data-ui')));
  const opens = await page.locator('.grid .tool[data-href] a.open').evaluateAll(as=>as.map(a=>a.getAttribute('href')));
  ok('卡片不是链接（点击只选中）', (await page.locator('a.tool').count())===0);
  ok('每张卡片恰一个打开工具链接', opens.length===cards && JSON.stringify(opens)===JSON.stringify(cardLinks), JSON.stringify(opens));
  ok('无顶部横幅切换器', (await page.locator('.switcher, .sw-btn').count())===0);
  const btns = await page.locator('.hero-arrow').evaluateAll(as=>as.map(a=>({
    tag:a.tagName,id:a.id,label:a.getAttribute('aria-label'),
    x:a.getBoundingClientRect().x,y:a.getBoundingClientRect().y,
    w:a.getBoundingClientRect().width,h:a.getBoundingClientRect().height})));
  ok('首图左右箭头恰 2 个且是原生 button', btns.length===2 && btns.every(b=>b.tag==='BUTTON'), JSON.stringify(btns));
  ok('箭头 id 与无障碍名称', btns.some(b=>b.id==='heroPrev'&&b.label==='上一个工具') &&
     btns.some(b=>b.id==='heroNext'&&b.label==='下一个工具'), JSON.stringify(btns.map(b=>[b.id,b.label])));
  ok('箭头 ≥24×24', btns.every(b=>b.w>=24&&b.h>=24), JSON.stringify(btns.map(b=>`${b.w}×${b.h}`)));
  ok('箭头在首图左右两侧', await page.evaluate(()=>{const h=document.querySelector('.hero').getBoundingClientRect(),
    a=document.getElementById('heroPrev').getBoundingClientRect(),b=document.getElementById('heroNext').getBoundingClientRect();
    return a.left>=h.left-1 && b.right<=h.right+1 && a.left<h.left+h.width/2 && b.right>h.left+h.width/2;}), JSON.stringify(btns.map(b=>b.x)));
  ok('箭头垂直居中于首图', await page.evaluate(()=>{const h=document.querySelector('.hero').getBoundingClientRect(),
    a=document.getElementById('heroPrev').getBoundingClientRect();return Math.abs((a.y+a.height/2)-(h.y+h.height/2))<=3;}));
  ok('底部 caption 已移除', (await page.locator('#heroCaption').count())===0);
  ok('序号接管 aria-live 播报', (await page.locator('#heroCount[aria-live="polite"]').count())===1);
  const shot = await page.locator('.ui-shot').boundingBox();
  const vis = await page.locator('.visual').boundingBox();
  ok('界面 SVG 已渲染', shot.width>0 && shot.height>0, `${Math.round(shot.width)}×${Math.round(shot.height)}`);
  ok('配图区压缩（visual ≤ 220px 高 / ≤ 360px 宽）', vis.height<=220 && vis.width<=360,
     `${Math.round(vis.width)}×${Math.round(vis.height)}`);
  ok('每个工具的界面 symbol 都有定义', (await page.evaluate(us=>us.every(u=>document.querySelector(u)!==null),uis))===true, JSON.stringify(uis));
  const state = async ()=>page.evaluate(()=>({
    title:document.getElementById('hero-title').textContent,
    sub:document.getElementById('heroSub').textContent,
    cta:document.getElementById('heroCta').textContent,
    ctaHref:document.getElementById('heroCta').getAttribute('href'),
    dlHref:document.getElementById('heroDownload').getAttribute('href'),
    count:document.getElementById('heroCount').textContent,

    ui:document.getElementById('heroUi').getAttribute('href'),
    active:[...document.querySelectorAll('.grid .tool[data-href]')].map(a=>a.classList.contains('is-active')),
    pressed:[...document.querySelectorAll('.grid .tool[data-href]')].map(a=>a.getAttribute('aria-pressed')),
    aria:[...document.querySelectorAll('.grid .tool[data-href]')].map(a=>a.getAttribute('aria-current'))}));
  const st0=await state();
  ok('初始首图标题 = 第一张卡片',st0.title===names[0],st0.title);
  ok('初始首图副标题含卡片描述',st0.sub.includes(descs[0]),st0.sub);
  ok('初始 CTA 文案/链接同步',st0.cta==='打开'+names[0]+' →'&&st0.ctaHref===cardLinks[0],st0.cta);
  ok('初始下载链接同步',st0.dlHref===cardLinks[0],st0.dlHref);
  ok('初始序号 1 / N',st0.count===`1 / ${cards}`,st0.count);
  ok('初始配图为自身界面 SVG',st0.ui===uis[0],JSON.stringify([st0.ui,uis[0]]));
  ok('初始仅一张高亮',st0.active.filter(Boolean).length===1&&st0.active[0],JSON.stringify(st0.active));
  ok('高亮项 aria-current / aria-pressed',st0.aria[0]==='true'&&st0.pressed[0]==='true',JSON.stringify([st0.aria,st0.pressed]));
  const boxes0 = await page.evaluate(()=>{const h=document.querySelector('.hero').getBoundingClientRect();
    return [...document.querySelectorAll('.grid .tool[data-href]')].map(a=>{const r=a.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}).concat([[h.x,h.y,h.width,h.height]]);});
  // 点右箭头 → 整个首图切换
  await page.locator('#heroNext').click();await page.waitForTimeout(220);
  const st1=await state();
  ok('右箭头 → 首图标题切换',st1.title===names[1],st1.title);
  ok('右箭头 → 首图副标题/CTA/下载/图标/序号/配图同步',
     st1.sub.includes(descs[1])&&st1.cta==='打开'+names[1]+' →'&&st1.ctaHref===cardLinks[1]&&
     st1.dlHref===cardLinks[1]&&st1.ui===uis[1]&&st1.count===`2 / ${cards}`,JSON.stringify(st1));
  ok('右箭头 → 第二张高亮',st1.active[1]&&!st1.active[0]&&st1.pressed[1]==='true',JSON.stringify(st1.active));
  const boxes1 = await page.evaluate(()=>{const h=document.querySelector('.hero').getBoundingClientRect();
    return [...document.querySelectorAll('.grid .tool[data-href]')].map(a=>{const r=a.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}).concat([[h.x,h.y,h.width,h.height]]);});
  ok('切换不产生布局偏移',JSON.stringify(boxes0)===JSON.stringify(boxes1),JSON.stringify(boxes1.slice(-1)));
  for (let k = 2; k < cards; k++) { await page.locator('#heroNext').click();await page.waitForTimeout(180); }
  ok('连续下一个 → 到达最后一张',(await state()).count===`${cards} / ${cards}`,(await state()).count);
  await page.locator('#heroNext').click();await page.waitForTimeout(200);
  ok('再下一个 → 循环回首图第一张',(await state()).title===names[0],(await state()).title);
  await page.locator('#heroPrev').click();await page.waitForTimeout(200);
  const stPrev=await state();
  ok('左箭头 → 回到最后一张',stPrev.title===names[cards-1]&&stPrev.active[cards-1],JSON.stringify([stPrev.title,stPrev.active]));
  await page.locator('#heroPrev').focus();await page.keyboard.press('ArrowRight');await page.waitForTimeout(200);
  ok('箭头区 ArrowRight 切换',(await state()).title===names[0],(await state()).title);
  // 卡片点击不跳转，只选中并反向同步首图
  const urlBefore=page.url();
  await page.locator('.grid .tool[data-href]').nth(cards-1).click();await page.waitForTimeout(200);
  const stCard=await state();
  ok('点击卡片不跳转',decodeURIComponent(page.url())===decodeURIComponent(urlBefore),page.url().slice(-60));
  ok('点击卡片 → 首图反向同步',stCard.title===names[cards-1]&&stCard.active[cards-1]&&stCard.ui===uis[cards-1],JSON.stringify(stCard));
  ok('点击卡片 → 高亮/序号同步',stCard.count===`${cards} / ${cards}`,stCard.count);
  // 键盘选中卡片（Enter/Space）
  await page.locator('.grid .tool[data-href]').first().focus();await page.keyboard.press('Enter');await page.waitForTimeout(200);
  ok('卡片 Enter 选中并同步首图',(await state()).title===names[0],(await state()).title);
  ok('无「共 N 个」旧声明', !(await page.locator('body').innerText()).includes('共 1 个'));
  ok('维护说明已移出', !(await page.locator('body').innerText()).includes('怎么加新工具'));
  const slotN = await page.locator('.slot').count();
  ok('占位卡若存在则不可聚焦', (await page.locator('.slot[tabindex]').count())===0, `占位卡 ${slotN} 张`);
  ok('占位卡若存在则 aria-hidden', (await page.locator('.slot:not([aria-hidden="true"])').count())===0, `占位卡 ${slotN} 张`);

  // 图标语义分层
  ok('品牌 mark 使用 i-brand', (await page.locator('header use[href="#i-brand"]').count())===1);
  ok('卡片使用各自工具图标', (await page.locator('.grid .tool[data-href] use[href^="#i-"]').count())===cards);
  ok('不再使用 ✂️ 字形', !(await page.locator('html').innerHTML()).includes('✂️'));
  const headLinks = await page.evaluate(()=>[...document.querySelectorAll('link')].map(l=>({rel:l.rel,href:l.getAttribute('href')})));
  ok('favicon 声明齐全', ['favicon.svg','favicon-32x32.png','favicon.ico','apple-touch-icon.png','manifest.webmanifest']
      .every(h=>headLinks.some(l=>l.href===h)), JSON.stringify(headLinks));
  ok('零外部资源请求', requests.filter(u=>!u.startsWith('file://')).length===0, requests.filter(u=>!u.startsWith('file://')).join(','));

  // favicon.svg 解码
  // file:// 下 fetch 被浏览器禁止，改用 Node 读字节 + <img> 解码验证 SVG
  const svgBytes = fs.readFileSync(path.join(ROOT,'favicon.svg'));
  ok('favicon.svg 可读取', svgBytes.length>100, svgBytes.length);
  const svgText = svgBytes.toString('utf-8');
  const imgOk = await page.evaluate(async (s)=>{
    const i=new Image();
    i.src='data:image/svg+xml,'+encodeURIComponent(s);
    try { await i.decode(); return i.naturalWidth>0 && i.naturalHeight>0; } catch(e){ return false; }
  }, svgText);
  ok('SVG 图标可被浏览器解码', imgOk);

  // 对比度（computed style）
  const colors = await page.evaluate(()=>{
    const cs=getComputedStyle(document.documentElement);
    const g=k=>cs.getPropertyValue(k).trim();
    return {accent:g('--accent'), on:g('--on-accent'), ink:g('--ink'), bg:g('--bg'), muted:g('--muted'), card:g('--card'), line:g('--line')};
  });
  const L=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
  const cr=(a,b)=>{const x=Math.max(L(a),L(b)),y=Math.min(L(a),L(b));return (x+.05)/(y+.05)};
  ok('主按钮字/底 ≥3:1', cr(colors.on,colors.accent)>=3, cr(colors.on,colors.accent).toFixed(2));
  ok('正文/底 ≥4.5:1', cr(colors.ink,colors.bg)>=4.5, cr(colors.ink,colors.bg).toFixed(2));
  ok('副文/卡 ≥4.5:1', cr(colors.muted,colors.card)>=4.5, cr(colors.muted,colors.card).toFixed(2));
  ok('边框/卡 ≥3:1', cr(colors.line,colors.card)>=3, cr(colors.line,colors.card).toFixed(2));

  // 目标尺寸 + 焦点
  const box = await page.locator('.cta').boundingBox();
  ok('主 CTA ≥24px', box.height>=24 && box.width>=24, `${box.width}×${box.height}`);
  const cardBox = await page.locator('.grid .tool[data-href]').first().boundingBox();
  ok('卡片可点区域 ≥24px', cardBox.height>=24 && cardBox.width>=24, `${Math.round(cardBox.width)}×${Math.round(cardBox.height)}`);
  await page.keyboard.press('Tab');
  const first = await page.evaluate(()=>({tag:document.activeElement.tagName,href:document.activeElement.getAttribute('href'),outline:getComputedStyle(document.activeElement).outlineWidth}));
  ok('Tab 首个焦点可识别', first.tag==='A', JSON.stringify(first));
  const focusOutline = await page.evaluate(()=>{const a=document.querySelector('.grid .tool[data-href]');a.focus();return getComputedStyle(a).outlineWidth;});
  ok('卡片 focus-visible 有描边', focusOutline==='3px', focusOutline);
  const btnFocus = await page.evaluate(()=>{const a=document.getElementById('heroNext');a.focus();
    return {id:document.activeElement===a,outline:getComputedStyle(a).outlineWidth};});
  ok('箭头键盘可聚焦且有描边', btnFocus.id && btnFocus.outline==='3px', JSON.stringify(btnFocus));
  const cardFocus = await page.evaluate(()=>{const c=document.querySelector('.grid .tool[data-href]');c.focus();
    return {id:document.activeElement===c,tab:c.getAttribute('tabindex'),outline:getComputedStyle(c).outlineWidth};});
  ok('卡片可聚焦且有描边', cardFocus.id&&cardFocus.tab==='0'&&cardFocus.outline==='3px', JSON.stringify(cardFocus));

  // 卡片跳转目标真实存在
  ok('卡片目标全部存在', cardLinks.every(h=>fs.existsSync(path.join(ROOT,h))), JSON.stringify(cardLinks));
  const cta = await page.locator('#heroCta').getAttribute('href');
  ok('首图 CTA 指向当前工具', cta===cardLinks[0], cta);
  // 只有 .open 链接跳转；点卡片不跳转
  await page.locator('#heroNext').click();await page.waitForTimeout(200);
  const target=await page.locator('.grid .tool[data-href]').nth(1).locator('a.open').getAttribute('href');
  await page.locator('.grid .tool[data-href]').nth(1).locator('a.open').click();await page.waitForTimeout(350);
  const u=decodeURIComponent(page.url());
  ok('点「打开工具」才跳转',u.endsWith(target),u.slice(-80));
  await page.goBack();await page.waitForTimeout(350);
  const back=await state();
  ok('返回后首图选中态恢复',back.title===names[1]&&back.active[1],JSON.stringify([back.title,back.active]));

  await page.evaluate(()=>document.activeElement.blur());
  await page.screenshot({path:OUT+'/门户_桌面.png',fullPage:true});

  // 断点
  for (const [w,h,name] of [[900,900,'平板'],[390,844,'移动']]) {
    await page.setViewportSize({width:w,height:h});
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForTimeout(150);
    const cols = await page.evaluate(()=>getComputedStyle(document.querySelector('.grid')).gridTemplateColumns.split(' ').length);
    const want = w>=1024?3:(w>=600?2:1);
    ok(name+' 网格列数', cols===want, `${cols} (期望 ${want})`);
    const ctaBox = await page.locator('.cta').boundingBox();
    ok(name+' 主 CTA 在折叠线内', ctaBox.y+ctaBox.height<=h, `${Math.round(ctaBox.y+ctaBox.height)} / ${h}`);
    const sw = await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
    ok(name+' 无横向溢出', sw);
    const bb = await page.locator('#heroNext').boundingBox();
    const bp = await page.locator('#heroPrev').boundingBox();
    ok(name+' 左右箭头在视口内且 ≥24px', bb && bp && [bb,bp].every(b=>b.width>=24&&b.height>=24&&b.x>=0&&b.y>=0), JSON.stringify([bp,bb]));
    await page.evaluate(()=>document.activeElement.blur());
    await page.screenshot({path:OUT+'/门户_'+name+'.png',fullPage:true});
  }
  // 跨视口：无横向溢出、左右箭头始终在视口内
  for (const w of [240,320,390,600,760,900,1024,1280,1440,1600]) {
    await page.setViewportSize({width:w,height:900});
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForTimeout(100);
    const d = await page.evaluate(()=>{
      const r=s=>document.querySelector(s).getBoundingClientRect();
      return {doc:document.documentElement.scrollWidth,win:innerWidth,
        ab:[r('#heroPrev'),r('#heroNext')].map(x=>[x.x,x.y,x.width,x.height])};});
    ok('V'+w+' 无横向溢出', d.doc<=d.win+1, `${d.doc} / ${d.win}`);
    ok('V'+w+' 箭头在视口内且 ≥24px',
       d.ab.every(b=>b[0]>=0&&b[1]>=0&&b[2]>=24&&b[3]>=24&&b[0]+b[2]<=d.win+1), JSON.stringify(d.ab));
  }
  ok('控制台零报错', errors.length===0, errors.join(' | '));
  await browser.close();

  const p = R.filter(x=>x.pass).length;
  for (const r of R) console.log((r.pass?'PASS  ':'FAIL  ')+r.n+(r.d?'  | '+r.d:''));
  console.log(`==== 门户实测 : ${p}/${R.length} PASS ====`);
  process.exit(p===R.length?0:1);
})().catch(e=>{console.error('FATAL',e);process.exit(1)});
