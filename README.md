# 本地网页工具 local-html-tools · 本地单文件 HTML 工具集合

零依赖、零联网、`file://` 双击即用的单文件 HTML 工具集合。每个工具独占一个子目录，互不共享构建链。

**在线入口**：[https://simiely.github.io/local-html-tools/](https://simiely.github.io/local-html-tools/) —— [index.html](index.html) 是总引导页（首图轮播 + 卡片网格）：首图左右箭头循环切换工具，标题/描述/CTA/配图/序号整体同步，配图是各工具自身界面的简化 SVG（卡片 `data-ui` 指定，压缩到 360 宽）；点卡片只选中并反向同步首图（不跳转），点「打开工具 →」才打开工具；也可直接下载单个 HTML 本地双击使用。

门户只服务使用者：品牌图标是「容器 + 2×2 工具」的几何 mark（[favicon.svg](favicon.svg) 及全套图标），单个工具用自己的取景图标；维护说明不在门户上，见本文件与 DEVELOPMENT.md。

## 程序清单

| 程序 | 目录 | 说明 |
|---|---|---|
| 图片裁剪工具 | [apps/image-cropper/](apps/image-cropper/README.md) | 裁剪 / 比例锁 / 格式转换 / 压缩 / 局部放大镜；Windows · macOS · 鸿蒙通用 |
| 本地预览器 | [apps/previewer/](apps/previewer/README.md) | 一个入口按文件真实内容路由 Lottie JSON / PAG / 静态图片；框架先显示、解码后端后台或点击装入；内联 lottie-web 5.12.2 与 libpag Web SDK（Apache-2.0，见 NOTICE.txt） |

历史版本说明：`apps/lottie-player/` 与 `apps/pag-player/` 是合并前的两个单格式播放器，保留在仓库供回溯与旧链接使用，**不再作为门户入口**，也不列入程序清单；新格式一律由本地预览器的后端注册表接入，不再新增网页。

新增程序：在 `apps/` 下建子目录，放一个自包含 HTML 与 `README.md`，然后在本表加一行、在 `index.html` 复制一张卡片并更新 `data-tools`（唯一数量声明）；首图轮播与左右箭头由卡片网格自动生成，无需改首图、在 `schema/sources.json` 登记真源、在 `CHANGELOG.md` 加版本节。`python tools/verify-standard.py` 会校验卡片数 = `data-tools` = 本表行数，并校验首图从卡片单一真源生成、卡片不是整卡链接、favicon 全套与 token 对比度。

## 快速开始

打开 `apps/image-cropper/图片裁剪工具.html` 或 `apps/previewer/本地预览器.html` 即可使用，无需安装、无需联网、文件不出设备。

维护者：

```bash
python -m pip install -r requirements.txt
python tools/repo-kit/check_repo.py --root .
python tools/repo-kit/generate.py --root . --check
pwsh tools/update-repo-kit.ps1 -Check
python tests/gate_release.py
```

## 文档

- [AGENTS.md](AGENTS.md) — AI / 维护者入口：技术栈、关键坑、约定、命令
- [DEVELOPMENT.md](DEVELOPMENT.md) — 架构说明与关键问题记录
- [CHANGELOG.md](CHANGELOG.md) — 版本历史
- [docs/index.md](docs/index.md) — 生成索引与文档导航

## 边界

由 `knowledge-base/模板库/新项目模板` 的 `monorepo` profile 初始化，遵循单项目规范 v3.0.0。
机器只保结构、链接、真源与新鲜度；语义正确性靠人审。
