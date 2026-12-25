# AGENTS.md · 项目规则

> 📌 **文档基线**（`docs_baseline`）：2026-12-24（`1c68cee`）v1.5.0 新增 PAG 播放器与门户第三张卡片
> 更新文档或代码后，请更新此行（日期 + commit hash），并在 CHANGELOG 追加版本

## 技术栈

- 成品：单个 `.html` 文件，内联 CSS/JS，原生 ES2017，零依赖、零外链、`file://` 直接打开
- 校验：repo-kit 2.10.0（`tools/repo-kit/`）、规范 v3.0.0（`schema/kit.lock.json` 的 `spec_version`）
- 门禁：Python 3.12 + Node 24 + Playwright + Chromium（`/usr/local/bin/chromium`）
- CI：GitHub Actions ubuntu-latest；本机无 `pwsh`，`-Check` 只在 CI 跑

## 关键坑（代码里看不出的）

- `file://` 是不透明来源：不能拆 ESM（模块请求走 CORS），不能依赖同源 Worker；成品必须整页内联
- `canvas.toBlob()` 请求不支持的类型时**静默回落 PNG 且不报错**，唯一可靠判据是 `blob.type`；据此定扩展名
- 画布有面积上限（iOS 1677 万像素），超限 `drawImage` / `toBlob` 静默失效，必须先降采样
- 透明 PNG 转 JPEG 前要填白底，否则透明区发黑；EXIF Orientation 需 `imageOrientation:'from-image'` 归一
- `>50ms` 编码长任务与 CLS 是**受控边界**（`toBlob` 由 UA 决定、`file://` 下 Worker 不可靠），不硬修，不降质量偷换指标
- 测试脚本一律用 `ROOT`（基于 `__dirname` / `__file__` 推导），**不写本机绝对路径**

## 约定

- `apps/<name>/` 只放可交付 HTML + `README.md`；`tests/baselines/` 放对照版本，`archive/` 放历史，三者不混
- 仓自有机器检查是完成定义的一部分：`python tests/gate_release.py` 必须接进 CI
- `tools/repo-kit/` 与 `tools/update-repo-kit.ps1` 由 kit 锁按字节托管，**禁止就地改**
- UI 标签与注释用中文；程序名用中文；新增程序不动已有程序
- 一坑一篇进 `docs/问题记录/`：frontmatter 用 `kind: pitfall` + 必填八项，正文用 TL;DR 四段，挂到 `docs/index.md`，再跑 `generate.py --write`
- 门禁扩步数时，AGENTS 的「N/N 发布门禁」与 CI step 名必须同步（`verify-standard.py` 常驻断言）

## 常用命令

```bash
python tests/gate_release.py                         # 31/31 发布门禁（31 步，唯一调度入口）
python tools/repo-kit/check_repo.py --root .          # 结构/链接/真源
python tools/repo-kit/generate.py --root . --check    # 生成物一致性
pwsh tools/update-repo-kit.ps1 -Check                 # kit 锁（CI）
python tools/verify-standard.py                      # 规范四步回填自检
```

## 详细规则（按需 @引用）

- @DEVELOPMENT.md（架构与关键问题记录）
- @docs/问题记录/（一坑一篇，机器可扫的失败模式）
- @docs/usage.md（使用与验收口径）
