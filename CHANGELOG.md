# CHANGELOG

本文件按版本分节，不拆分（单项目规范 §二）。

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
