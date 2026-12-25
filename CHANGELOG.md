# CHANGELOG

本文件按版本分节，不拆分（单项目规范 §二）。

## v1.6.1 — 2026-12-26（CI 环境漂移修复与教研判据校正）

### Fixed

- 三个新专项脚本硬编码本机 Chromium 路径（`/usr/local/bin/chromium`），CI 上 `CHROMIUM_PATH` 指向 Playwright 缓存、本机路径不存在 → K22/K23/K24 启动失败；统一改为 `CHROMIUM_PATH` 优先、本机路径回退的 `EXE` 常量，并顺手修掉既有 `test_image_fidelity.cjs` 的隐式 `undefined` 回退
- `tests/reports/` 被 `.gitignore` 排除且未入库，CI checkout 后目录不存在 → K21 打印 22/22 PASS 后写结果文件抛错；改为 `mkdirSync(..., {recursive:true})`
- `tests/test_pag_player.cjs` 的 WebGL 截图差分用 `numpy`，但 `requirements.txt` 只声明了 Pillow → K14 自 v1.5.0 起在 CI 常红（本地已装故全绿）；补 `numpy>=1.26` 声明
- 教研门禁 G4 判据要求 Esc 后帧号严格等于 Esc 前帧号，把事件与 rAF 之间一帧合法竞态误判为缺陷（负载下偶发 8/9）；改为「Esc 之后采样恒定且与最终帧/rng 一致」，G5 增加「等首帧真正推进后再采样」，连跑 4 次 9/9

### Added

- `verify-standard.py` 常驻「所有 chromium.launch 脚本必须使用 CHROMIUM_PATH」「截图差分依赖须在 requirements 声明」2 条断言，正对照 15 → **17 项全红**
- `gate_release.py` 失败时打印脚本内部 FAIL 行（不再只看输出尾部 8 行），便于 CI 定位

### 边界

- 与功能无关：产品哈希仍为 `b3f4d80c…`，门户 2 卡片与线上内容不变；仅修 CI 与测试环境口径

## v1.6.0 — 2026-12-24（统一本地预览器上线：合并多格式入口与分层重构）

### Added

- `apps/previewer/本地预览器.html`（4.33 MB）：一个入口按文件真实内容（魔数）路由 Lottie JSON / PAG 动效 / 静态图片；框架先显示，解码后端在空闲期后台装入或点下方模块卡装入，未就绪给临时阶段提示（100ms 静默期）；复用 `epoch + commit + endSession` 会话所有权、`BackendRegistry` 后端注册表、`CapabilityMatrix` 能力声明与 `RenderContract` 渲染契约
- 构建链入库：`apps/previewer/src/shell.html`（内联内核与样式模板）、`src/app.js`（L0–L5 分层可编辑源，62 函数）、`build.py`（仅 1 处占位符内联，替换式补丁语句 0）、`verify_layers.py`（R1–R8 静态分层门禁 + 11 项负对照）
- `tests/test_previewer.cjs`（22 项）、`tests/test_preview_multiformat.cjs`（27 项）、`tests/test_preview_display.cjs`（18 项）、`tests/gate_research.cjs`（9 项）收进仓库并接进 `gate_release.py`；`tests/fixtures/wide_2130x474.png` 作为显示契约夹具入库
- `apps/previewer/LICENSE.txt` / `NOTICE.txt`：随单文件分发的 libpag Apache-2.0 许可证与归属说明

### Changed

- 门户 3 → **2 个工具**：Lottie 播放器与 PAG 播放器两张卡片合并为「本地预览器」一张，新增 `#ui-preview` 自身界面 SVG，删除 3 个只属于旧工具的 symbol；`data-tools`、README 清单、`schema/sources.json`、首图序号同步
- 旧播放器文件保留在 `apps/` 供回溯，不再作为门户入口、不列入程序清单（README 已写明）
- 发布门禁 24 → **31 步**（K18 分层门禁、K19 负对照、K20 构建幂等、K21 预览器专项、K22 多格式、K23 显示、K24 教研门禁）；AGENTS 常用命令与 CI step 名同步

