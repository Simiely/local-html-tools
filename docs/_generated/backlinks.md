---
id: docs.generated.backlinks
title: 反向链接
summary: 从 related 与 pitfall 的 applies_to 自动派生的反向链接；勿手改。
type: reference
kind: index
status: active
owner: "@platform"
source_type: doc
source: schema/taxonomy.json
last_reviewed: 2026-11-11
related: []
---

# 反向链接

> 生成文件，勿手改。方向性关系只存一侧，本页是派生结果；对称关系按规范边去重。
> `applies_to` 是 pitfall 的专用字段，可指向页面 id 或技能 name；技能没有页面可链，故只出现在目标列。

| 目标 id / 技能 | 来源 id | 关系 | 来源页面 |
|---|---|---|---|
| `docs.index` | [异步结果没有随会话世代传递所有权就会复活已清空的状态](../问题记录/04-异步结果无会话所有权.md) | applies-to（反向：has-pitfall；来自 applies_to 字段） | `docs/问题记录/04-异步结果无会话所有权.md` |
| `docs.index` | [一个宽度概念被 14 条断点覆盖分别决策就是缠绕](../问题记录/03-UI缠绕与断点补丁.md) | applies-to（反向：has-pitfall；来自 applies_to 字段） | `docs/问题记录/03-UI缠绕与断点补丁.md` |
| `docs.index` | [只在 AGENTS 常用命令里列着的检查等于没有](../问题记录/07-检查没接进CI等于没有.md) | applies-to（反向：has-pitfall；来自 applies_to 字段） | `docs/问题记录/07-检查没接进CI等于没有.md` |
| `docs.index` | [常态达标不等于组合态达标，色值必须收敛到唯一定义点](../问题记录/05-组合态对比度失败.md) | applies-to（反向：has-pitfall；来自 applies_to 字段） | `docs/问题记录/05-组合态对比度失败.md` |
| `docs.index` | [透明边带向框内外各扩 15px 会让拖边与收边都失控](../问题记录/02-边带命中区过宽误判拖框体.md) | applies-to（反向：has-pitfall；来自 applies_to 字段） | `docs/问题记录/02-边带命中区过宽误判拖框体.md` |
| `docs.index` | [全图原尺寸导出体积暴涨的根因是没有输出意图判定面](../问题记录/01-全图原尺寸导出体积暴涨.md) | applies-to（反向：has-pitfall；来自 applies_to 字段） | `docs/问题记录/01-全图原尺寸导出体积暴涨.md` |
| `docs.index` | [本地原型全绿但线上没变：交付对象错位](../问题记录/09-本地原型与线上页面错位.md) | applies-to（反向：has-pitfall；来自 applies_to 字段） | `docs/问题记录/09-本地原型与线上页面错位.md` |
| `docs.index` | [门禁全绿之前必须先证明断言真的会红](../问题记录/06-测试说谎.md) | applies-to（反向：has-pitfall；来自 applies_to 字段） | `docs/问题记录/06-测试说谎.md` |
| `docs.index` | [第二套解码内核的接入：wasm 内联路径、WebGL 取色边界与骨架契约](../问题记录/08-wasm内联与WebGL取色边界.md) | applies-to（反向：has-pitfall；来自 applies_to 字段） | `docs/问题记录/08-wasm内联与WebGL取色边界.md` |
