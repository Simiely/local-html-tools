# PAG 播放器 · 本地单文件工具

拖入 `.pag` 动效即播的本地播放器。单个 HTML 文件，内联 `libpag` Web SDK（`libpag.min.js` + `libpag.wasm` 经 Base64 内联），**零依赖、零联网、`file://` 双击即用**；文件不上传、不落盘服务端。

## 使用

双击 `PAG播放器.html`（或在线打开 https://simiely.github.io/local-html-tools/apps/pag-player/PAG播放器.html ）→ 点「打开 PAG…」或把 `.pag` 拖进窗口 → 自动播放。支持多文件列表、播放/暂停、重播、循环、倍速、逐帧（方向键/进度条）、三档背景、自定义背景色与吸色（按浏览器能力分层）。

## 兼容性边界（如实）

- Web SDK 基于 **WebAssembly + WebGL**；官方兼容表为 Chrome ≥69 / Safari ≥11.3 / Android ≥7 / iOS ≥11.3，**未列鸿蒙 ArkWeb**，真机未验证。
- **带 BMP 序列帧的 PAG 不承诺**：Firefox 需额外 ffavc 软件解码器 wasm，iOS Safari 对 blobURL 视频有已知掉帧/`currentTime` 问题，Android 部分浏览器要求用户交互后才能播视频。本次实测样本为矢量类 `like.pag`。
- 「画面取色」不可用：WebGL canvas 不保留绘制缓冲，`toDataURL` 读不到有效像素；该按钮如实隐藏并登记为能力边界。保底通道是 `<input type="color">`（全引擎可用），增强通道是 EyeDropper（桌面 Chromium，能力检测通过才显示）。
- 体积约 3.79 MiB（其中 wasm 2.85 MB → base64 3.80 MB），比 Lottie 播放器大约 11.7 倍；`PAGInit` 在 Chromium 桌面实测约 51 ms。
- wasm 对象不受浏览器 GC 管理，切换/清空时统一走 `endSession()` 调 `PAGView.destroy()` / `PAGFile.destroy()`；实测 12 次反复切换后 canvas 恒 1、DOM 90 节点。

## 许可

内联的 libpag 为 Apache-2.0，完整许可证与第三方组件清单见 [LICENSE.txt](LICENSE.txt)，归属与修改说明见 [NOTICE.txt](NOTICE.txt)。接入与使用还应遵守 PAG SDK 个人信息保护规则。

## 验证

`python tests/gate_release.py` 中的 PAG 专项（58 项，含 `file://` 内联加载、截图差分渲染证据、会话世代、降级路径与变异防退化）。
