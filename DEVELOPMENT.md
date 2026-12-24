# DEVELOPMENT.md · local-html-tools

## 项目概览

把个人做过的零依赖单文件 HTML 工具收进一个仓库，按单项目规范 v3.0.0 的 `monorepo` profile 维护。
目标不是把所有程序改成同一种结构，而是用**同一套契约和工具链验收**（REPO_STANDARD 的核心）。

不做什么：不做构建打包、不引 CDN、不上传用户数据、不把测试夹具当交付物。

## 架构说明

```text
local-html-tools/
├── README.md / AGENTS.md / DEVELOPMENT.md / CHANGELOG.md   人层四件套
├── index.html              总引导页（Pages 入口，卡片跳转到各工具）
├── favicon.* / icon-*.png / manifest.webmanifest   CANON 全套图标
├── .nojekyll               关闭 Jekyll 处理
├── apps/<name>/            程序：自包含 HTML + README（唯一交付面）
├── tests/                  门禁与回归脚本、baselines/、fixtures/
├── archive/reports/        历次验收与调研报告（不进扫描范围）
├── docs/                   生成索引、使用说明、问题记录
├── schema/                 taxonomy.json / sources.json / kit.lock.json
├── tools/repo-kit/         kit 托管（禁止手改）
└── .github/workflows/      repo-check（文档三项 + 自有门禁）
```

**发布链路**：GitHub Pages 从 `main` 的 `/`（root）发布，`index.html` 是入口；卡片用相对路径指向 `apps/<name>/`，因此站点子路径与本地 `file://` 打开行为一致。`.nojekyll` 防止 Jekyll 忽略下划线目录。图标按 CANON Favicons 全套交付（SVG 含 `prefers-color-scheme`、ico 16/32、apple-touch 180 不透明、manifest 192/512）；品牌 mark 表示「工具集合」，卡片图标表示「单个工具」，两层不混用。

**真源链路**：`schema/sources.json` 把 `apps/**` 的 HTML 登记为 `truth`，
`co_change` 在同 PR 检查"程序改了但 README / DEVELOPMENT 没改"；CI 用 `fetch-depth: 0` 保证变更集非空。

**文件归属**（规范 2.1.5）：kit 托管文件由上游定字节；`schema/taxonomy.json`、`sources.json`、
四件套、`apps/**`、`tests/**` 是仓自有内容，可改；`docs/_generated/**` 是生成物，手改会被覆盖。

## 关键问题与方案

### 问题：全图原尺寸导出反而比原图大好几倍

**TL;DR**：导出永远走 `drawImage → toBlob` 重编码，且用 `bpp` 反推的"原图质量"是原理性错误；根因是输出字节的语义所有权没有唯一判定面。

- 问题：JPEG q40 1.31×、PNG 调色板 3.91×、PNG 普通 3.53×、WebP 1.58×（1200×800 全图、最长边 0、压缩 0、保持原格式）
- 根因：`toBlob` 的 quality 只作用于 JPEG/WebP，PNG 固定输出 RGBA（color type 6）；JPEG 质量尺度不标准化，无法由体积反推；任何重编码都是新的一代并剥离 EXIF/ICC/DPI。产品里没有「这次是字节透传还是重编码、会改变哪些属性」这个概念，代价散落在 note、结果卡、预估条里各自静默发生
- 解决：新增 `OutputContract`（纯逻辑判定面 + 结构化 `costs` + 单一出口 `deliver`）；仅 8 项字节等价条件全真时透传原 `File`，其余重编码且所有文案由 intent 派生。构建源同步，门禁常驻
- 预防：A/B/C 三版对照 + 新增入口 1/3/5/10 考验 + 5 变异动态生成全杀 + 9823 断言纯逻辑枚举，接进 `gate_release.py`；`verify-standard.py` 正对照守护判定面不被误删。JPEG DCT 域无损裁剪在浏览器零依赖单文件下不可达，透传严格限于零像素改动


### 问题：门禁脚本写了本机绝对路径，CI 必挂

**TL;DR**：66 个脚本共 90 处 `<工作区>`，与"不写本机绝对路径"冲突且无法迁移。

