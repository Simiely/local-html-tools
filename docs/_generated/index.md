---
id: docs.generated.index
title: 生成索引
summary: 从 frontmatter 自动生成的导航；勿手改。
type: reference
kind: index
status: active
owner: "@platform"
source_type: doc
source: schema/taxonomy.json
last_reviewed: 2026-11-11
related: []
---

# 生成索引

> 生成文件，勿手改。运行 `python tools/repo-kit/generate.py --root . --write` 重建。

## 按 type

### how-to

| 页面 | kind | status | owner | tier | source |
|---|---|---|---|---|---|
| [使用说明](../usage.md) | standard | active | @simiely | normal | `tools/repo-kit/check_repo.py` |

### reference

| 页面 | kind | status | owner | tier | source |
|---|---|---|---|---|---|
| [文档索引](../index.md) | index | active | @simiely | normal | `README.md` |

### explanation

| 页面 | kind | status | owner | tier | source |
|---|---|---|---|---|---|
| [输出意图契约：先声明后落地的单一判定面](../问题记录/输出意图契约方案.md) | decision | active | @simiely | normal | `apps/image-cropper/图片裁剪工具.html` |
| [统一预览器：一个入口按真实内容路由 + L0–L5 分层](../问题记录/统一预览器分层方案.md) | decision | active | @simiely | normal | `apps/previewer/本地预览器.html` |

## Pitfalls

| 坑 | severity | 症状 | applies_to | status |
|---|---|---|---|---|
| [异步结果没有随会话世代传递所有权就会复活已清空的状态](../问题记录/04-异步结果无会话所有权.md) | high | 清空列表后挂起的 FileReader 回调让列表复活（0→1）；进入画面取色后焦点在 select/input[type=color] 按 Esc，picking=true 卡住；过期吸色结果仍写背景色。 | `docs.index` | resolved |
| [只在 AGENTS 常用命令里列着的检查等于没有](../问题记录/07-检查没接进CI等于没有.md) | high | gate_release.py 事实上是完成定义入口，但只在 AGENTS 命令里列着；Clean runner 缺 bs4 直接 Traceback，CHROMIUM_PATH/NODE_PATH 是本机假设，66 个脚本 90 处绝对路径。 | `docs.index` | resolved |
| [常态达标不等于组合态达标，色值必须收敛到唯一定义点](../问题记录/05-组合态对比度失败.md) | high | .drop-overlay 文字 #dbe7ff（冷蓝残留）在浅色背景 #f4eee7 下拖入文件时对比 1.06:1，几乎不可见；深色态却是 12.58:1。 | `docs.index` | resolved |
| [全图原尺寸导出体积暴涨的根因是没有输出意图判定面](../问题记录/01-全图原尺寸导出体积暴涨.md) | high | JPEG q40 1.31×、PNG 调色板 3.91×、PNG 普通 3.53×、WebP 1.58×（1200×800 全图、最长边 0、压缩 0、保持原格式）。 | `docs.index` | resolved |
| [本地原型全绿但线上没变：交付对象错位](../问题记录/09-本地原型与线上页面错位.md) | high | 针对进度条、缩放、UI 连续多轮修复，本地每轮都给出 100+ 项实测全绿与截图证据，但用户打开线上门户看到的仍是旧页面，反馈「完全没有修复」；`selZoom`/`frameRow` 等新标记在本地原型出现，在仓库两个播放器里都是 0 次。 | `docs.index` | resolved |
| [门禁全绿之前必须先证明断言真的会红](../问题记录/06-测试说谎.md) | high | 回归脚本硬编码旧文案让新语义假红；K12 正则双捕获组让门禁崩溃；合成 TouchEvent 不走产品监听的 pointer 通道；把单容器 scrollWidth=1200 误判为横向溢出；静态审计把 :root 正则命中的 color-scheme 块当成 token 散落；frontmatter 里含 `#dbe7ff` 的 symptom 被 YAML 当注释截断，生成索引只剩半句。 | `docs.index` | resolved |
| [一个宽度概念被 14 条断点覆盖分别决策就是缠绕](../问题记录/03-UI缠绕与断点补丁.md) | medium | token、grid、clamp、2 个断点共 14 条覆盖、JS 里 20 处布局感知，50 行宽度/高度决策；窄窗口 HUD 被挤成竖条，只能再加隐藏补丁。 | `docs.index` | resolved |
| [透明边带向框内外各扩 15px 会让拖边与收边都失控](../问题记录/02-边带命中区过宽误判拖框体.md) | medium | 边带 ::after{inset:-15px} 把命中区撑到 40px 厚，拖框体靠近边时被误判为缩放；拉到最边界后往回拖总差一截收不到线上。 | `docs.index` | resolved |
| [第二套解码内核的接入：wasm 内联路径、WebGL 取色边界与骨架契约](../问题记录/08-wasm内联与WebGL取色边界.md) | medium | 官方快速开始用 fetch 加载 libpag.wasm，在 file:// 不透明来源下被 CORS 拦；gl.readPixels 读默认 framebuffer 全 0 被误判成"没渲染"；WebGL canvas 的 toDataURL 取色得到 alpha=0；内核复用 UI 骨架却用 .hidden / is-on / 1/totalFrames 另一套类名与刻度，导致侧栏永不显示、清空按钮点不到、方向键不严格走一格。 | `docs.index` | resolved |

