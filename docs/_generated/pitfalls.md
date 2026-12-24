---
id: docs.generated.pitfalls
title: 踩坑索引
summary: 从 kind=pitfall 页面自动生成的失败模式索引；勿手改。
type: reference
kind: index
status: active
owner: "@platform"
source_type: doc
source: schema/taxonomy.json
last_reviewed: 2026-11-11
related: []
---

# 踩坑索引

> 生成文件，勿手改。运行 `python tools/repo-kit/generate.py --root . --write` 重建。
> 每个坑的权威内容在它自己的页面；本页只做导航。

## 未解决（0）

（无）

## 已解决（8）

| 严重度 | 坑 | 症状 | scope |
|---|---|---|---|
| high | [异步结果没有随会话世代传递所有权就会复活已清空的状态](../问题记录/04-异步结果无会话所有权.md) | 清空列表后挂起的 FileReader 回调让列表复活（0→1）；进入画面取色后焦点在 select/input[type=color] 按 Esc，picking=true 卡住；过期吸色结果仍写背景色。 | `general` |
| high | [只在 AGENTS 常用命令里列着的检查等于没有](../问题记录/07-检查没接进CI等于没有.md) | gate_release.py 事实上是完成定义入口，但只在 AGENTS 命令里列着；Clean runner 缺 bs4 直接 Traceback，CHROMIUM_PATH/NODE_PATH 是本机假设，66 个脚本 90 处绝对路径。 | `general` |
| high | [常态达标不等于组合态达标，色值必须收敛到唯一定义点](../问题记录/05-组合态对比度失败.md) | .drop-overlay 文字 #dbe7ff（冷蓝残留）在浅色背景 #f4eee7 下拖入文件时对比 1.06:1，几乎不可见；深色态却是 12.58:1。 | `general` |
| high | [全图原尺寸导出体积暴涨的根因是没有输出意图判定面](../问题记录/01-全图原尺寸导出体积暴涨.md) | JPEG q40 1.31×、PNG 调色板 3.91×、PNG 普通 3.53×、WebP 1.58×（1200×800 全图、最长边 0、压缩 0、保持原格式）。 | `general` |
| high | [门禁全绿之前必须先证明断言真的会红](../问题记录/06-测试说谎.md) | 回归脚本硬编码旧文案让新语义假红；K12 正则双捕获组让门禁崩溃；合成 TouchEvent 不走产品监听的 pointer 通道；把单容器 scrollWidth=1200 误判为横向溢出；静态审计把 :root 正则命中的 color-scheme 块当成 token 散落；frontmatter 里含 `#dbe7ff` 的 symptom 被 YAML 当注释截断，生成索引只剩半句。 | `general` |
| medium | [一个宽度概念被 14 条断点覆盖分别决策就是缠绕](../问题记录/03-UI缠绕与断点补丁.md) | token、grid、clamp、2 个断点共 14 条覆盖、JS 里 20 处布局感知，50 行宽度/高度决策；窄窗口 HUD 被挤成竖条，只能再加隐藏补丁。 | `general` |
| medium | [透明边带向框内外各扩 15px 会让拖边与收边都失控](../问题记录/02-边带命中区过宽误判拖框体.md) | 边带 ::after{inset:-15px} 把命中区撑到 40px 厚，拖框体靠近边时被误判为缩放；拉到最边界后往回拖总差一截收不到线上。 | `general` |
| medium | [第二套解码内核的接入：wasm 内联路径、WebGL 取色边界与骨架契约](../问题记录/08-wasm内联与WebGL取色边界.md) | 官方快速开始用 fetch 加载 libpag.wasm，在 file:// 不透明来源下被 CORS 拦；gl.readPixels 读默认 framebuffer 全 0 被误判成"没渲染"；WebGL canvas 的 toDataURL 取色得到 alpha=0；内核复用 UI 骨架却用 .hidden / is-on / 1/totalFrames 另一套类名与刻度，导致侧栏永不显示、清空按钮点不到、方向键不严格走一格。 | `general` |

## 按适用范围

### `docs.index`

- [异步结果没有随会话世代传递所有权就会复活已清空的状态](../问题记录/04-异步结果无会话所有权.md)（high）
- [只在 AGENTS 常用命令里列着的检查等于没有](../问题记录/07-检查没接进CI等于没有.md)（high）
- [常态达标不等于组合态达标，色值必须收敛到唯一定义点](../问题记录/05-组合态对比度失败.md)（high）
- [全图原尺寸导出体积暴涨的根因是没有输出意图判定面](../问题记录/01-全图原尺寸导出体积暴涨.md)（high）
- [门禁全绿之前必须先证明断言真的会红](../问题记录/06-测试说谎.md)（high）
- [一个宽度概念被 14 条断点覆盖分别决策就是缠绕](../问题记录/03-UI缠绕与断点补丁.md)（medium）
- [透明边带向框内外各扩 15px 会让拖边与收边都失控](../问题记录/02-边带命中区过宽误判拖框体.md)（medium）
- [第二套解码内核的接入：wasm 内联路径、WebGL 取色边界与骨架契约](../问题记录/08-wasm内联与WebGL取色边界.md)（medium）


## 按 scope

### `general`（8）

- [异步结果没有随会话世代传递所有权就会复活已清空的状态](../问题记录/04-异步结果无会话所有权.md)（high）
- [只在 AGENTS 常用命令里列着的检查等于没有](../问题记录/07-检查没接进CI等于没有.md)（high）
- [常态达标不等于组合态达标，色值必须收敛到唯一定义点](../问题记录/05-组合态对比度失败.md)（high）
- [全图原尺寸导出体积暴涨的根因是没有输出意图判定面](../问题记录/01-全图原尺寸导出体积暴涨.md)（high）
- [门禁全绿之前必须先证明断言真的会红](../问题记录/06-测试说谎.md)（high）
- [一个宽度概念被 14 条断点覆盖分别决策就是缠绕](../问题记录/03-UI缠绕与断点补丁.md)（medium）
- [透明边带向框内外各扩 15px 会让拖边与收边都失控](../问题记录/02-边带命中区过宽误判拖框体.md)（medium）
- [第二套解码内核的接入：wasm 内联路径、WebGL 取色边界与骨架契约](../问题记录/08-wasm内联与WebGL取色边界.md)（medium）
