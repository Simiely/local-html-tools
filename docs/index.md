---
id: docs.index
title: 文档索引
summary: "local-html-tools 的人工导航；生成索引见 _generated/index.md。"
type: reference
kind: index
status: active
owner: "@simiely"
topics: [governance]
source_type: doc
source: README.md
last_reviewed: 2026-12-23
related: []
---
# 文档索引

本页只做人工导航；完整页面索引由生成器产出，见 [生成索引](_generated/index.md)。

## 开始

- [README](../README.md) — 项目简介与快速开始
- [使用说明](usage.md) — 校验命令、新页清单、报错处理
- [AGENTS](../AGENTS.md) — AI / 维护者入口

## 问题记录（一坑一篇）

机器可扫的失败模式（`kind: pitfall`）与方案页；正文用 TL;DR 四段，与 [DEVELOPMENT](../DEVELOPMENT.md) 同一模板。各页 `applies_to` 按 repo-kit 契约只能写已存在的页面/技能名（本仓无 skills profile），故统一指向本索引页；真正适用范围写在正文与 `scope: general`。

- [全图原尺寸导出体积暴涨](问题记录/01-全图原尺寸导出体积暴涨.md)
- [透明边带命中区过宽](问题记录/02-边带命中区过宽误判拖框体.md)
- [UI 缠绕与断点补丁](问题记录/03-UI缠绕与断点补丁.md)
- [异步结果无会话所有权](问题记录/04-异步结果无会话所有权.md)
- [组合态对比度失败](问题记录/05-组合态对比度失败.md)
- [测试说谎](问题记录/06-测试说谎.md)
- [检查没接进 CI 等于没有](问题记录/07-检查没接进CI等于没有.md)
- [输出意图契约方案](问题记录/输出意图契约方案.md)
- [wasm 内联与 WebGL 取色边界](问题记录/08-wasm内联与WebGL取色边界.md)
- [本地原型与线上页面错位](问题记录/09-本地原型与线上页面错位.md)
- [统一预览器分层方案](问题记录/统一预览器分层方案.md)

## 边界

不要在这里复制完整页面清单；生成索引与反链由 `tools/repo-kit/generate.py` 产出。
