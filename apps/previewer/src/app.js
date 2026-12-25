(function () {
  'use strict';

  // @layer L0
  /* 唯一状态对象：所有共享可变状态的声明点（写入点由 R5 门禁约束） */
  var S = {
    epoch: 0, pickerAbort: null, items: [], current: -1, anim: null, total: 0,
    wasPlaying: false, loadSeq: 0, currentBackend: null,
    backendReady: { json: true, image: true, pag: false },
    PAGSingleton: null, pagView: null, pagFile: null, registry: {}, warmed: false,
    picking: false, pendingConfirm: null, dragDepth: 0, zoom: 'adapt',
    tickId: 0, lastFrame: -1, tickEpoch: -1
  };

  'use strict';

  // @layer L0
  /* ===== 内核唯一不变量：会话所有权 =====
     任何参与渲染/状态写入的异步结果，必须携带发起时的会话世代 e，
     且只能经 commit(e, fn) 提交；所有终止路径经 endSession 幂等收尾。 */
  // @layer L0

  // @layer L0

  // @layer L0
  /* ===== 元素 ===== */
  // @layer L0
  var $ = function (id) { return document.getElementById(id); };
  // @layer L0
  var stageEl = $('stage'), stageWrap = $('stageWrap');
  // @layer L0
  var emptyState = $('emptyState'), controls = $('controls'), metaLine = $('metaLine');
  // @layer L0
  var animName = $('animName'), animMeta = $('animMeta');
  // @layer L0
  var btnPlay = $('btnPlay'), btnReplay = $('btnReplay');
  // @layer L0
  var chkLoop = $('chkLoop'), selSpeed = $('selSpeed');
  // @layer L0
  var rng = $('rngFrame'), lbl = $('lblFrame');
  // @layer L0
  var sidebar = $('sidebar'), fileListEl = $('fileList'), listCount = $('listCount');
  // @layer L0
  var fileInput = $('fileInput'), toastWrap = $('toastWrap');

  // @layer L0
  /* ===== 状态 ===== */
  // @layer L0

  // @layer L0

  // @layer L0

  // @layer L0

  // @layer L0

  // @layer L0
  /* ===== 提示 ===== */
  // @layer L0
  /* ===== 数据修正 =====
     部分导出的 Lottie（例如“舒适.json”）根图层和预合成缺少 w / h 字段，
     lottie-web 会据此生成宽高为 undefined 的裁剪路径，画面被整块裁掉显示成空白。
     这里只在内存中补全，不改动原文件。 */
  // @layer L0
  /* ===== 载入文件：解码后端注册表（本版唯一新增概念） =====
     新增格式 = 加一条声明；会话 / 路由 / UI / 控件 / 列表全部保持原样。
     内核字节放在 type=text/plain 中，框架先显示，后台或点击模块时装入。 */
  // @layer L0

  // @layer L0

  // @layer L0

  // @layer L0
  /* 后台真的自动加载：load 后 idle 串行装入所有未就绪内核 */
  // @layer L0
  /* ===== 载入文件：按文件真实内容路由（原 addFiles 骨架 + commit(e0)/finish 保留） ===== */
  // @layer L0
  /* ===== 列表 ===== */
  // @layer L0
  /* ===== 播放 ===== */
  // @layer L0
  /* ===== 控件事件：唯一执行门 gate + 明确 setPlaying ===== */
  // @layer L0
  /* ===== 自定义背景色 + 吸色（双通道，覆盖 Windows / macOS / 鸿蒙） =====
     通道 A：input[type=color] —— 全引擎保底（Firefox 29+ / Safari 12.1+ / Chrome 20+ / ArkWeb）
     通道 B：EyeDropper —— 仅桌面 Chromium 95+ / Edge 96+，能力检测通过才显示
     通道 C：从当前画面取色 —— 自实现，覆盖 Safari / Firefox / 鸿蒙，无外部依赖 */
  // @layer L0
  var inpBgColor = $('inpBgColor'), btnPick = $('btnPick'), btnPickStage = $('btnPickStage');
  // @layer L0
  // 通道 B
  // @layer L0
  // 通道 C：把舞台 SVG 序列化成 data URI 绘到离屏 canvas，读点击处像素。
  // @layer L0
  // 只用 data:image/svg+xml 且无外链资源，避免 canvas 被污染（WebKit 对 blobURL/外链 SVG 强制污染）。
  // @layer L0

  // @layer L0
  // 捕获阶段拦截，避免同时触发「点击舞台切换播放/暂停」
  // @layer L0
  /* ===== 打开文件按钮 ===== */
  // @layer L0
  /* 清空确认：自建模态，不调用 window.confirm（各内核原生弹窗外观不一致） */
  // @layer L0
  var modal = $('confirmModal');
  // @layer L0

  // @layer L0
  /* ===== 拖放 ===== */
  // @layer L0

  // @layer L0
  /* ===== 键盘 ===== */
  // @layer L0
  /* ===== 新增入口考验：未来新增的异步入口只需携带 e0 + 走 commit ===== */
  // @layer L0
  /* ===== 统一播放 runtime：两版共用同一份实现，仅绑定形态不同 ===== */
  // @layer L0
  /* 统一就绪提交面：异步 mount 完成后才同步控件，且携 e0 经 commit 落地 */
  // @layer L0
  /* ===== 渲染契约：唯一同步面 syncView =====
     禁用语义(bindControls) + 画布适配(fitStage) + 时间轴(syncTimeline) + 播放态，
     任何后端、任何就绪入口都只经此面落地 DOM 状态。 */
  // @layer L0
  /* 唯一尺寸计算面：zoom 是显示属性，不换代、不动内核（准备资源 ≠ 新意图） */
  // @layer L0

  // @layer L0
  /* 唯一驱动面：契约声明 event/poll/none，控件只读结果 */
  // @layer L0

  // @layer L3
  function stopTick() { if (S.tickId) { cancelAnimationFrame(S.tickId); transition('tick/clear'); } }


  // @layer L0
  /* ===== 能力矩阵：能力是"产品能做什么"，不是"调哪个 API" =====
     一处声明、一次计算；控件层不写格式分支，只读 caps。 */
  // @layer L0
  /* 契约 = 能力布尔 + 呈现/驱动/映射声明；新增后端只加一条声明 */
  // @layer L0
  var CAPS = {
    json:  { timeline: true,  seek: true,  playPause: true, replay: true, loop: true,  speed: true,  stageClick: true, keyArrows: true, keySpace: true, pickColor: true,
             fit: 'contain', drive: 'event', timelineMap: null },
    image: { timeline: false, seek: false, playPause: false, replay: false, loop: false, speed: false, stageClick: false, keyArrows: false, keySpace: false, pickColor: true,
             fit: 'contain', drive: 'none',  timelineMap: null },
    pag:   { timeline: true,  seek: true,  playPause: true, replay: true, loop: true,  speed: true,  stageClick: true, keyArrows: true, keySpace: true, pickColor: false,
             /* 实测：setProgress(f/(n-1)) 后内核对齐到帧边界，getProgress*n ≈ f；不是 f/n 的语义推断 */
             fit: 'contain', drive: 'poll',  timelineMap: function (f, n) { return n > 1 ? f / (n - 1) : 0; } }
  };
  // @layer L0
  /* 控件 → 能力：唯一绑定表；DOM 的 data-cap 是声明点，新增控件自动纳入 */
  // @layer L0
  var CONTROL_CAPS = {
    btnPlay: 'playPause', btnReplay: 'replay', chkLoop: 'loop', selSpeed: 'speed',
    rngFrame: 'seek', lblFrame: 'timeline', btnPickStage: 'pickColor',
    stageWrap: 'stageClick', keySpace: 'keySpace', keyArrows: 'keyArrows'
  };
  // @layer L0
  /* 唯一绑定面：能力 → 控件禁用/启用 + ARIA 语义 + 视觉状态，一处完成 */
  // @layer L0
  /* M 版：新增格式只需加一条 caps 声明；新增控件只需写 data-cap 属性。
     declareFuture 与 P 版同入参，只写业务语义声明，不写任何绑定代码。 */

  /* ============================================================
     L1 领域 / 纯逻辑（零 DOM、零 IO）
     依赖方向：L5 → L3 → L2/L1/L0；L3→L4 仅用于触发投影
     ============================================================ */
  // @layer L1
  function reduce(s, type, t) {
    /* 唯一状态迁移表：每个 case 显式声明允许改哪些字段；未知意图直接抛错。
       纯函数：不读全局 S、不碰 DOM、不发起 IO。 */
    switch (type) {
      case 'tick/clear':    return { tickId: 0 };
      case 'tick/set':      return { tickId: t.value };
      case 'tick/start':    return { lastFrame: -1, tickEpoch: t.epoch };
      case 'tick/frame':    return { lastFrame: t.value };
      case 'anim/set':      return { anim: t.value };
      case 'anim/clear':    return { anim: null };
      case 'backend/select':return { currentBackend: t.value };
      case 'backend/clear': return { currentBackend: null };
      case 'backend/use':   return { currentBackend: t.value };
      case 'picker/set':    return { pickerAbort: t.value };
      case 'picker/clear':  return { pickerAbort: null };
      case 'confirm/request': return { pendingConfirm: t.ok };
      case 'confirm/clear': return { pendingConfirm: null };
      case 'pick/on':       return { picking: true };
      case 'pick/off':      return { picking: false };
      case 'pag/init':      return { PAGSingleton: t.value };
      case 'pag/mounted':   return { pagFile: t.file, pagView: t.view };
      case 'pag/clear':     return { pagView: null, pagFile: null };
      case 'registry/init':
        var r = {}; BACKENDS.forEach(function (be) {
          r[be.id] = { def: be, state: s.backendReady[be.id] ? 'ready' : 'idle', phase: '', promise: null };
        });
        return { registry: r };
      case 'warm/start':    return { warmed: true };
      case 'current/reset': return { current: -1 };
      case 'current/select':return { current: t.index };
      case 'current/dec':   return { current: s.current - 1 };
      case 'registry/add': {
        /* 纯函数：返回 patch，不直接改传入的 s（避免绕过唯一写入点） */
        var r2 = {}; for (var k in s.registry) r2[k] = s.registry[k];
        r2[t.id] = { def: t.def, state: 'idle', phase: '', promise: null };
        return { registry: r2 };
      }
      case 'items/clear':   return { items: [] };
      case 'zoom/set':      return { zoom: t.value };
      case 'seek/begin':    return { wasPlaying: t.value };
      case 'seek/end':      return { wasPlaying: false };
      case 'drag/inc':      return { dragDepth: s.dragDepth + 1 };
      case 'drag/dec':      return { dragDepth: Math.max(0, s.dragDepth - 1) };
      case 'drag/clear':    return { dragDepth: 0 };
      case 'session/next':  return { epoch: s.epoch + 1 };
      default: throw new Error('unknown transition: ' + type);
    }
  }

  // @layer L1
  function commit(e, fn) { if (e !== S.epoch) return false; fn(); return true; }
  // @layer L1
  function normalizeLottie(data) {
    var W = (typeof data.w === 'number') ? data.w : null;
    var H = (typeof data.h === 'number') ? data.h : null;
    if (W === null || H === null) return data;
    (data.assets || []).forEach(function (a) {
      if (a && a.layers && a.layers.length) {
        if (typeof a.w !== 'number') a.w = W;
        if (typeof a.h !== 'number') a.h = H;
      }
    });
    (data.layers || []).forEach(function (l) {
      if (l && l.ty === 0) {
        if (typeof l.w !== 'number') l.w = W;
        if (typeof l.h !== 'number') l.h = H;
      }
    });
    return data;
  }

  // @layer L1
  function isLottie(data) {
    return data && typeof data === 'object' && Array.isArray(data.layers) && data.layers.length > 0;
  }

  // @layer L1
  function detect(buf) {
    for (var i = 0; i < BACKENDS.length; i++) if (BACKENDS[i].magic(buf)) return S.registry[BACKENDS[i].id];
    return null;
  }
  // @layer L1
  function hasFiles(e) {
    if (!e.dataTransfer) return false;
    var t = e.dataTransfer.types;
    if (!t) return false;
    for (var i = 0; i < t.length; i++) { if (t[i] === 'Files') return true; }
    return false;
  }


  /* ============================================================
     L2 适配器 / 解码内核（实现端口，不反向调编排与投影）
     依赖方向：L5 → L3 → L2/L1/L0；L3→L4 仅用于触发投影
     ============================================================ */
  // @layer L2
  function loadClassic(t) {
    /* 内联 script 装入 UMD：file:// 下不产生任何请求，也不触发 CORS */
    return new Promise(function (res, rej) {
      try {
        var sc = document.createElement('script');
        sc.textContent = t;
        document.head.appendChild(sc);
        sc.remove(); res();
      } catch (e) { rej(e); }
    });
  }
  // @layer L2
  function pagWasmBytes() {
    var bin = atob($('k-wasm').textContent.trim()), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  // @layer L2

  // @layer L2

  // @layer L3
  function destroyAnim() {
    if (S.anim) { try { S.anim.destroy(); } catch (e) {} transition('anim/clear'); }
    if (S.currentBackend) { stopTick(); S.currentBackend.dispose(); transition('backend/clear'); }
    stageEl.innerHTML = '';
  }

  // @layer L2
  function snapshotCanvas() {
    var svg = stageEl.querySelector('svg');
    if (!svg) return Promise.reject(new Error('无动画'));
    var box = svg.getBoundingClientRect();
    if (!box.width || !box.height) return Promise.reject(new Error('舞台尺寸为 0'));
    var c = svg.cloneNode(true);
    c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    c.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    c.setAttribute('width', box.width);
    c.setAttribute('height', box.height);
    var src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c));
    var img = new Image();
    img.src = src;
    return img.decode().then(function () {
      var cv = document.createElement('canvas');
      cv.width = Math.round(box.width); cv.height = Math.round(box.height);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      return cv;
    });
  }
  // @layer L2
  function hexAt(cv, x, y) {
    var d = cv.getContext('2d').getImageData(Math.max(0,Math.min(cv.width-1,Math.round(x))),
                                            Math.max(0,Math.min(cv.height-1,Math.round(y))), 1, 1).data;
    return '#' + [d[0],d[1],d[2]].map(function (v) { return ('0'+v.toString(16)).slice(-2); }).join('');
  }
  // @layer L2
  function jsonRuntime() {
    return {
      frames: function () { return S.anim ? Math.round((S.anim.animationData.op || 60) - (S.anim.animationData.ip || 0)) : 0; },
      frame: function () { return S.anim ? Math.round(S.anim.currentFrame - (S.anim.animationData.ip || 0)) : 0; },
      playing: function () { return !!S.anim && !S.anim.isPaused; },
      seek: function (f) { if (S.anim) S.anim.goToAndStop(f + (S.anim.animationData.ip || 0), true); },
      playPause: function () { if (!S.anim) return; if (S.anim.isPaused) S.anim.play(); else S.anim.pause(); },
      setPlaying: function (b) { if (S.anim) { if (b) S.anim.play(); else S.anim.pause(); } },
      replay: function () { if (S.anim) S.anim.goToAndPlay(0, true); },
      setLoop: function (b) { if (S.anim) S.anim.loop = b; },
      setSpeed: function (x) { if (S.anim) S.anim.setSpeed(x); },
      meta: function (it) { return it.w + '×' + it.h + ' · ' + it.fr + 'fps · ' + it.frames + ' 帧 · ' + it.dur.toFixed(2) + 's'; },
      canPick: function () { return !!S.anim && !!stageEl.querySelector('svg'); },
      pick: snapshotCanvas
    };
  }
  // @layer L2
  function imageRuntime() {
    return {
      frames: function () { return 0; }, frame: function () { return 0; },
      playing: function () { return false; }, seek: function () {},
      playPause: function () {}, setPlaying: function () {}, replay: function () {}, setLoop: function () {}, setSpeed: function () {},
      meta: function (it) { var cv = stageEl.querySelector('canvas'); return cv ? cv.width + '×' + cv.height + ' · 静态图片' : null; },
      canPick: function () { return !!stageEl.querySelector('canvas'); },
      pick: function () {
        var cv = stageEl.querySelector('canvas'); if (!cv) return Promise.reject(new Error('无画面'));
        var c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
        c.getContext('2d').drawImage(cv, 0, 0);
        return Promise.resolve(c);
      }
    };
  }
  // @layer L2
  function pagRuntime() {
    return {
      frames: function () { return S.pagFile ? Math.round(S.pagFile.duration() / 1e6 * S.pagFile.frameRate()) : 0; },
      frame: function () {
        if (!S.pagView) return 0;
        var n = this.frames();
        return Math.min(Math.max(0, n - 1), Math.floor(S.pagView.getProgress() * n + 0.0001));
      },
      playing: function () { return !!S.pagView && S.pagView.isPlaying; },
      seek: function (f) {
        var n = this.frames(), c = capsNow(); if (!S.pagView || !n) return;
        S.pagView.setProgress(typeof c.timelineMap === 'function' ? c.timelineMap(f, n) : f / n);
      },
      playPause: function () { if (!S.pagView) return; if (S.pagView.isPlaying) S.pagView.pause(); else S.pagView.play(); },
      setPlaying: function (b) { if (S.pagView) { if (b) S.pagView.play(); else S.pagView.pause(); } },
      replay: function () { if (S.pagView) { S.pagView.stop(); S.pagView.play(); } },
      setLoop: function (b) { if (S.pagView) S.pagView.setRepeatCount(b ? 0 : 1); },
      setSpeed: function (x) { if (S.pagView) S.pagView.setMaxFrameRate(60 * x); },
      meta: function () { return S.pagFile ? S.pagFile.width() + '×' + S.pagFile.height() + ' · ' + S.pagFile.frameRate() + 'fps · PAG' : null; },
      canPick: function () { return false; },   /* WebGL 绘制缓冲不保留，当前 libpag 无 makeSnapshot */
      pick: function () { return Promise.reject(new Error('当前 PAG 内核不支持画面取色')); }
    };
  }
  // @layer L2
  var RUNTIMES = { json: jsonRuntime, image: imageRuntime, pag: pagRuntime };
  // @layer L2
  function runtimeNow() {
    if (!S.currentBackend) return null;
    var fn = RUNTIMES[S.currentBackend.id];      /* 未来后端：只有声明，无 runtime */
    return typeof fn === 'function' ? fn() : null;
  }
  // @layer L2
  function capsNow() { return S.currentBackend ? (CAPS[S.currentBackend.id] || {}) : {}; }
  // @layer L2
  function enabled(cap) { return !!capsNow()[cap]; }

  /* ============================================================
     L3 应用编排（唯一状态迁移与资源收尾）
     依赖方向：L5 → L3 → L2/L1/L0；L3→L4 仅用于触发投影
     ============================================================ */
  // @layer L3
  function transition(type, t) {
    /* 唯一状态写入点：迁移合法性由 L1 reduce 决定，此处只按 patch 落盘 */
    var patch = reduce(S, type, t || {});
    for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) S[k] = patch[k];
    return patch;
  }

  // @layer L3
  function endSession() {
    /* 编排层：资源与状态收尾，不碰 DOM */
    if (S.pickerAbort) { try { S.pickerAbort.abort(); } catch (e) {} transition('picker/clear'); }
    transition('confirm/clear');
    transition('pick/off');
    stopTick();
    var A = runtimeNow();
    if (A && typeof A.setPlaying === 'function') A.setPlaying(false);
    project('sessionEnd');                 /* L3→L4：编排触发投影，唯一允许的上行边 */
  }
  // @layer L3
  function requestConfirm(msg, onOk) {
    /* 确认意图的状态迁移归编排层；投影层只负责显示 */
    transition('confirm/request', { ok: onOk }); project('confirmShow', msg);
  }
  // @layer L3
  function endConfirm() { transition('confirm/clear'); }

  // @layer L3
  function newSession() { transition('session/next'); endSession(); }

  // @layer L3
  var BACKENDS = [
    { id: 'json', name: 'Lottie 动画', exts: '.json', accepts: '.json,application/json',
      magic: function (b) { return b[0] === 0x7b || b[0] === 0x5b; },
      phases: [], ensure: function () { return Promise.resolve(true); },
      /* 原 addJsonText 原样保留为 json 后端的解析 */
      parse: function (name, buf) {
        var data;
        try { data = JSON.parse(new TextDecoder().decode(buf)); }
        catch (e) { project('toast', '“' + name + '” 不是有效的 JSON 文件'); return null; }
        if (!isLottie(data)) { project('toast', '“' + name + '” 不是 Lottie 动画（缺少 layers）'); return null; }
        normalizeLottie(data);
        var ip = (typeof data.ip === 'number') ? data.ip : 0;
        var op = (typeof data.op === 'number') ? data.op : ip + 1;
        var frames = Math.max(1, Math.round(op - ip));
        var fr = (typeof data.fr === 'number' && data.fr > 0) ? data.fr : 30;
        return { name: name, backend: this, data: data, w: data.w, h: data.h, fr: fr, frames: frames, dur: frames / fr };
      },
      mount: function (it, e0) {
        var instance = lottie.loadAnimation({
          container: stageEl, renderer: 'svg', loop: chkLoop.checked, autoplay: true,
          animationData: it.data,
          rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: false, hideOnTransparent: false }
        });
        transition('anim/set', { value: instance });
        S.anim.setSpeed(parseFloat(selSpeed.value));
        S.anim.loop = chkLoop.checked;
        S.anim.addEventListener('enterFrame', onFrame);
        S.anim.addEventListener('DOMLoaded', function () { commit(e0, function () { project('playBtn'); project('timeline'); }); });
        S.anim.addEventListener('complete', onPlayState);
        S.anim.addEventListener('loopComplete', onPlayState);
        S.anim.addEventListener('data_failed', function () { commit(e0, function () { project('toast', '动画加载失败：' + it.name); }); });
        itemReady(it, e0);
      },
      dispose: function () {} },

    { id: 'image', name: '静态图片', exts: '.png .jpg .gif .webp', accepts: 'image/*',
      magic: function (b) {
        return (b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)
          || (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46)
          || (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50);
      },
      phases: [], ensure: function () { return Promise.resolve(true); },
      parse: function (name, buf) {
        return { name: name, backend: this, buf: buf, w: 0, h: 0, fr: 30, frames: 1, dur: 0 };
      },
      mount: function (it, e0) {
        var cv = document.createElement('canvas'); stageEl.appendChild(cv);
        createImageBitmap(new Blob([it.buf])).then(function (bmp) {
          cv.width = bmp.width; cv.height = bmp.height;      /* 契约：drawing buffer = 内容真实尺寸 */
          cv.getContext('2d').drawImage(bmp, 0, 0); bmp.close();
          itemReady(it, e0);
        });
        transition('anim/clear');
      },
      dispose: function () {} },

    { id: 'pag', name: 'PAG 动效', exts: '.pag', accepts: '.pag',
      magic: function (b) { return b[0] === 0x50 && b[1] === 0x41 && b[2] === 0x47 && b[3] === 0x01; },
      phases: ['还原内联字节', '装入 libpag', '编译 WebAssembly', '实例化内核'],
      ensure: function () {
        if (S.PAGSingleton) return Promise.resolve(S.PAGSingleton);
        return (async function () {
          var bin = pagWasmBytes();
          await loadClassic($('k-libpag').textContent);
          transition('pag/init', { value: await window.libpag.PAGInit({ wasmBinary: bin }) });
          return S.PAGSingleton;
        })();
      },
      parse: function (name, buf) {
        return { name: name, backend: this, buf: buf, w: 0, h: 0, fr: 30, frames: 1, dur: 0 };
      },
      mount: function (it, e0) {
        var PAG = S.PAGSingleton;
        PAG.PAGFile.load(it.buf.buffer.slice(it.buf.byteOffset, it.buf.byteOffset + it.buf.byteLength)).then(function (f) {
          var cv = document.createElement('canvas');
          cv.width = f.width(); cv.height = f.height();      /* 契约：drawing buffer = 内容真实尺寸 */
          stageEl.appendChild(cv);
          return PAG.PAGView.init(f, cv).then(function (v) {
            transition('pag/mounted', { file: f, view: v }); v.play();
            itemReady(it, e0);
          });
        }).catch(function (err) { project('toast', 'PAG 预览失败：' + err.message); });
        transition('anim/clear');
      },
      dispose: function () {
        try { if (S.pagView) S.pagView.destroy(); } catch (e) {}
        try { if (S.pagFile) S.pagFile.destroy(); } catch (e) {}
        transition('pag/clear');
      } }
  // @layer L3
  ];
  // @layer L3
