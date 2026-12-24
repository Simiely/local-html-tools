# Lottie 播放器

单文件 HTML 版 Lottie 动画播放器：把 `.json` 拖进窗口即播，纯本地运行，零依赖、零联网。

## 功能

- 拖放 / 选择多个 JSON，左侧列表切换、单项移除、一键清空（自建模态确认）
- 播放 / 暂停 / 重播 / 循环 / 0.25×～4× 速度、进度条逐帧、方向键 ±1 帧
- 四档背景：棋盘格（透明）/ 深色 / 浅色 / 自定义颜色
- 自定义背景色三条通道：`<input type="color">`（全引擎）、EyeDropper 吸色（能力检测，仅桌面 Chromium/Edge）、画面取色（Safari / Firefox / 鸿蒙可用）
- 顶栏居中快捷键条、点击舞台暂停、F11 全屏
- 缺 `w/h` 的预合成图层在内存中补全，不改动原文件（避免 `clipPath` 出现 undefined 把画面裁空）

## 兼容

内联 lottie-web 5.12.2；无 fetch、无 ESM、无外链。`file://` 双击即用，Windows / macOS / 鸿蒙浏览器均可用；吸色按钮按能力检测自动隐藏，降级为画面取色与颜色选择器。

## 与桌面版的关系

源自 [Simiely/lottie-player](https://github.com/Simiely/lottie-player) 的 `wwwroot/player.html`：桌面壳用 WebView2 虚拟域名绕开 `file://` 的 fetch 限制，本版只走 `DataTransfer → FileReader → JSON.parse → lottie.loadAnimation`，因此网页里天然不需要桌面壳。命令行打开与拖到 exe 图标这两项桌面特性由网页内拖放替代。

## 内核与 UI 现状

会话世代 + 唯一提交门禁 + 统一收尾（异步结果无权覆盖新会话）；UI 色值全部收敛到 `:root` token，遮罩自带稳定背板，全背景态组合对比达标。仍是单文件、无构建依赖。