### 边界

- 4.33 MB 单文件与启动阶段一次性长任务（内联 wasm 解码）；BMP 预合成类 PAG、WebGL 画面取色不可用；Mac Safari / Windows Firefox / 鸿蒙 ArkWeb 真机矩阵空白。全部实测在 Chromium 156 headless + 已枚举失效类内成立

## v1.5.1 — 2026-12-24（会话所有权修复与常驻测试）

### Fixed

- 内核一个根因带出 3 个可复现缺陷：换代粒度从「清空」提升为「每个新意图」，`openAt` 入口 `newEpoch()`，异步结果携发起时 `e0` 只经 `commit(e0, fn)` 落地，EyeDropper 改用 `e0`、`setPlaying` 同会话唯一驱动，`endSession` 对打开的模态也归还焦点。修复后同代连切 `PAGView/canvas` 恒 1、过期吸色不污染新会话、重复播放每帧仅 1 个 rAF 回调
- 上游骨架两处缺陷在两个工具同时修：`.fdel` 命中区 24×16 → **24×24**（WCAG 2.5.8 AA）；模态关闭后焦点归还 `btnClear`（不可见时转交 `btnOpen`），不再停在已隐藏的 `confirmCancel`

### Added

- `tests/test_pag_contract.cjs`（23 项）：5 缺陷复验 + **5/5 变异全杀**（从当前产品动态生成，含换代/吸色 e0/唯一驱动/焦点/骨架尺寸）+ 新增入口考验 1/3/5/10 + 上游 Lottie 交叉 + 构建接线静态可核查
- `tests/test_pag_perf.cjs`（23 项）：空白页对照、长任务分阶段台账、稳态 60 次 rAF/秒与 DOM 写、CLS/INP、4 背景组合态对比度、目标尺寸、CSS 命中率与未命中规则归类、4 视口
- `verify-standard.py` 常驻「会话换代接线 / 吸色携 e0 / 骨架目标尺寸两工具同时满足」3 条断言与 2 项正对照

### Changed

- 发布门禁 22 → **24 步**（K16 会话所有权契约、K17 性能与 UI 组合态）；AGENTS 常用命令与 CI step 名同步

### 边界

- 启动阶段 50 / 102 / 65 ms 长任务（2.85 MiB wasm 内联解码与首次 flush）、带 BMP 序列帧的 PAG 兼容性、WebGL 画面取色不可用、鸿蒙 ArkWeb 真机矩阵空白，仍为已登记的受控边界，未硬修

## v1.5.0 — 2026-12-24（新增 PAG 播放器与门户第三张卡片）

### Added

- `apps/pag-player/PAG播放器.html`：独立单文件 PAG 播放器（3.79 MiB），内联 libpag 4.1.8 Web SDK（`libpag.min.js` + `libpag.wasm` 经 Base64 内联），`PAGInit({wasmBinary})` 不经 fetch，`file://` 双击即用、零联网；UI 骨架与 Lottie 播放器 CSS 逐字节一致，复用 `epoch + commit + endSession` 会话世代并把 `PAGView/PAGFile.destroy()` 纳入资源账本
- `apps/pag-player/LICENSE.txt` / `NOTICE.txt`：libpag Apache-2.0 完整许可证与第三方组件清单、归属与内联修改说明
- 门户第三张卡片 + `#i-pag` 图标 + `#ui-pag` 自身界面 SVG；`data-tools` 2→3、README 清单加行、`schema/sources.json` 登记新真源、首图序号 1/3
- `tests/test_pag_player.cjs`（58 项专项）与 `tests/test_portal.cjs`（门户实测）收进仓库并接进 `gate_release.py` / CI；`tests/fixtures/like.pag` 作为输入夹具白名单入库
- `docs/问题记录/08-wasm内联与WebGL取色边界.md`：一坑一篇记录 wasm 内联加载路径、WebGL 绘制缓冲不保留、类名第二份事实与帧刻度分母

### Changed

