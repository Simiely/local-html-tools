# Emoji 网站图标 + 死代码交叉验证与清理 · 验收

**落地**：`图片裁剪工具.html`（= `ui_shell.html` + `full_score_script.js` 生成，三份一致）

## 1. 网站图标：✂️

`<link rel="icon" href="data:image/svg+xml,...">`，SVG 内用 `<text y=".9em" font-size="90">✂️</text>` 渲染。

**选它的理由**：U+2702 属 Unicode 1.1 基础符号（配 U+FE0F 变体选择符），Windows / macOS / 鸿蒙系统字体覆盖最稳；语义直接对应「裁剪」，比 🖼️（Unicode 7.0，旧 WebView 可能缺字形）更保险。用内联 data URI 而非外部 `.ico`/`.png`，维持**零依赖、零联网、`file://` 双击即用**。

**证据**：浏览器解码该 data URI 得 `naturalWidth/Height=150×150`，绘制到 canvas 有 **1277 个非透明像素**（不是空图标/豆腐块裂图），解码后码点 `U+2702, U+FE0F`；完整流程外部请求 **0**、控制台报错 **0**。

## 2. 交叉验证方法（三源，任一单独都不足以定死代码）

| 来源 | 做法 | 作用 |
|---|---|---|
| 静态 1 | CSS 类/ID ↔ DOM ↔ JS 引用、CSS 变量定义 ↔ `var()`、write-only 标识符、未用参数 | 找结构上的无引用项 |
| 静态 2 | 无消费者机制审计（`own('bitmaps')` 零登记、日志无外部读者、IIFE 闭包内不可外访） | 找"写了没人看"的机制 |
| 动态 1 | Playwright V8 函数级 JS 覆盖率（排除顶层 IIFE，95 个函数逐个看 count）+ CSS 规则级覆盖率 | 找从未执行的函数体/规则 |
| 动态 2 | 监听器触发探针（包装 `addEventListener`）+ 窄屏媒体查询命中验证 | 排除"路径没跑到"的误报 |

**误报示例（说明为何必须交叉）**：监听器探针在简化操作下报 28 个监听器"从未触发"，但那是操作集不足；覆盖率脚本跑完整流程后，这些回调都被执行。CSS 覆盖率在桌面 1600px 报 `@media(max-width:760px)` 未命中、在 390px 报 `@media(max-width:300px)` 未命中；补跑 390/760/240px 后，760px 段全部命中、240px 的 `.hud{display:none}` 命中且 `computed display:none` 证实生效。

## 3. 两源一致 → 已清理（5 项）

| # | 死代码 | 静态证据 | 动态证据 |
|---|---|---|---|
| 1 | `dispH` 声明与 `measure()` 里的赋值 | write-only：只赋值从未读取 | 无任何读取点 |
| 2 | `rev` + `commitLog` + commit 内两行日志 | IIFE 闭包内，除日志自身 `.length`/`.push` 外零消费者，也从未导出给任何测试 | 覆盖率里无对应消费者 |
| 3 | `scopes` 的 `bitmaps:[]` 类别 + `finalize` 的 `sc.bitmaps.forEach` | `own(e,'bitmaps',...)` **零调用**，该数组恒为空 | **L164 匿名回调「从未调用」**，是 8 个未调用函数之一 |
| 4 | `endInteraction(reason)` 参数 + 4 处实参，含 `endDrag` 的 `e&&e.type||'manual'` | 参数从未在函数体读取 | 删后行为不变 |
| 5 | `(async function init(){...})` 的命名 `init`、head 注释里过时的「≤760px 画布在上、参数在下」 | 声明仅出现 1 次；注释与「恒定左栏」现状矛盾 | — |