## 全部页面

| id | 标题 | type | kind | status |
|---|---|---|---|---|
| `docs.decision.output-contract` | [输出意图契约：先声明后落地的单一判定面](../问题记录/输出意图契约方案.md) | explanation | decision | active |
| `docs.decision.unified-previewer-layers` | [统一预览器：一个入口按真实内容路由 + L0–L5 分层](../问题记录/统一预览器分层方案.md) | explanation | decision | active |
| `docs.index` | [文档索引](../index.md) | reference | index | active |
| `docs.pitfall.async-session-ownership` | [异步结果没有随会话世代传递所有权就会复活已清空的状态](../问题记录/04-异步结果无会话所有权.md) | explanation | pitfall | resolved |
| `docs.pitfall.breakpoint-patches` | [一个宽度概念被 14 条断点覆盖分别决策就是缠绕](../问题记录/03-UI缠绕与断点补丁.md) | explanation | pitfall | resolved |
| `docs.pitfall.check-not-in-ci` | [只在 AGENTS 常用命令里列着的检查等于没有](../问题记录/07-检查没接进CI等于没有.md) | explanation | pitfall | resolved |
| `docs.pitfall.composite-contrast` | [常态达标不等于组合态达标，色值必须收敛到唯一定义点](../问题记录/05-组合态对比度失败.md) | explanation | pitfall | resolved |
| `docs.pitfall.edge-hitband` | [透明边带向框内外各扩 15px 会让拖边与收边都失控](../问题记录/02-边带命中区过宽误判拖框体.md) | explanation | pitfall | resolved |
| `docs.pitfall.full-size-export` | [全图原尺寸导出体积暴涨的根因是没有输出意图判定面](../问题记录/01-全图原尺寸导出体积暴涨.md) | explanation | pitfall | resolved |
| `docs.pitfall.local-prototype-vs-live-page` | [本地原型全绿但线上没变：交付对象错位](../问题记录/09-本地原型与线上页面错位.md) | explanation | pitfall | resolved |
| `docs.pitfall.test-lies` | [门禁全绿之前必须先证明断言真的会红](../问题记录/06-测试说谎.md) | explanation | pitfall | resolved |
| `docs.pitfall.wasm-inline-webgl-pick` | [第二套解码内核的接入：wasm 内联路径、WebGL 取色边界与骨架契约](../问题记录/08-wasm内联与WebGL取色边界.md) | explanation | pitfall | resolved |
| `docs.usage` | [使用说明](../usage.md) | how-to | standard | active |