- 发布门禁 20 → 22 步；AGENTS 常用命令与 CI step 名同步；`verify-standard.py` 正对照用例同步到 `data-tools="3"` 与 22/22
- DEVELOPMENT 问题记录索引挂第 8 篇；`docs/index.md` 同步；生成物由 `generate.py --write` 重建

### 边界

- 官方 libpag Web 兼容表未列鸿蒙 ArkWeb；带 BMP 序列帧的 PAG 在 Firefox / iOS Safari / 部分 Android 浏览器存在已知限制，真机矩阵未测
- 「画面取色」因 WebGL canvas 不保留绘制缓冲而如实隐藏；保底通道为 `<input type="color">`，增强通道为 EyeDropper（能力检测）
- 实测环境为 Chromium 156 headless；体积约为 Lottie 播放器的 11.7 倍，`PAGInit` 约 51 ms

## v1.4.3 — 2026-12-24（文档维护与知识沉淀，仅本地整理）

### Changed

- 消除文档漂移：AGENTS 常用命令「17/17 发布门禁」→「20/20 发布门禁（20 步，唯一调度入口）」；CI step 名 `Release gate (17 checks, single entry)` → `Release gate (single entry, 20 checks)`
- AGENTS 约定补两条：一坑一篇进 `docs/问题记录/`（`kind: pitfall` + 必填八项 + 挂 `docs/index.md` + 跑 `generate.py --write`）；门禁扩步数时文档与 CI step 名同步
- DEVELOPMENT 增「问题记录索引」小节与维护流程修订（四项完成定义、知识沉淀步骤、门禁数字改为「修到全绿」不再复述）；docs/index.md 挂 8 篇页面；生成物由 `generate.py --write` 重建
- 登记 `tests/audit_full_browser.cjs` 归属：一次性全面审核脚本，不进常驻门禁；CLS 0.1679 与 >50ms 编码是已登记的受控边界

### Added

- 7 篇 `kind: pitfall` 一坑一篇（全图导出体积暴涨、边带命中区过宽、UI 缠绕与断点补丁、异步会话所有权、组合态对比度、测试说谎、检查没接进 CI），正文 TL;DR 四段 + 可跑的验证命令 + 证据，与 DEVELOPMENT 同模板
- 1 篇 `kind: decision` 方案页「输出意图契约：先声明后落地的单一判定面」，含代价清单、透传 8 条件、规范依据与反例
- `verify-standard.py` 常驻「门禁步数漂移」与「一坑一篇挂索引」断言；正对照扩到 10 项全红

## v1.4.2 — 2026-12-24

### Changed

- 主画布 `.stage` 与结果预览 `.result .preview` 去掉 `border-radius`（原 8px / 5px），展示图片四角不再被圆角裁切，真实反映原图；`overflow:hidden` 保留作遮罩与 140×140 棋盘边界，放大镜圆形不变
- 边带命中区从「框线内外各扩 15px、共 40px 厚」收窄到贴最边界框线的 **24px**（`.handle.edge::after{inset:-7px -2px}`），水平仅 +4px；拖边就在最边界位置，往回拖可精确收回原边界，框体中央不再被宽命中带抢走
- 内核 `Geometry.dragRect` / `OutputContract` 一行未改；`tests/ui_shell.html` 与产品同步，重跑构建不回退

### Added

- `tests/test_image_fidelity.cjs` 20 项专项：圆角 computed style 归零、角点可命中、命中区厚度与整边 5 点全覆盖、框体中央移动、拖到最边界与收回、CDP 真实触屏序列、8 视口单容器宽度契约
- 发布门禁扩到 20 步（K13）

## v1.4.1 — 2026-12-24

### Changed

- 移除首图底部 caption「工具 N / N · 打开一个 HTML，就打开一个工具」：序号与 eyebrow 的 `#heroCount` 重复，slogan 已是主标题，属冗余信息
- `aria-live="polite"` 播报职责收敛到已有的 `#heroCount`（不新增 UI 元素）；切换时主标题 / 副标题 / CTA / 下载 / 配图 / 序号照常同步
- 删除 `.caption` CSS、`#heroCaption` DOM 与脚本写入；`verify-standard.py` 增加「caption 已废弃 / 序号播报仍在」守护断言，正对照扩到 8 项全红