**没有删的（有用途，逐一说明）**：`.openbtn.over` / `:hover` / `[disabled]` / `:focus-visible` 是状态规则（JS 里有 `classList.add('over')`，导出时 `btn.disabled=true`）；`@media` 段经窄屏验证生效；`decodeFallback` 的 `im.onload` 是 `createImageBitmap` 不可用时的跨内核回退；`requestIdleCallback` 是大图预估避让主线程的分支；26 个「部分覆盖」函数是 catch 兜底与条件分支，属于规范承重项，不是死代码。

## 4. 清理前后对比（全部同环境 Chromium 156 headless）

| 指标 | 前 | 后 |
|---|---|---|
| JS 脚本字节（V8 coverage 源） | 25216 | **24940**（−276 B，−1.1%） |
| 函数数 / 从未调用 | 95 / 8 | **94 / 7**（消失的正是 bitmaps 空回调） |
| write-only 标识符 | 1（`dispH`，另 3 个是启发式误报已修正） | **0** |
| 声明仅出现 1 次 | 2（含 `init`，另 1 个 `$` 为正则边界误报） | **0** |
| CSS 规则覆盖率 | 76.4% / 6993 B | **76.4% / 6993 B（不变）** |
| 同帧 1000 次 move | DOM 写 5、layout 读 3 | **5 / 3（不变）** |
| 门禁 | WGC 100%、`st` 直接赋值 0 | **100% / 0（不变）** |
| 纯逻辑属性测试 | 20678 断言 0 失败 | **20678 / 0（不变）** |
| 变异体杀伤（基于清理后产品重建 10 个） | 8/10 | **8/10（不变）**，V1/V4 仍因防御深度存活 |
| 文件规模 | 881 行 / 44152 B | **879 行 / 44238 B**（favicon 210 字符 +，JS 净 −） |

**回归**：39/39 主流程 + 11/11 边界 + 8/8 UI 专项 + 7/7 + 10/10 + 12/12 + 11/11 + 43/43 窄屏专项 + **17/17 增强矩阵**，零报错、零未处理拒绝、零外部请求。17 项矩阵含 F5/F6/F9 终态、T2 末帧冲刷、T3 合帧、T5 teardown live=0、T7 导出竞态 —— 正好覆盖删掉的日志/类别/参数所在路径。

## 5. 代价与边界

- 删掉了"可重放提交日志"这一潜在调试能力：它原本就封闭在 IIFE 内、无任何消费者，属于名存实亡；若要重新做审计，得显式挂到 `window` 才算真功能。
- 删掉 `bitmaps` 类别后，`finalize` 只处理 `urls`/`timers`；当前 `createImageBitmap` 产物是在 `loadFile` 里显式 `close()` 的，不依赖该账本类别（17 项矩阵与 30 次换图/导出零泄漏已验证）。
- 修正了 `build_ui_mutants.py` 的 V3 目标串以适配清理后代码，否则变异体会静默基于旧文件生成、给出假证据 —— 这是本轮发现的**测试侧风险**，一并修掉。
- 老边界照旧：跨内核真机（Firefox/WebKit/ArkWeb）、2 小时内存曲线、>50ms 编码长任务、严格 100% 变异杀伤率未做；四维评分仍 ≈9.6（条件式）。

## 复现清单

| 文件 | 作用 |
|---|---|
| `audit_dead_static.py` → `test_assets/dead_static.json` | CSS/DOM/JS 三方引用审计 |
| `audit_writeonly.py` → `test_assets/writeonly.json` | write-only 标识符 |
| `audit_dead_dynamic.cjs` → `test_assets/coverage_{before,after,final}*.json` | V8 函数级 + CSS 规则级覆盖率、favicon 有效性 |
| `test_assets/favicon_uri.txt` / `screenshot_final.png` | 图标 data URI / 最终视觉确认 |
| `build_ui_mutants.py` + `mutants/UI_V*.html` + `fault_inject_v2.cjs` | 17 项矩阵与 10 个变异体 |
| `full_score_script_清理前备份.js` | 清理前内核对照 |
