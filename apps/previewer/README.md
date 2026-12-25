# 本地预览器 · 本地单文件工具

一个入口，按文件**真实内容**（魔数）路由并预览 Lottie JSON、PAG 动效与静态图片。零依赖、零联网、`file://` 双击即用；框架先显示，解码后端在空闲期后台装入，也可点下方模块卡按需装入。

双击 `本地预览器.html`（或在线打开 https://simiely.github.io/local-html-tools/apps/previewer/本地预览器.html ）→ 拖入文件、点「打开」选择，或点击下方模块卡 → 自动按内容识别并预览。支持多文件列表、播放/暂停/重播/循环/倍速、逐帧（方向键与细线进度条）、百分比缩放（默认自适应）、三档背景、自定义背景色与吸色、自写清空确认弹窗、Esc 取消取色/会话。

## 支持格式

| 后端 | 识别 | 渲染 |
|---|---|---|
| Lottie 动画 | JSON 结构（不以扩展名为准） | lottie-web 5.12.2 → SVG |
| 静态图片 | PNG / JPEG / WebP 等魔数 | `createImageBitmap` → canvas |
| PAG 动效 | `PAG\x01` 文件头 | libpag Web SDK → WebGL canvas |

新增格式：在 `src/app.js` 的 `BACKENDS` 注册表加一条声明（签名、阶段、loader、能力边界），`build.py` 重跑即可；切换脚本、控件、投影、门禁均由声明派生，不写第二份清单。

## 构建链（唯一定义点）

- `src/shell.html` — 内联内核/样式模板，唯一占位符 `/*__APP_JS__*/`
- `src/app.js` — L0–L5 分层可编辑源：L0 声明、L1 纯逻辑、L2 适配器、L3 编排、L4 投影、L5 入口
- `build.py` — 只做一处占位符内联，替换式补丁语句 0
- `verify_layers.py` — R1–R8 静态分层门禁 + 11 项负对照

```bash
python build.py && python verify_layers.py && python verify_layers.py --self-test
```

不变量：单一状态对象 `S`、唯一状态写入点 `transition`、唯一意图入口 `dispatch`、唯一投影入口 `project`；路由主链 `拖入/点击 → dispatch → transition → reduce → S → project → sync*`。

## 许可

内联 lottie-web 5.12.2（MIT）与 libpag Web SDK（Apache-2.0，见 [LICENSE.txt](LICENSE.txt) / [NOTICE.txt](NOTICE.txt)）。分发时请保留本目录许可文件。

## 边界

- 4.33 MB 单文件，启动阶段有一次性长任务（内联 wasm 解码）；稳态无长任务。
- 带 BMP 预合成序列帧的 PAG 在部分内核需额外软解器，不承诺；WebGL canvas 不保留绘制缓冲，「画面取色」如实禁用，EyeDropper 按能力检测显隐。
- 实测环境为 Chromium 156 headless；Mac Safari / Windows Firefox / 鸿蒙 ArkWeb 真机矩阵未覆盖。