### Added

- 门户实测扩到 91 项，含「底部 caption 已移除」与「序号接管 aria-live 播报」

## v1.4.0 — 2026-12-24

### Fixed

- 图片裁剪工具「原图尺寸导出体积暴涨」：JPEG q40 1.31×、PNG 调色板 3.91×、WebP 1.58× → 全部 1.00×（原字节透传）
- 消除误导文案：「按原图质量输出」改为「重新编码 · 估算 q≈N（非原文件质量档位）」；PNG 提示改为「重新编码为 RGBA（无损但体积可能变大）」

### Changed

- 新增 `OutputContract` 输出意图唯一判定面：仅当全图 / 不缩 / 不压 / 同格式可写 / 未旋转 / 非动图 / 未降采样 8 项全真时走 `pass-through` 下载原 `File` 字节；其余统一走 `re-encode` 并返回结构化代价清单
- 导出、预估与结果卡共用同一个 intent 与单一出口 `deliver(it,e)`；代价（世代损失 / 元数据 / PNG RGBA / 白底 / 动图首帧 / 格式回落 / 质量估算 / 降采样）由 intent 派生，不再散落手写
- 透传显式声明「原字节、原质量档位、元数据全部保留」，把元数据/隐私属性变成可见选择
- 构建唯一定义点 `tests/full_score_script.js` 与 `tests/ui_shell.html` 同步；重跑 `build_ui_refactor.py` 输出与产品一致

### Added

- `tests/test_output_contract.cjs`：A/B/C 三版对照 56/56（含 4 类原图 × 3 版体积台账、新增入口 1/3/5/10 考验、5 变异动态生成并全杀）
- `tests/output_contract_pure.cjs`：判定面纯逻辑枚举 9823 断言 0 失败；`gate_release.py` 扩到 19 步
- `verify-standard.py` 增加输出意图契约守护断言，正对照扩到 7 项全红
- 4 个契约夹具与 2 个历史对照原型入库（`.gitignore` 白名单同步）

## v1.3.3 — 2026-12-24

### Changed

- 首图配图区从 524px 通用「文件 → 窗口」几何压缩到 360×212，删除 `.file` / `.winbig` / `.tiles` 等旧几何 CSS 与 DOM
- 配图改为各工具自身界面的简化 SVG：`#ui-crop`（参数栏 + 画布选区 + 放大镜）与 `#ui-lottie`（文件列表 + 舞台 + 控制条），由卡片 `data-ui` 单一真源驱动，切换时同步
- Hero 第二列 524→360px、gap 48→40px、上下 padding 40/28

### Added

- `verify-standard.py` 增加 data-ui ↔ 界面 symbol 对应断言；门户实测扩到 90 项，含配图区尺寸上限与自身界面同步

## v1.3.2 — 2026-12-24

### Changed

- 移除顶部横幅切换器，左右箭头改到首图两侧；点箭头整个首图切换（标题 / 描述 / CTA / 下载链接 / 配图图标 / 高亮格 / 序号 / caption），配 180ms 淡入且不产生布局偏移
- 卡片从整卡链接改为可聚焦选中控件（`role=button` + `aria-pressed`）：点击只选中并反向同步首图，**不跳转**；只有卡片内「打开工具 →」链接会打开工具
- 首图主标题由当前工具名驱动，站点 slogan 保留在 caption；`sessionStorage` 记住选中态，返回后恢复
- 极窄视口（<360px）隐藏纯装饰配图，消除 240/320px 的横向溢出

### Added

- `verify-standard.py` 增加「卡片非链接 / .open 链接集合一致 / 首图箭头 / 单一真源 / 脚本无硬编码路径」断言；门户实测扩到 87 项，覆盖 10 个视口

## v1.3.1 — 2026-12-24

### Changed