- 问题：仓库换位置或进 CI runner 后，测试全部找不到夹具与产品文件
- 根因：脚本按当时工作区硬编码路径，没有统一的根定位机制
- 解决：注入 `ROOT`（`.cjs` 用 `path.resolve(__dirname,'..')`，`.py` 用 `Path(__file__).parents[1]`），统一替换 90 处；夹具收敛到 `tests/fixtures/`
- 预防：新增脚本只用 `ROOT` 推导路径；`gate_release.py` 的 K1 会检查构建链幂等

### 问题：26 MiB 夹具混在交付目录里

**TL;DR**：`test_assets/` 341 个文件 + `mutants/` 32 个变异体占 91% 体积，绝大多数是运行时产物。

- 问题：全量入库让 clone 与 CI 变重，且分不清"输入夹具"与"测试产物"
- 根因：迭代过程中产物与输入堆在同一目录，没有归属分层
- 解决：精确提取 8 个输入夹具（`test.jpg`、`big.jpg`、`exif.jpg`、`anim.gif`、`alpha.png`、`tiny.png`、`sample.webp`、`size_candidates.json`）进 `tests/fixtures/`；产物进 `.gitignore`
- 预防：门禁在新目录下实跑 17/17 验证夹具集完备，不靠枚举猜

### 问题：手写 AGENTS 与生成物冲突

**TL;DR**：模板默认把 `AGENTS.md` 列为生成物，但文档基线行需手写。

- 根因：`generated_files` 决定生成范围，手写文件在其中会被 `generate --check` 标过期
- 解决：从 `schema/taxonomy.json` 的 `generated_files` 移除 `AGENTS.md`，保留手写基线行
- 预防：改生成范围时同步跑 `generate.py --check` 与 `check_repo.py`

## 问题记录索引（一坑一篇）

踩坑先记在 `docs/问题记录/`，与「关键问题与方案」同款 TL;DR 模板；frontmatter 用 `kind: pitfall` + 必填八项，由 `docs/_generated/pitfalls.md` 自动收录，挂到 [docs/index.md](docs/index.md) 避免孤儿页。项目收尾或季度回顾再按同模板提炼跨项目通用内容到 knowledge-base 用户库。

- [全图原尺寸导出体积暴涨](docs/问题记录/01-全图原尺寸导出体积暴涨.md) · [透明边带命中区过宽](docs/问题记录/02-边带命中区过宽误判拖框体.md) · [UI 缠绕与断点补丁](docs/问题记录/03-UI缠绕与断点补丁.md)
- [异步结果无会话所有权](docs/问题记录/04-异步结果无会话所有权.md) · [组合态对比度失败](docs/问题记录/05-组合态对比度失败.md) · [测试说谎](docs/问题记录/06-测试说谎.md) · [检查没接进 CI 等于没有](docs/问题记录/07-检查没接进CI等于没有.md)
- 方案：[输出意图契约](docs/问题记录/输出意图契约方案.md) · [wasm 内联与 WebGL 取色边界](docs/问题记录/08-wasm内联与WebGL取色边界.md)

## 维护流程

1. 新增/修改程序 → 只动 `apps/<name>/`
2. 跑 `python tests/gate_release.py`，失败修到全绿（步数以脚本为准，不写进文档）
3. 跑四项完成定义：REPO CHECK / GENERATE CHECK / KIT LOCK（CI 用 pwsh）/ CI；CI 自动复验
4. 踩坑按「一坑一篇」写进 `docs/问题记录/` → 挂 `docs/index.md` → `python tools/repo-kit/generate.py --root . --write` 重建生成物
5. CHANGELOG 追加版本节 → AGENTS 基线行更新（日期 + 新 commit hash）→ 推送
6. 门户/门禁改动另跑 `python tools/verify-standard.py --self-test`，确认正对照全红、断言没退化

`tests/audit_full_browser.cjs` 是一次性全面审核脚本，不进常驻门禁；它的 CLS 0.1679（`hadRecentInput=true` 的用户触发变换）与 >50ms 编码长任务是**已登记的受控边界**，不计入完成定义，也不该训练出「常驻 WARN 可以无视」。
