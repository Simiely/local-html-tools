---
id: docs.pitfall.wasm-inline-webgl-pick
title: 第二套解码内核的接入：wasm 内联路径、WebGL 取色边界与骨架契约
summary: PAG 播放器接入 libpag Web SDK 时，file:// 零联网靠 wasmBinary 内联而非 fetch；WebGL 画布不保留绘制缓冲让画面取色必须如实隐藏；复用 UI 骨架时另写一份类名与帧刻度会静默失效。
type: explanation
kind: pitfall
status: resolved
owner: "@simiely"
tier: normal
confidence: high
topics: [development]
source_type: code
source: apps/pag-player/PAG播放器.html
last_reviewed: 2026-12-24
related: []
symptom: 官方快速开始用 fetch 加载 libpag.wasm，在 file:// 不透明来源下被 CORS 拦；gl.readPixels 读默认 framebuffer 全 0 被误判成"没渲染"；WebGL canvas 的 toDataURL 取色得到 alpha=0；内核复用 UI 骨架却用 .hidden / is-on / 1/totalFrames 另一套类名与刻度，导致侧栏永不显示、清空按钮点不到、方向键不严格走一格。
cause: 解码后端是新增概念，但 UI 契约、加载路径与像素证据都各自存在第二份事实；wasm 对象不受 GC 管理，且 FBO 渲染与默认 framebuffer 不是同一个缓冲。
detect: 读 Emscripten 生成代码确认 n.wasmBinary && (u=n.wasmBinary) 与 z(F) 分支；用截图差分（有画布 vs 隐藏画布）证明渲染；用 CDP/Playwright 真实视口跑视口与状态矩阵；把类名与刻度对齐 CSS 骨架的唯一契约。
avoid: "PAGInit({wasmBinary: Uint8Array}) 经 Base64 内联传递，移除 sourceMappingURL；渲染证据一律截图差分不用 readPixels；不保留绘制缓冲的能力边界如实隐藏按钮并登记；复用骨架时以 CSS 类名为唯一真源，禁止内核再写一份；epoch+commit+endSession 一处覆盖 PAGView/PAGFile.destroy()。"
recover: "对齐 .sidebar.show / .fileitem.active / .fname / .fdel / body.dragging / button.active；帧刻度统一 totalFrames-1；画面取色按钮隐藏，保留 input[type=color] 全平台保底与 EyeDropper 能力检测增强；验证脚本用 ROOT 推导路径。"
applies_to: [docs.index]
severity: medium
scope: general
---
# 第二套解码内核的接入：wasm 内联路径、WebGL 取色边界与骨架契约

**TL;DR**：PAG 播放器接入 libpag Web SDK 时，`file://` 零联网靠 `wasmBinary` 内联而非 fetch；WebGL 画布不保留绘制缓冲让「画面取色」必须如实隐藏；复用 UI 骨架时另写一份类名与帧刻度会静默失效。

- 症状：官方快速开始用 `fetch` 加载 `libpag.wasm`，在 `file://` 不透明来源下被 CORS 拦；`gl.readPixels` 读默认 framebuffer 全 0 被误判成「没渲染」；WebGL canvas 的 `toDataURL` 取色得到 alpha=0；内核复用 UI 骨架却用 `.hidden` / `is-on` / `1/totalFrames` 另一套类名与刻度，导致侧栏永不显示、清空按钮点不到、方向键不严格走一格。
- 根因：解码后端是新增概念，但 UI 契约、加载路径与像素证据都各自存在第二份事实；wasm 对象不受 GC 管理，且 FBO 渲染与默认 framebuffer 不是同一个缓冲。
- 解决：`PAGInit({wasmBinary: Uint8Array})` 经 Base64 内联传递（Emscripten 的 `z(F)` 直接返回内存字节），移除 `sourceMappingURL`；渲染证据改用截图差分；画面取色如实隐藏并登记边界；类名/刻度对齐 CSS 骨架唯一契约；`endSession()` 统一调 `PAGView.destroy()` / `PAGFile.destroy()`。
- 预防：新增解码后端时只引入一个抽象，UI 骨架与会话机制复用；把「零外链、渲染差分、骨架类名、资源销毁」写进常驻门禁与一坑一篇，避免同类问题复发。

## 怎么验证

```bash
python tests/gate_release.py        # 含 PAG 专项 58 项与门户实测
node tests/test_pag_player.cjs      # 单独跑
node tests/test_portal.cjs
python tools/verify-standard.py --self-test
```

## 证据

- `libpag.min.js` 内 `n.wasmBinary && (u=n.wasmBinary)` → `function z(e){if(e==F&&u)return new Uint8Array(u)}`；`(u || ... ? ... : fetch(F,...))` 证明内联可绕开网络。
- 截图差分：10918 个差异像素，包围盒 (73,8,162,243)，中心 (255,255,255) vs 底色 (36,27,21)；`readPixels` 默认 framebuffer 为 [0,0,0,0] 是假证据。
- 12 次反复切换后 canvas 恒 1、DOM 90 节点；过期 FileReader 释放后列表不复活；破坏 `wasmBinary` 的变异体被杀。
- 降级注入删除 EyeDropper：吸色按钮隐藏、色值框在、仍能解码播放、390px 无溢出、零报错。