- 顶部横幅从「两条链接」改为真正的工具切换器：左右按钮循环切换、当前项名称/图标/序号/打开链接同步、下方卡片高亮并带 `aria-current`
- 双向联动：点击卡片（或键盘聚焦）反向同步横幅；`#swOpen` 点击打开当前工具，返回后选中态由 `sessionStorage` 恢复
- 卡片网格是唯一真源，切换脚本不含任何硬编码工具路径；新增卡片自动进入切换器
- 横幅内支持 ← → 键切换；高亮用 `box-shadow` 内描边，切换零布局偏移

### Added

- `verify-standard.py` 增加切换器单一真源断言与第 6 项正对照替换；门户实测扩到 57 项

## v1.3.0 — 2026-12-24

### Added

- 第二个工具 `apps/lottie-player/Lottie播放器.html`：单文件 Lottie 播放器，内联 lottie-web 5.12.2，拖 JSON 即播、逐帧控制、自定义背景色与三通道吸色；内核带会话世代 + 唯一提交门禁，UI 色值全收敛到 token
- 门户顶部工具切换横幅 `.switcher`：原生链接直达任一工具，无 JS；新增 `#i-play` 图标与 `--accent-soft` token
- `verify-standard.py` 增加「横幅切换项 = 卡片集合」断言与第 6 项正对照

### Changed

- `data-tools` 1→2、README 清单加行、`schema/sources.json` 登记新真源并把 `index.html` 纳入两条 `co_change_docs`

## v1.2.1 — 2026-12-24

### Changed

- 站点品牌标题统一为「本地网页工具 local-html-tools」：`index.html` 的 `<title>` 与顶栏 h1、README 一级标题、`manifest.webmanifest` 名称同步；Hero 价值主标题不变
- `meta description` 与 manifest `short_name` 补中文名

## v1.2.0 — 2026-12-24

### Added

- 按设计稿重构 `index.html`：Hero 五部件、唯一主 CTA、卡片网格与分类锚点、状态与三档断点；纯几何配图零位图
- CANON Favicons 全套：`favicon.svg`（暗色适配）、`favicon.ico`(16/32)、`favicon-32x32.png`、`apple-touch-icon.png`(180 不透明)、`icon-192/512.png`、`manifest.webmanifest`
- `verify-standard.py` 增加门户一致性、favicon 全套、token 对比度断言，正对照由 1 项扩到 5 项

### Changed

- 图标语义分层：品牌 mark（容器 + 2×2 工具）与卡片取景图标分开，退役 ✂️ emoji 字形
- 主按钮改用 `--on-accent` 深色字（6.13:1）；数量声明收敛为 `data-tools` 一处
- 「怎么加新工具」等维护说明移出用户门户，归属 README / DEVELOPMENT

### Fixed

- 移动端隐藏占位卡，单列下不再产生 600px 空白

## v1.1.0 — 2026-12-24

### Added

- `index.html` 总引导页：暖咖主题、卡片式工具清单，点击直达当前工具；`.nojekyll` 关闭 Jekyll
- GitHub Pages 从 `main` / `/root` 发布，提供在线入口
- `verify-standard.py` 增加门户一致性断言：卡片链接目标存在、卡片数 = README 清单行数 = 「共 N 个」声明

### Changed

- 仓库转为公开；公开前清理归档报告与脚本里的本机绝对路径叙述（改为 `<工作区>`）

## v1.0.0 — 2026-12-23

### Added

- 按 `knowledge-base/模板库/单项目规范` v3.0.0 的 `monorepo` profile 建立仓库骨架
- 人层四件套：`README.md` / `AGENTS.md` / `DEVELOPMENT.md` / `CHANGELOG.md`
- 机器层：repo-kit 2.10.0、`schema/kit.lock.json`（`spec_version: 3.0.0`）、`repo-check` CI
- 首个程序 `apps/image-cropper/图片裁剪工具.html`（958 行，零依赖零外链）
- 自有机器检查 `tests/gate_release.py`（17/17）接进 CI，含新增入口考验与契约变异测试
- 测试脚本可移植化：消除 90 处硬编码绝对路径

### Notes

- 性能与布局的两项受控边界（CLS、`>50ms` 编码长任务）登记在 `AGENTS.md`，不作为待修缺陷
- 夹具仅保留门禁必需的 8 个输入文件；运行时产物经 `.gitignore` 排除