transition('registry/init');

  // @layer L3
  async function ensureBackend(id) {
    var r = S.registry[id]; if (!r) return false;
    if (r.state === 'ready') return true;
    if (r.state === 'loading') return r.promise;
    r.state = 'loading'; r.phase = ''; project('modules');
    var token = ++S.loadSeq;                    /* 装入用局部令牌：准备资源 ≠ 新意图 */
    r.promise = (async function () {
      for (var i = 0; i < r.def.phases.length; i++) {
        r.phase = r.def.phases[i]; project('modules');
        await new Promise(function (res) { setTimeout(res, 0); });
        if (token !== S.loadSeq) { r.state = 'idle'; r.phase = ''; project('modules'); return false; }
      }
      try { await r.def.ensure(); r.state = 'ready'; }
      catch (err) { r.state = 'error'; r.phase = ''; project('modules'); return false; }
      r.phase = ''; project('modules'); return true;
    })();
    return r.promise;
  }
  // @layer L3
  function onModuleClick(id) {
    var r = S.registry[id]; if (r.state === 'loading') return;
    ensureBackend(id).then(function (ok) {
      if (!ok) { project('toast', r.def.name + ' 内核加载失败'); return; }
      var inp = document.createElement('input');
      inp.type = 'file'; inp.accept = r.def.accepts;
      inp.addEventListener('change', function () { addFiles(inp.files); });
      inp.click();
    });
  }
  // @layer L3
  async function warm() {
    for (var i = 0; i < BACKENDS.length; i++) {
      if (S.registry[BACKENDS[i].id].state !== 'ready') await ensureBackend(BACKENDS[i].id);
      await new Promise(function (res) { setTimeout(res, 0); });
    }
  }
  // @layer L3

  // @layer L3
  function scheduleWarm() {
    if (S.warmed) return; transition('warm/start');
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warm, { timeout: 1200 });
    else setTimeout(warm, 200);
  }
  // @layer L3
  function project(which, arg) {
    /* 唯一投影入口：编排/入口层只提交「投影哪一种」，一律传入状态快照 S */
    switch (which) {
      case 'toast':       toast(S, arg); break;
      case 'modules':     renderModules(S); break;
      case 'list':        renderList(S); break;
      case 'empty':       showEmpty(S); break;
      case 'bg':          setBg(S, arg); break;
      case 'custom':      applyCustom(S, arg); break;
      case 'confirmShow': showConfirm(S, arg); break;
      case 'confirmClose':closeConfirm(S, arg); break;
      case 'fit':         fitStage(S); break;
      case 'timeline':    syncTimeline(S, arg); break;
      case 'playBtn':     syncPlayBtn(S); break;
      case 'meta':        syncMeta(S, arg); break;
      case 'view':        syncView(S, arg); break;
      case 'controls':    bindControls(S); break;
      case 'sessionEnd':  syncSessionEnd(S); break;
      case 'pickOn':      syncPickOn(S); break;
      case 'drag':        syncDrag(S, arg); break;
      case 'stageShow':   syncStageShow(S, arg); break;
      case 'pickEndText': syncPickEndText(S); break;
      case 'pickScreenBtn': syncPickScreenBtn(S, arg); break;
      default: throw new Error('unknown projection: ' + which);
    }
  }
  // @layer L3
  function onFrame() { project('timeline'); }
  // @layer L3
  function onPlayState() { project('playBtn'); }

  // @layer L3
  function dispatch(t) {
    /* 唯一意图入口：L5 事件与程序化钩子都只提交意图，不直接改状态 / 不写 DOM */
    switch (t.type) {
      case 'app/warm':      scheduleWarm(); break;
      case 'app/modules':   project('modules'); break;
      case 'app/pickScreenCap': project('pickScreenBtn', t.value); break;
      case 'ui/module':     onModuleClick(t.id); break;
      case 'ui/open':       openPicker(); break;
      case 'ui/files':      addFiles(t.files); break;
      case 'ui/zoom':       setZoom(t.value); break;
      case 'ui/play': {
        var A = gate('playPause'); if (!A) break; A.playPause(); project('playBtn'); break;
      }
      case 'ui/replay': {
        var A = gate('replay'); if (!A) break; A.replay(); project('playBtn'); break;
      }
      case 'ui/loop': {
        var A = gate('loop'); if (!A) break; A.setLoop(t.value); break;
      }
      case 'ui/speed': {
        var A = gate('speed'); if (!A) break; A.setSpeed(t.value); break;
      }
      case 'ui/seekStart': {
        var A = gate('seek'); if (!A) break;
        transition('seek/begin', { value: A.playing() }); A.setPlaying(false); project('playBtn'); break;
      }
      case 'ui/seek': {
        var A = gate('seek'); if (!A) break;
        var f = t.value; A.seek(f); project('timeline', f); break;
      }
      case 'ui/seekEnd': {
        var A = gate('seek');
        if (A && S.wasPlaying) A.setPlaying(true);
        transition('seek/end'); project('playBtn'); break;
      }
      case 'ui/stageClick': {
        var e = t.e;
        if (!enabled('stageClick')) break;
        if (e.target.closest('#emptyState') || e.target.closest('button')) break;
        dispatch({ type: 'ui/play' }); break;
      }
      case 'ui/bg':         project('bg', t.value); break;
      case 'ui/bgCustom':   project('bg', 'custom'); break;
      case 'ui/pickScreen': {
        try {
          var e0 = S.epoch;
          transition('picker/set', { value: new AbortController() });
          new window.EyeDropper().open({ signal: S.pickerAbort.signal }).then(function (res) {
            commit(e0, function () { if (res && res.sRGBHex) project('custom', res.sRGBHex); });
          }).catch(function () {});
        } catch (e) { project('toast', '吸色不可用，请用「画面取色」'); }
        break;
      }
      case 'ui/pickStage': {
        var A = gate('pickColor');
        if (!A || !A.canPick()) { project('toast', '当前画面无法取色'); break; }
        transition('pick/on'); project('pickOn');
        break;
      }
      case 'ui/pickAt': {
        var e = t.e;
        if (!S.picking) break;
        e.stopPropagation(); e.preventDefault();
        var box = stageEl.querySelector('svg');
        if (!box) { endPick(); break; }
        var r = box.getBoundingClientRect();
        var x = e.clientX - r.left, y = e.clientY - r.top;
        if (x < 0 || y < 0 || x > r.width || y > r.height) { endPick(); break; }
        var e0 = S.epoch;
        snapshotCanvas().then(function (cv) {
          commit(e0, function () {
            var hex = hexAt(cv, x * cv.width / r.width, y * cv.height / r.height);
            endPick(); project('custom', hex);
          });
        }).catch(function () { commit(e0, function () {
          endPick(); project('toast', '当前画面无法取色，请改用颜色选择器');
        }); });
        break;
      }
      case 'ui/clear': {
        if (S.items.length) requestConfirm('将移除已加载的 ' + S.items.length + ' 个文件，此操作不可撤销。', clearAll);
        break;
      }
      case 'ui/confirmCancel': endConfirm(); project('confirmClose'); break;
      case 'ui/confirmOk': {
        var ok = S.pendingConfirm; endConfirm();
        project('confirmClose', ok);
        break;
      }
      case 'ui/dragEnter': {
        var e = t.e; e.preventDefault();
        if (!hasFiles(e)) break;
        transition('drag/inc'); project('drag', true); break;
      }
      case 'ui/dragOver': {
        var e = t.e; e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; break;
      }
      case 'ui/dragLeave': {
        var e = t.e; e.preventDefault();
        transition('drag/dec');
        if (!S.dragDepth) project('drag', false); break;
      }
      case 'ui/drop': {
        var e = t.e; e.preventDefault();
        transition('drag/clear'); project('drag', false);
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
        break;
      }
      case 'ui/key': {
        var e = t.e;
        if (e.target && (e.target.tagName === 'INPUT' && e.target.type !== 'range' || e.target.tagName === 'SELECT')) {
          if (e.code !== 'F11' && e.code !== 'Escape') break;
        }
        if (e.code === 'F11') {
          e.preventDefault();
          if (document.fullscreenElement) document.exitFullscreen();
          else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
          break;
        }
        if (e.code === 'Escape') {
          newSession();
          if (document.fullscreenElement) document.exitFullscreen();
          break;
        }
        if (e.code === 'Space') { if (!enabled('keySpace')) break; e.preventDefault(); dispatch({ type: 'ui/play' }); }
        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          var A = gate('keyArrows'); if (!A) break;
          e.preventDefault();
          var n = A.frames(); if (!n) break;
          var next = Math.min(n - 1, Math.max(0, A.frame() + (e.code === 'ArrowRight' ? 1 : -1)));
          A.seek(next); project('playBtn'); project('timeline');
        }
        break;
      }
      case 'ui/listClick': {
        var e = t.e;
        var row = e.target.closest('.fileitem'); if (!row) break;
        var i = +row.getAttribute('data-index');
        if (e.target.closest('.fdel')) removeItem(i); else selectItem(i);
        break;
      }
      default: throw new Error('unknown intent: ' + t.type);
    }
  }

  // @layer L3
  function addFiles(fileList) {
    var e0 = S.epoch;
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    var pending = files.length;
    var firstNew = -1;
    var okCount = 0;

    files.forEach(function (f) {
      if (f.size > 80 * 1024 * 1024) {
        project('toast', '“' + f.name + '” 超过 80MB，已跳过');
        if (--pending === 0) finish();
        return;
      }
      var reader = new FileReader();
      reader.onload = async function () {
        if (!commit(e0, function () {})) return;
        var buf = new Uint8Array(reader.result);
        var reg = detect(buf);
        if (!reg) { project('toast', '“' + f.name + '” 无法识别文件内容');
          commit(e0, function () { if (--pending === 0) finish(); }); return; }
        var t0 = Date.now(), shown = false;
        var timer = setTimeout(function () {
          if (reg.state === 'loading' && commit(e0, function () {})) {
            shown = true; project('toast', reg.def.name + ' 内核还在加载中 · ' + (reg.phase || '准备') +
              ' · 已用 ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
          }
        }, 100);
        var tick = setInterval(function () {
          if (reg.state !== 'loading') { clearInterval(tick); return; }
          if (shown) project('toast', reg.def.name + ' 内核还在加载中 · ' + (reg.phase || '准备') +
            ' · 已用 ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
        }, 300);
        var ready = await ensureBackend(reg.def.id);
        clearTimeout(timer); clearInterval(tick);
        if (!commit(e0, function () {})) return;
        if (!ready) { project('toast', reg.def.name + ' 内核不可用'); commit(e0, function () { if (--pending === 0) finish(); }); return; }
        var it = reg.def.parse(f.name, buf);
        commit(e0, function () {
          if (it) { S.items.push(it); okCount++; if (firstNew < 0) firstNew = S.items.length - 1; }
          if (--pending === 0) finish();
        });
      };
      reader.onerror = function () { commit(e0, function () {
        project('toast', '读取 “' + f.name + '” 失败');
        if (--pending === 0) finish();
      }); };
      reader.readAsArrayBuffer(f);
    });

    function finish() {
      commit(e0, function () {
        project('list');
        if (firstNew >= 0) selectItem(firstNew);
      });
    }
  }
  // @layer L3
  function addJsonText(name, text) {   /* 保留：供既有 __futureLoad 等路径使用 */
    var r = S.registry.json; return !!r.def.parse(name, new TextEncoder().encode(text));
  }

  // @layer L3
  function removeItem(i) {
    S.items.splice(i, 1);
    if (S.items.length === 0) {
      transition('current/reset');
      destroyAnim();
      project('list');
      project('empty');
      return;
    }
    if (S.current === i) {
      transition('current/reset');
      project('list');
      selectItem(Math.min(i, S.items.length - 1));
    } else {
      if (S.current > i) transition('current/dec');
      project('list');
    }
  }

  // @layer L3
  function clearAll() {
    newSession();
    transition('items/clear');
    transition('current/reset');
    destroyAnim();
    project('list');
    project('empty');
  }

  // @layer L3
  function selectItem(i) {
    var e0 = S.epoch;    if (i < 0 || i >= S.items.length) return;
    transition('current/select', { index: i });
    var it = S.items[i];
    project('list');

    destroyAnim();
    project('stageShow', it);

    transition('backend/select', { value: it.backend });
    it.backend.mount(it, e0);      /* 所有 DOM 状态由 itemReady → syncView 落地 */
  }


  // @layer L3
  function gate(cap) { return enabled(cap) ? runtimeNow() : null; }
  // @layer L3
  function endPick() {
    if (S.picking) endSession();          // 与 Escape / 清空共用同一收尾
    else project('pickEndText');
  }
  // @layer L3
  window.__futureLoad = function (name, delay) {
    var e0 = S.epoch;
    setTimeout(function () {
      commit(e0, function () {
        var dt = new DataTransfer();
        dt.items.add(new File([JSON.stringify({
          v:'5.12.2',fr:30,ip:0,op:60,w:200,h:200,nm:name,ddd:0,assets:[],
          layers:[{ddd:0,ind:1,ty:4,nm:'r',sr:1,ks:{o:{a:0,k:100},r:{a:0,k:0},p:{a:0,k:[100,100,0]},a:{a:0,k:[0,0,0]},s:{a:0,k:[100,100,100]}},ao:0,
            shapes:[{ty:'gr',it:[{ty:'rc',d:1,s:{a:0,k:[80,80]},p:{a:0,k:[0,0]},r:{a:0,k:8}},{ty:'fl',c:{a:0,k:[.8,.5,.3,1]},o:{a:0,k:100},r:1},{ty:'tr',p:{a:0,k:[0,0]},a:{a:0,k:[0,0]},s:{a:0,k:[100,100]},r:{a:0,k:0},o:{a:0,k:100},sk:{a:0,k:0},sa:{a:0,k:0}}]}],ip:0,op:60,st:0,bm:0}]})], name + '.json', {type:'application/json'}));
        window.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
      });
    }, delay || 120);
  };

  // @layer L3
  function itemReady(it, e0) { commit(e0, function () { project('view', it); startTick(); }); }

  // @layer L3
  function setZoom(v) { transition('zoom/set', { value: v }); project('fit'); }
  // @layer L3
  function startTick() {
    stopTick(); transition('tick/start', { epoch: S.epoch });
    var c = capsNow(); if (c.drive !== 'poll') return;      /* event 由内核 enterFrame 调 syncTimeline */
    var loop = function () {
      if (S.epoch !== S.tickEpoch) { transition('tick/clear'); return; }     /* 换代即自停，驱动归属会话 */
      var A = runtimeNow();
      if (A) {
        var f = A.frame();
        if (f !== S.lastFrame) { transition('tick/frame', { value: f }); project('timeline', f); project('playBtn'); }
      }
      transition('tick/set', { value: requestAnimationFrame(loop) });
    };
    transition('tick/set', { value: requestAnimationFrame(loop) });
  }

  /* ============================================================
     L4 投影 / 渲染（只读状态，只写 DOM）
     依赖方向：L5 → L3 → L2/L1/L0；L3→L4 仅用于触发投影
     ============================================================ */
  // @layer L4
  function toast(s, msg) {
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    toastWrap.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .25s';
      el.style.opacity = '0';
      setTimeout(function () { el.remove(); }, 260);
    }, 3200);
  }

  // @layer L4
  function renderModules(s) {
    var box = $('modules'); if (!box) return; box.textContent = '';
    BACKENDS.forEach(function (be) {
      var r = s.registry[be.id];
      var btn = document.createElement('button');
      btn.className = 'mod'; btn.dataset.id = be.id; btn.dataset.state = r.state;
      var st = ({ idle: '点击加载', loading: '正在加载' + (r.phase ? ' · ' + r.phase : ''),
                  ready: '已就绪 · 点击打开', error: '加载失败 · 点击重试' })[r.state];
      btn.innerHTML = '<span class="nm">' + be.name + '</span><span class="ext">' + be.exts +
        '</span><span class="st">' + st + '</span>';
      box.appendChild(btn);
    });
  }
  // @layer L4
  function renderList(s) {
    sidebar.classList.toggle('show', s.items.length > 0);
    listCount.textContent = '已加载 ' + s.items.length + ' 个';
    fileListEl.innerHTML = '';
    s.items.forEach(function (it, i) {
      var row = document.createElement('div');
      row.className = 'fileitem' + (i === s.current ? ' active' : '');
      row.title = it.name;
      row.setAttribute('data-index', i);
      var nm = document.createElement('span');
      nm.className = 'fname'; nm.textContent = it.name;
      var del = document.createElement('span');
      del.className = 'fdel'; del.textContent = '×'; del.title = '从列表移除';
      row.appendChild(nm); row.appendChild(del);
      fileListEl.appendChild(row);
    });
  }
  // @layer L4
  function showEmpty(s) {
    emptyState.classList.remove('hidden');
    controls.classList.add('hidden');
    metaLine.classList.add('hidden');
    document.title = '本地预览器';
  }

  // @layer L4
  function setBg(s, name) {
    stageWrap.classList.remove('dark', 'light', 'checkered', 'custom');
    stageWrap.classList.add(name);
    if (name === 'custom') stageWrap.style.backgroundColor = $('inpBgColor').value;
    else stageWrap.style.backgroundColor = '';
    document.querySelectorAll('.bgbtn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.bg === name);
    });
  }
  // @layer L4
  function applyCustom(s, hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return false;
    inpBgColor.value = hex.toLowerCase();
    setBg(s, 'custom');
    return true;
  }
  // @layer L4
  function showConfirm(s, msg) {
    $('confirmDesc').textContent = msg;
    modal.hidden = false;
    $('confirmCancel').focus();
  }
  // @layer L4
  function closeConfirm(s, after) {
    modal.hidden = true;
    if (after) after();
    var back = $('btnClear');
    if (!back.offsetParent) back = $('btnOpen');
    back.focus();
  }
  // @layer L4
  function fitStage(s) {
    var el = stageEl.querySelector('canvas, svg');
    if (!el || !capsNow().fit) return;
    var bw = +(el.getAttribute('width')) || el.width || 0;
    var bh = +(el.getAttribute('height')) || el.height || 0;
    if (s.zoom === 'adapt') {
      /* 保留各载体原生 contain：svg 用 lottie-web 的 100% + preserveAspectRatio，
         canvas 用 max-* 等比约束；不把 svg 压成属性尺寸。 */
      el.style.maxWidth = '100%'; el.style.maxHeight = '100%';
      if (el.tagName === 'svg') { el.style.width = '100%'; el.style.height = '100%'; }
      else { el.style.width = 'auto'; el.style.height = 'auto'; }
    } else {
      el.style.maxWidth = 'none'; el.style.maxHeight = 'none';
      el.style.width = Math.round(bw * parseFloat(s.zoom)) + 'px';
      el.style.height = Math.round(bh * parseFloat(s.zoom)) + 'px';
    }
    return { tag: el.tagName, base: [bw, bh], zoom: s.zoom,
             attr: [el.width || 0, el.height || 0],
             css: [Math.round(el.getBoundingClientRect().width), Math.round(el.getBoundingClientRect().height)] };
  }
  // @layer L4
  function syncTimeline(s, f) {
    var A = runtimeNow(), c = capsNow();
    var n = (c.timeline && A) ? A.frames() : 0;
    $('frameRow').hidden = !n;       /* 无时间轴整行隐藏（唯一的 hidden 写点） */
    if (!n) {
      lbl.textContent = '静态图片';
      rng.setAttribute('aria-valuetext', '静态图片，无时间轴');
      return;
    }
    rng.min = 0; rng.max = n - 1;
    var v = (typeof f === 'number') ? f : A.frame();
    v = Math.min(n - 1, Math.max(0, v));
    rng.value = v;
    lbl.textContent = '帧 ' + v + ' / ' + (n - 1);
    rng.setAttribute('aria-valuetext', '第 ' + (v + 1) + ' 帧，共 ' + n + ' 帧');
    return v;
  }
  // @layer L4
  function syncPlayBtn(s) {
    /* 无条件写文案：能力不可用时也必须复位（旧 syncControls 的职责） */
    var A = enabled('playPause') ? runtimeNow() : null;
    btnPlay.textContent = A && A.playing() ? '暂停' : '播放';
  }
  // @layer L4
  function syncMeta(s, it) {
    /* 元信息与标题并入同一同步面，mount 不再各自写 DOM */
    if (it && it.name) {
      animName.textContent = it.name.replace(/\.[^.]+$/, '');
      document.title = it.name + ' - 本地预览器';
    }
    var A = runtimeNow(), m = A && A.meta(it);
    if (m) animMeta.textContent = m;
  }
  // @layer L4
  function syncView(s, it, f) {
    bindControls(s); fitStage(s); syncTimeline(s, f); syncPlayBtn(s); syncMeta(s, it);
  }
  // @layer L4
  function bindControls(s) {
    var caps = capsNow(), seen = new Set(), bound = 0;
    for (var id in CONTROL_CAPS) {
      var cap = CONTROL_CAPS[id], el = $(id);
      if (!el || id === 'keySpace' || id === 'keyArrows') continue;
      var on = !!caps[cap];
      if ('disabled' in el) el.disabled = !on;
      el.setAttribute('aria-disabled', on ? 'false' : 'true');
      seen.add(el); bound++;
    }
    /* DOM 声明的控件（含未来新增）同样按 caps 自动绑定；与主循环去重 */
    document.querySelectorAll('[data-cap]').forEach(function (el) {
      if (seen.has(el)) return;
      var on = !!caps[el.getAttribute('data-cap')];
      if ('disabled' in el) el.disabled = !on;
      el.setAttribute('aria-disabled', on ? 'false' : 'true');
      seen.add(el); bound++;
    });
    return bound;
  }

  /* ============================================================
     L5 入口 / 事件（只做分发与测试出口）
     依赖方向：L5 → L3 → L2/L1/L0；L3→L4 仅用于触发投影
     ============================================================ */
  // @layer L4
  function syncPickScreenBtn(s, on) { btnPick.hidden = !on; }
  // @layer L4
  function syncPickOn(s) {
    document.body.classList.add('picking');
    document.querySelector('.drop-overlay').textContent = '点击画面任意处取色 · Esc 取消';
  }
  // @layer L4
  function syncDrag(s, on) {
    if (on) document.body.classList.add('dragging');
    else document.body.classList.remove('dragging');
  }
  // @layer L4
  function syncStageShow(s, it) {
    emptyState.classList.add('hidden');
    controls.classList.remove('hidden');
    metaLine.classList.remove('hidden');
    if (it && it.name) {
      animName.textContent = it.name.replace(/\.[^.]+$/, '');
      document.title = it.name + ' - 本地预览器';
    }
  }
  // @layer L4
  function syncPickEndText(s) {
    document.querySelector('.drop-overlay').textContent = '松开鼠标，载入文件';
  }
  // @layer L4
  function syncSessionEnd(s) {
    /* 会话收尾的投影：模态 / 取色态 / 播放按钮，只读状态，只写 DOM */
    document.body.classList.remove('picking');
    document.querySelector('.drop-overlay').textContent = '松开鼠标，载入文件';
    if (modal && !modal.hidden) {
      modal.hidden = true;
      var back = $('btnClear');
      if (!back.offsetParent) back = $('btnOpen');
      back.focus();
    }
    syncPlayBtn(s);
  }

  // @layer L5
  window.addEventListener('load', function () { dispatch({ type: 'app/warm' }); });

  // @layer L5
  $('selZoom').addEventListener('change', function () { dispatch({ type: 'ui/zoom', value: this.value }); });
  // @layer L5
  btnPlay.addEventListener('click', function () { dispatch({ type: 'ui/play' }); });
  // @layer L5
  btnReplay.addEventListener('click', function () { dispatch({ type: 'ui/replay' }); });
  // @layer L5
  chkLoop.addEventListener('change', function () { dispatch({ type: 'ui/loop', value: chkLoop.checked }); });
  // @layer L5
  selSpeed.addEventListener('change', function () { dispatch({ type: 'ui/speed', value: parseFloat(selSpeed.value) }); });
  // @layer L5
  rng.addEventListener('pointerdown', function () { dispatch({ type: 'ui/seekStart' }); });
  // @layer L5
  rng.addEventListener('input', function () { dispatch({ type: 'ui/seek', value: parseInt(rng.value, 10) }); });
  // @layer L5
  window.addEventListener('pointerup', function () { dispatch({ type: 'ui/seekEnd' }); });
  // @layer L5
  stageWrap.addEventListener('click', function (e) { dispatch({ type: 'ui/stageClick', e: e }); });
  // @layer L5
  document.querySelectorAll('.bgbtn').forEach(function (b) {
    b.addEventListener('click', function () { dispatch({ type: 'ui/bg', value: b.dataset.bg }); });
  });
  // @layer L5
  project('bg', 'checkered');

  // @layer L5
  inpBgColor.addEventListener('input', function () { dispatch({ type: 'ui/bgCustom' }); });
  // @layer L5
  inpBgColor.addEventListener('change', function () { dispatch({ type: 'ui/bgCustom' }); });

  // @layer L5
  if (typeof window.EyeDropper === 'function') {
    btnPick.addEventListener('click', function () { dispatch({ type: 'ui/pickScreen' }); });
    dispatch({ type: 'app/pickScreenCap', value: true });
  } else {
    dispatch({ type: 'app/pickScreenCap', value: false });
  }

  // @layer L5
  btnPickStage.addEventListener('click', function () { dispatch({ type: 'ui/pickStage' }); });
  // @layer L5
  stageWrap.addEventListener('click', function (e) { dispatch({ type: 'ui/pickAt', e: e }); }, true);


  // @layer L3
  function openPicker() { fileInput.value = ''; fileInput.click(); }
  // @layer L5
  $('btnOpen').addEventListener('click', function () { dispatch({ type: 'ui/open' }); });
  // @layer L5
  $('btnOpen2').addEventListener('click', function () { dispatch({ type: 'ui/open' }); });
  // @layer L5
  fileInput.addEventListener('change', function () { dispatch({ type: 'ui/files', files: fileInput.files }); });

  // @layer L5
  $('btnClear').addEventListener('click', function () { dispatch({ type: 'ui/clear' }); });
  // @layer L5
  $('confirmCancel').addEventListener('click', function () { dispatch({ type: 'ui/confirmCancel' }); });
  // @layer L5
  $('confirmOk').addEventListener('click', function () { dispatch({ type: 'ui/confirmOk' }); });
  // @layer L5
  modal.querySelector('.modal-mask').addEventListener('click', function () { dispatch({ type: 'ui/confirmCancel' }); });

  // @layer L5
  window.addEventListener('dragenter', function (e) { dispatch({ type: 'ui/dragEnter', e: e }); });
  // @layer L5
  window.addEventListener('dragover', function (e) { dispatch({ type: 'ui/dragOver', e: e }); });
  // @layer L5
  window.addEventListener('dragleave', function (e) { dispatch({ type: 'ui/dragLeave', e: e }); });
  // @layer L5
  window.addEventListener('drop', function (e) { dispatch({ type: 'ui/drop', e: e }); });

  // @layer L5
  window.addEventListener('keydown', function (e) { dispatch({ type: 'ui/key', e: e }); });

  // @layer L5
  window.Cap = {
    flavour: 'capability-matrix',
    CAPS: CAPS, CONTROL_CAPS: CONTROL_CAPS,
    bindControls: function () { return project('controls'); }, capsNow: capsNow, enabled: enabled,
    declareFuture: function (be) {
      BACKENDS.push(be); transition('registry/add', { id: be.id, def: be });
      CAPS[be.id] = be.caps || {};       /* 声明即生效 */
      project('modules'); return BACKENDS.length;
    },
    bindings: function () { return document.querySelectorAll('[data-cap]').length; },
    caps: function () { return capsNow(); },
    useBackend: function (id) { var r = S.registry[id]; if (!r) return false;
      transition('backend/use', { value: r.def }); project('view', { name: id }); startTick(); return true; },
    frame: function () { var A = runtimeNow(); return A ? A.frame() : 0; },
    frames: function () { var A = runtimeNow(); return A ? A.frames() : 0; },
    bindingCount: function () { var n = 0; document.querySelectorAll('[data-cap]').forEach(function (e) {
      if (e.hasAttribute('aria-disabled')) n++; }); return n; },
    syncView: function (it) { return project('view', it); }, startTick: startTick,
    syncTimeline: function (f) { return project('timeline', f); },
    tickEpoch: function () { return S.tickEpoch; },
    setZoom: setZoom, zoomNow: function () { return S.zoom; },
    fitStage: function () { return project('fit'); },
    contract: function () { var c = capsNow(); return { fit: c.fit, drive: c.drive,
      map: typeof c.timelineMap === 'function' ? c.timelineMap(14, 28) : null }; }
  };

  // @layer L5
  window.__epoch = function () { return S.epoch; };
  // @layer L5
  window.addEventListener('load', function () { dispatch({ type: 'app/modules' }); });
  // @layer L5
  fileListEl.addEventListener('click', function (e) { dispatch({ type: 'ui/listClick', e: e }); });
  window.addEventListener('load', function () {
    var box = $('modules'); if (!box) return;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.mod');
      if (b) dispatch({ type: 'ui/module', id: b.dataset.id });
    });
  });
  // @layer L5
  window.MultiFormat = { registry: S.registry, BACKENDS: BACKENDS, detect: detect,
    ensureBackend: ensureBackend, addFiles: addFiles,
    renderModules: function () { return project('modules'); },
    warm: warm, getLoadSeq: function () { return S.loadSeq; },
    declareFuture: function (be) { BACKENDS.push(be); transition('registry/add', { id: be.id, def: be }); project('modules'); return BACKENDS.length; } };


})();