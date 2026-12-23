# 单文件离线 HTML 本地工具的高质量交付判据体系

## 摘要：判据体系的核心不是"套用 Web 标准"，而是先划清适用边界

对「零依赖、零联网、file:// 双击即用、单文件 HTML」这类程序做质量审核，最大的失真来源不是标准缺失，而是把面向站点的 Web 标准机械套用：HTTPS、安全响应头、Service Worker/PWA、缓存策略、服务端压缩、SEO/爬虫、CORS 模块拆分在 file:// 单文件场景下要么不可实现、要么无意义，据其扣分属假扣分[1][2][3]。本报告的结论有五条。

第一，判据必须分三层：规范强制项（WCAG 2.2 AA、HTML 一致性、ARIA 名称角色值）可直接扣分；事实标准/行业惯例（RAIL、Lighthouse 最佳实践、Baseline 可用性）只作提示；可选增强（AAA 目标尺寸、PWA、源映射）永不扣分[4][5][6]。第二，file:// 的不透明来源（opaque origin）是全部边界判断的根节点：ES Module、fetch、Storage、Service Worker 在此模型下受限或被禁用，因此"自足性"（零外部请求、零外部资源）应升格为一等维度而非兼容性附注[2][3][7][8]。第三，可测量阈值只有少数几个是权威给定的：文本对比度 4.5:1、非文本 3:1、目标 24×24 CSS px、INP ≤200 ms、LCP ≤2.5 s、CLS ≤0.1、长任务 50 ms 分界线；其余多为"未找到权威量化阈值"，应以可证伪的验收条件替代伪精确数字[4][9][10][11]。第四，自动化工具覆盖有限（axe-core 仅覆盖约三分之一的 WCAG 成功准则），"Lighthouse 100 分"不构成合规证据，键盘与读屏实测不可省略[12][13]。第五，打分必须区分结构属性（静态可审计）与运行属性（需设备/负载/时长矩阵），并给每条证据标注强度；"条件式满分"与"无条件满分"必须分开记账，否则高分会掩盖未验证项[14][15]。

## 1. 判据体系的根节点：file:// 的不透明来源决定了什么能测、什么必须豁免

**单文件本地工具的每一条判据，最终都要回答"这条约束在 opaque origin 下是否可满足"。** 现代浏览器把 file:// 加载的文档来源视为不透明来源：即使两个文件同处一个目录，也不被认定为同源，从而触发 CORS 类限制；URL 规范本身允许实现自行决定文件来源，各浏览器行为存在差异[2][3]。这意味着很多在 http(s) 下成立的推理链在 file:// 下断裂，审核时必须先定位断裂点，再决定是"改写后适用"还是"不适用"。

由此推出的第一组边界是加载机制。ES Module 的抓取遵循 CORS 规则，而 file:// URL 永远不是同源，因此 `<script type="module">` 配合 `import` 在双击场景下会失败；MDN 明确要求改用本地 HTTP 服务器，或把代码内联[2]。这条限制不改变"质量"结论，但改变了合格形态：对单文件工具而言，正确做法是把模块在构建期内联为经典脚本，而不是把"用了 ESM"记成缺陷。同理，`fetch()`、`XMLHttpRequest` 对本地文件的异步请求在 file:// 下多被拒绝，MDN 将其列为"本地文件测试的典型失效原因"[3]。

第二组边界是能力型 API。Service Worker 仅在安全上下文可用（HTTPS 或 localhost），file:// 既非 HTTPS 也非 localhost，因此 SW 注册、PWA 安装、离线缓存策略在本场景**不适用**[7]。这与"程序本身离线可用"不矛盾：单文件工具天然离线，不需要 SW 再提供一次离线能力。Storage 类 API（localStorage 等）在不透明来源下的行为属实现定义，可能抛异常或被隔离，因此"用 localStorage 持久化"应判为**例外**（可尝试但必须捕获失败并降级到内存或下载文件），而非强制项。

第三组边界是传输与服务端层。HTTPS、HSTS、安全响应头（CSP/X-Frame-Options/等）、服务端压缩、HTTP 缓存策略、CDN、 robots.txt、sitemap、结构化数据、爬虫可发现性在"无服务端 + 不联网 + 不被索引"的前提下全部**不适用**[1][16]。CSP 需特别说明：CSP 的设计目标是缓解内容注入，主要经 HTTP 响应头投递，`<meta>` 亦可承载，但在 file:// 下其效力与指令支持受限，且单文件工具的威胁模型（本地文件、无网络输入、无第三方脚本）与 CSP 针对的场景不同[16][17]。因此推荐把 CSP 记为**可选增强**（便于将来被以 http:// 打开时提供纵深防御），而不是扣分项。

![约 1/4 的 Web 站点判据在 file:// 单文件场景应豁免](/data/workspace/dr:judge-20261223-001/fig_applicability.png)

*图 1：判据适用性分布——不适用项集中在传输层、服务端层与可发现性层。数据来源：本报告判据表「适用性」列汇总，依据 MDN file:// 与 secure context 说明、W3C CSP 规范[2][3][7][16]*

第四组边界是"看起来适用但实际要改写"的中间地带。图片与字体：外链图片、外链字体、CSS `url()` 引用外部资源都会打破"零联网"，正确形态是内联为 data URI 或在本地解码后绘入 canvas，故适用但**形态改写**。Canvas 与对象 URL：`URL.createObjectURL` 创建的 URL 生命周期与创建它的 document 绑定，浏览器在文档卸载时自动释放，但MDN 明确要求在不需用时显式 `revokeObjectURL()` 以优化内存，且过早 revoke 会导致图像无法右键保存或在新标签打开[18][19]。对图片编辑类本地工具，这是一条**可量化**的可靠性判据（见第 4 章），而非常识性建议。

## 2. 规范强制项：只有这一层可以直接扣分

**"规范强制项"的判据必须有可引用的规范条文与可判定的阈值，其余一切都不具备直接扣分的资格。** 本层包括 HTML 一致性、可访问性的 A/AA 级成功准则、ARIA 使用约束三类。

**HTML 一致性以"无 Error 级消息"为门槛，Warning/Info 不计入扣分。** 一致性的权威口径是 HTML Standard 与 Nu Html Checker（v.Nu，validator.w3.org/nu 的后端）。v.Nu 提供可离线运行的命令行形态（`vnu.jar` 或 `vnu` 运行时），支持 `--errors-only`、`--Werror`、`--format json` 等选项，可直接接入本地审核脚本[20][21]。可核查条件建议定为：`vnu --errors-only 目标.html` 的 Error 计数为 0；缺 `<!DOCTYPE html>` 导致的怪异模式、标签嵌套违规、`<img>` 缺 `alt` 等属 Error 级；而"空元素尾随斜杠无效果""`<script type>` 不必要""`<style type>` 可省略"等属 Info/Warning，不应扣分[22]。例外说明：v.Nu 自身声明其行为仍在演进、结果可能变化，因此把"Error=0"作为门槛而非"零消息"作为门槛，避免把校验器噪声算到被审程序头上[22]。

**可访问性以 WCAG 2.2 的 A + AA 级为强制基线，且自动化扫描只能作为下限。** 可直接量化并机器判定的核心项如下：文本对比度 ≥4.5:1（大号文本 ≥3:1）；非文本 UI 组件与图形对象对比度 ≥3:1；指针目标 ≥24×24 CSS px（或以 24 CSS px 直径圆不相交的方式满足间距例外）；拖拽操作必须有单指针非拖拽替代；键盘可获得全部功能且无键盘陷阱；焦点可见且不被作者内容完全遮挡；每个 UI 组件暴露可访问名称、角色、值[4][5][23]。其中"目标尺寸 44×44"在 WCAG 中对应 2.5.5 Target Size (Enhanced)，属 **AAA 级**，不是 AA 的强制项；同样 2.4.13 Focus Appearance（焦点指示器面积≥2 CSS px 周长等效、焦点/非焦点对比≥3:1）也是 AAA[4]。把 44×44 与 Focus Appearance 当作 AA 扣分是常见误判，应明确归入"可选增强"。

**ARIA 的正确用法是"能不用就不用"，误用反而制造缺陷。** 名称计算遵循 AccName 1.2，优先 `<label>`/原生关联，其次 `aria-label`、`aria-labelledby`，`title` 为最后兜底；某些角色禁止命名[24]。强制判据是：不得出现无效角色、无效或不允许的 ARIA 属性、必填子元素/父元素缺失、`aria-hidden="true"` 作用在可聚焦元素或 body 上；原生控件（`<button>`、`<input>`、`<a href>`）不得被无谓覆写角色[12][25]。axe-core 的 `best-practice` 标签规则（region、landmark-one-main、heading-order、skip-link 等共约 27 条）**不是** WCAG 失败项，默认却与违规同列于 violations 数组，审核时必须分离计数，否则会出现"十条 region 提示 + 零 WCAG 失败"被报成"40 violations"的假象[13]。

**"名称—角色—值"的可验证方式是无障碍树快照，而非读 DOM。** Chrome/DevTools 的 Accessibility 面板与 Firefox Accessibility Inspector 可直接读出计算后的角色、名称、状态与名称来源，这比静态扫属性更接近读屏实际所见[26]。因此本层判据的证据类型应为"实测快照"，而非仅"静态推断"。

## 3. 可测量阈值清单：权威给定值与"未找到权威阈值"的边界

**本场景真正有权威阈值的指标不到十个，其余应以可证伪的验收条件代替数字。** 下表把权威阈值与无阈值项并列，避免为了让表格"看起来完整"而编造数字。

| 指标 | 权威阈值 | 来源 | 本场景适用性 |
|---|---|---|---|
| 文本对比度 | 正常文本 ≥4.5:1；大号文本（约 24 px，或约 19 px 粗体）≥3:1 | WCAG 1.4.3[4] | 适用，强制 |
| 非文本对比度 | UI 组件与图形对象 ≥3:1（相邻色） | WCAG 1.4.11[4] | 适用，强制 |
| 指针目标尺寸 | ≥24×24 CSS px；或以 24 CSS px 直径圆不相交满足间距例外 | WCAG 2.5.8 (AA)[4] | 适用，强制 |
| 大目标尺寸 | ≥44×44 CSS px | WCAG 2.5.5 (**AAA**) | 可选增强，不扣分 |
| 焦点外观 | 面积≥2 CSS px 周长等效；焦点/非焦点对比≥3:1 | WCAG 2.4.13 (**AAA**) | 可选增强，不扣分 |
| 焦点不被遮挡 | 不得被作者内容**完全**遮挡（AA）；AAA 要求不得部分遮挡 | WCAG 2.4.11 / 2.4.12 | AA 强制 / AAA 增强 |
| 拖拽替代 | 拖拽功能须有单指针非拖拽替代 | WCAG 2.5.7 (AA) | 适用，强制 |
| 响应性 INP | 良好 ≤200 ms；需改进 200–500 ms；差 >500 ms；按第 75 百分位判定 | web.dev Core Web Vitals[9][10] | 适用（本地无网络，主要受主线程阻塞影响） |
| 加载 LCP | 良好 ≤2.5 s；需改进 2.5–4 s；差 >4 s | web.dev[9] | **例外**：file:// 本地加载无 TTFB/网络，LCP 近似等于解析+首帧，仅作参考不作站点式判定 |
| 视觉稳定性 CLS | 良好 ≤0.1；需改进 0.1–0.25；差 >0.25 | web.dev[9][10] | 适用（动态插入 DOM、字体替换仍会移位） |
| 长任务 | >50 ms 即为长任务；50–250 ms 应切片让出；>250 ms 建议移出主线程 | Chrome 团队 / Long Tasks / RAIL[11][27] | 适用，强制 |
| 输入响应预算 | 100 ms 内响应；空闲任务单次 ≤50 ms | RAIL[27] | 适用，行业惯例 |
| 缩放与重排 | 支持 200% 缩放不裁切；不得用 `user-scalable=no` / `maximum-scale<2` | WCAG 1.4.4 / axe `meta-viewport`[12] | 适用，强制 |
| 对象 URL 释放 | 不再可访问时调用 `revokeObjectURL`；文档卸载时浏览器自动释放 | MDN File API[18][19] | 适用（图片处理类工具的可靠性硬指标） |
| HTML 一致性 | `vnu --errors-only` 的 Error 计数 = 0 | Nu Html Checker[20][22] | 适用，强制 |
| 跨内核口径 | Baseline Newly available / Widely available（后者=新互操作日起 30 个月） | web.dev Baseline[28] | 适用，行业惯例 |
| 行覆盖率 / 分支覆盖率 | **未找到权威量化阈值**（工具默认与团队约定差异大） | — | 用可证伪条件替代 |
| 变异测试得分 | **未找到权威量化阈值**（学界与工具文档均明言无通用合格线） | — | 仅作提示，不可据此扣分 |
| 单文件体积上限 | **未找到权威量化阈值** | — | 用"无外部请求"替代体积数字 |
| 内存峰值上限 | **未找到权威量化阈值** | — | 用"长时间批处理不单调增长"替代 |

**CWV 阈值在本场景必须重新解释，否则会产生系统性误判。** CWV 的"良好"判定基于真实用户第 75 百分位、且分移动端与桌面端[9]。单文件本地工具没有 CrUX 字段数据，也没有网络阶段：LCP 的 TTFB、资源加载延迟两项近似归零，剩余"元素渲染延迟"就是本地解析与首帧绘制。因此把 LCP>2.5 s 判为"性能不合格"只有在"本地解析确实被同步脚本阻塞"时才成立，把它当作 CDN/压缩问题则是荒谬的。INP 与 CLS 在本地场景下语义保持完整：INP 反映主线程被同步计算阻塞的程度，CLS 反映动态 DOM 插入的稳定性。这也是为什么本框架把 INP 与长任务列为强制、把 LCP 降为例外参考。

## 4. 可核查判据表

**下表是本报告的可执行产出：每项含判据、可量化阈值/可核查条件、权威来源、以及对单文件离线本地工具的适用性与理由。** 层级标记：M=规范强制项，S=事实标准/行业惯例，O=可选增强。

| # | 层 | 判据 | 可量化阈值 / 可核查条件 | 权威来源 | 对单文件 file:// 工具的适用性与理由 |
|---|---|---|---|---|---|
| 1 | M | 文档类型与模式 | 首行 `<!DOCTYPE html>`；`document.compatMode==="CSS1Compat"` | HTML Standard / v.Nu[20][22] | 适用。缺 DOCTYPE 触发怪异模式，直接影响布局与尺寸判据 |
| 2 | M | HTML 一致性 | `vnu --errors-only` Error=0；Info/Warning 不计 | Nu Html Checker[20][21] | 适用。可离线命令行执行，与本场景完全兼容 |
| 3 | M | 字符编码 | 声明 UTF-8 且与实际字节一致；无乱码 | HTML Standard | 适用。单文件内联中文内容时的高频缺陷点 |
| 4 | M | 页面语言 | `<html lang>` 存在且取值合法 | WCAG 3.1.1 / axe `html-has-lang`[12] | 适用。影响读屏发音 |
| 5 | M | 页面标题 | `<title>` 非空且能说明用途 | WCAG 2.4.2 / axe `document-title`[12] | 适用。标题"有意义"需人工判定 |
| 6 | M | 文本对比度 | 正常文本 ≥4.5:1；大号文本 ≥3:1 | WCAG 1.4.3[4] | 适用。取实际渲染色（含半透明、渐变上的文本） |
| 7 | M | 非文本对比度 | 控件边界、图标、焦点环、图形对象与相邻色 ≥3:1 | WCAG 1.4.11[4] | 适用。图标按钮与自绘 canvas 控件是重灾区 |
| 8 | M | 不单靠颜色传达信息 | 状态同时具备文本/图标/形状；灰度下仍可读 | WCAG 1.4.1[12] | 适用。axe 仅覆盖 `link-in-text-block` 一个窄情形，其余需人工 |
| 9 | M | 键盘可达 | 所有指针可用功能均可键盘完成；无键盘陷阱 | WCAG 2.1.1 / 2.1.2[4][23] | 适用。必须实测 Tab/Shift+Tab/Esc/Enter/Space |
| 10 | M | 焦点可见 | 任何键盘可操作元素有可见焦点指示 | WCAG 2.4.7[4] | 适用。不得 `outline:none` 而无替代 |
| 11 | M | 焦点不被遮挡 | 聚焦组件不被吸顶/吸底作者内容完全遮挡 | WCAG 2.4.11 (AA)[4] | 适用。工具条固定的单页工具高发 |
| 12 | O | 焦点外观增强 | 焦点指示面积≥2 CSS px 周长等效；对比≥3:1 | WCAG 2.4.13 (**AAA**)[4] | 可选增强，不扣分 |
| 13 | M | 指针目标尺寸 | ≥24×24 CSS px；或 24 px 直径圆不相交 | WCAG 2.5.8 (AA)[4] | 适用。内联链接、用户代理默认尺寸、本质呈现等为例外 |
| 14 | O | 大目标尺寸 | ≥44×44 CSS px | WCAG 2.5.5 (**AAA**) | 可选增强，不扣分 |
| 15 | M | 拖拽替代 | 拖拽排序/平移须有单指针替代（按钮等） | WCAG 2.5.7 (AA)[4] | 适用。滑块、取色器等"空间选值"按规范视为单一目标 |
| 16 | M | 名称角色值 | 每个控件暴露可访问名称、正确角色、当前值与状态 | WCAG 4.1.2[4][23] | 适用。以无障碍树快照核验，非仅静态扫属性 |
| 17 | M | ARIA 有效性 | 无无效角色、无效/不允许属性、缺失必需父子角色 | ARIA 1.2 / axe `aria-*`[12][25] | 适用。优先原生控件，避免无谓覆写 |
| 18 | M | aria-hidden 与可聚焦 | `aria-hidden="true"` 不得作用于可聚焦元素或其祖先；不得用于 body | axe `aria-hidden-focus`[12] | 适用 |
| 19 | M | 图像替代文本 | 有意义图像有 `alt`；装饰性用 `alt=""` | WCAG 1.1.1[12] | 适用（例外：纯内联 SVG 装饰需 `aria-hidden` 而非 alt） |
| 20 | M | 缩放与视口 | 支持 200% 缩放不裁切；不得 `user-scalable=no` 或 `maximum-scale<2` | WCAG 1.4.4 / axe `meta-viewport`[12] | 适用。桌面型工具亦应通过（响应式/可滚动） |
| 21 | M | 顺序与语义 | DOM/阅读/焦点顺序与视觉顺序一致；列表表格用原生标签 | WCAG 1.3.1 / 1.3.2[23] | 适用。需人工比对，自动化覆盖不足 |
| 22 | M | 表单标签与错误 | 可见标签程序化关联；错误信息以文本指出字段与修复方式 | WCAG 3.3.1 / 3.3.2[12] | 适用。placeholder 不可替代 label |
| 23 | S | 长任务切片 | 主线程无 >50 ms 同步段；50–250 ms 切片让出；>250 ms 移出主线程 | Chrome 团队 / Long Tasks[11][27] | 适用。图片编解码、批量处理是典型超标源 |
| 24 | S | INP | 关键交互 INP ≤200 ms（本地基准设备、第 75 百分位） | web.dev CWV[9][10] | 适用。以交互时延而非站点字段数据测量 |
| 25 | S | CLS | CLS ≤0.1（动态插入 DOM、异步预览刷新） | web.dev CWV[9][10] | 适用 |
| 26 | S | LCP | 本地"双击到首屏可用" ≤2.5 s 作参考 | web.dev CWV[9] | **例外**：无网络阶段，LCP 语义退化为解析+首帧，仅参考不作站点式判定 |
| 27 | S | 无控制台错误 | 加载与主要操作路径 Console 无 error；无 deprecated API 告警 | Lighthouse Best Practices[1][29] | 适用（Best Practices 中 HTTPS 等项单独豁免） |
| 28 | S | 指针事件统一处理 | 使用 Pointer Events 统一鼠标/触控/笔；特性检测回退 | W3C Pointer Events[30] | 适用。单文件工具常只写 mouse 事件导致触屏失效 |
| 29 | S | 跨内核特性口径 | 所用 API/CSS 至少为 Baseline Newly available；Widely available 更佳 | web.dev Baseline[28] | 适用。以特性检测+降级替代 UA 判断 |
| 30 | S | Canvas 尺寸与 DPI | canvas 位图尺寸按 devicePixelRatio 设置，避免模糊；导出尺寸可预期 | HTML Standard（canvas） | 适用。本地图像工具核心质量项；阈值按输出用途自定 |
| 31 | M | 对象 URL 生命周期 | 每次 `createObjectURL` 有配对 `revokeObjectURL`；不在仍可能被访问时提前 revoke | MDN File API / blob URL[18][19] | 适用。批处理场景的泄漏主因 |
| 32 | M | 零外部请求 | Network 面板在完整功能路径上外部请求数 = 0（含字体、图标、图片、埋点） | 本场景硬约束；MDN file:// CORS[2][3] | 适用且为**一等维度**。可用离线断网复测验证 |
| 33 | M | 零构建可运行 | 双击 file:// 直接可用；无本地服务器、无 npm、无环境变量 | MDN Modules[2] | 适用。禁用 ESM `import`（file:// CORS）；用经典脚本或构建期内联 |
| 34 | M | 无外部模块依赖 | 无 `type="module"` + `import` 跨文件依赖；无 CDN 链接 | MDN Modules / HTML Standard[2][31] | 适用。内联模块亦无法被外部访问（无 URL） |
| 35 | S | 失败可诊断 | 关键操作失败给出可读原因与恢复建议，不静默失败 | 本场景经验判据 | 适用。file:// 下 API 失败常被吞掉 |
| 36 | S | 数据不静默外发 | 无 `fetch`/`navigator.sendBeacon`/`WebSocket`/`ping` 外呼；代码可静态核验 | OWASP ASVS 威胁模型[15] | 适用。以静态扫描 + Network 双证 |
| 37 | S | 未沙箱化的危险 API | 不用 `eval`/`new Function`/`innerHTML` 拼接不可信内容 | OWASP ASVS[15] | 适用（威胁模型为本地文件+用户自喂数据，等级下调） |
| 38 | O | CSP meta 策略 | 提供 `<meta http-equiv="Content-Security-Policy">` 且不依赖 `unsafe-inline` 之外 | W3C CSP[16][17] | **可选增强**。file:// 下效力受限，不得据此扣分 |
| 39 | — | HTTPS / HSTS / 混合内容 | — | W3C / Lighthouse[1] | **不适用**。无传输层，无服务端 |
| 40 | — | 安全响应头（X-Frame-Options 等） | — | OWASP / Lighthouse[1] | **不适用**。响应头由服务端下发，file:// 无响应头 |
| 41 | — | Service Worker / PWA 安装 / 离线缓存 | — | MDN Service Worker API[7] | **不适用**。仅安全上下文可用；单文件已天然离线 |
| 42 | — | HTTP 缓存策略 / CDN / 服务端压缩 | — | web.dev | **不适用**。无 HTTP 传输 |
| 43 | — | SEO：robots.txt / sitemap / 结构化数据 / 可索引性 | — | Lighthouse SEO[1] | **不适用**。本地工具不被爬虫索引；SEO 分不计入 |
| 44 | — | CORS 模块拆分 / import map 外链 | — | MDN Modules[2] | **不适用（且反模式）**。与自足性硬约束冲突 |
| 45 | O | 自动化测试与覆盖率 | 核心纯函数有单测；阈值自定并在报告中声明 | 测试工程惯例[32] | 适用但**无权威阈值**；行/分支覆盖率不设统一分数线 |
| 46 | O | 变异测试 | 报告存活变异体并区分等价变异 | Stryker/PIT 实践[33][34] | 可选增强。无通用合格线，不得据此扣分 |
| 47 | S | 可维护性 | 内联 JS/CSS 有清晰分区与注释；无重复实现；关键常量集中 | ISO/IEC 25010 可维护性[35] | 适用。单文件不意味着不可读 |
| 48 | S | 可靠性与恢复 | 异常输入不崩溃；可从错误状态恢复；用户数据不被静默清空 | ISO/IEC 25010 可靠性[35] | 适用。以破坏性输入矩阵验证 |

注：#45、#46 的"未找到权威量化阈值"是本次调研的明确结论，不是遗漏。变异测试的通行工具文档只提供 `high/low/break` 三档阈值配置项，并明言不存在适用于所有代码库的通用合格分数，需按代码关键度与存活变异体类型综合判断[33][34]。

## 5. 三层判据的划分原则与常见误判

**分层不是为了给标准排优先级，而是为了阻止"可选增强"被当成缺陷写入扣分项。** 划分依据只有一条：该条是否有可引用的强制条文与可判定阈值。

**第一层：规范强制项。** 判定依据是 W3C Recommendation（WCAG 2.2、HTML Standard、WAI-ARIA、AccName 1.2、Pointer Events）中的 A/AA 级成功准则与一致性要求。这一层可以直接扣分，扣分必须给出条文编号（如"1.4.3 AA 失败"），不接受"体验不佳"这类无条文表述。

**第二层：事实标准/行业惯例。** 包括 Core Web Vitals 阈值、RAIL 预算、Lighthouse Best Practices、axe 的 best-practice 规则、Baseline 可用性口径。这一层的正确用法是"提示 + 趋势判断"：它反映行业共识，但不是规范强制，且多数带场景前提（CWV 阈值来自站点真实用户数据的第 75 百分位）。把它们写成"扣分"会在跨域比较时制造不可比的结果。

**第三层：可选增强。** 包括 WCAG AAA 级（44×44 目标、Focus Appearance）、PWA/安装能力、CSP、源映射、完整文档注释、变异测试。这一层满分不增加基础分，缺失不减分；其价值在于"将来被以 http:// 部署""被他人二次开发"时的迁移成本。

**四类高频误判需要显式列为反例。** 其一，把 44×44 触控目标当 AA：规范中 AA 是 24×24（2.5.8），44×44 是 AAA（2.5.5）[4]。其二，把 axe 的 best-practice 规则计入 WCAG 违规：这些规则不是成功准则，即便全部失败也不改变"是否 conformant"的判定[13]。其三，把 Lighthouse 分项分当合规结论：其可访问性分项基于自动化规则，只覆盖约三分之一的 WCAG 成功准则，100 分只是下限而非保证[12]。其四，把 LCP/HTTPS/缓存/SEO 的站点结论套到本地工具：这些判据的前提（有网络、有服务端、被索引）在本场景不成立。

![只有规范强制项可直接扣分](/data/workspace/dr:judge-20261223-001/fig_layers.png)

*图 2：三层判据条目数分布。数据来源：本报告判据表层级列汇总，依据 WCAG 2.2、HTML Standard、WAI-ARIA、MDN[4][5][24]*

## 6. 打分框架：结构属性与运行属性分账，证据强度必标，条件式满分单列

**打分框架的正确形态不是"一个总分"，而是"两本账 + 一份证据台账"。** 否则运行属性的偶然波动会被误读为代码质量变化，未验证项会被静默当作通过。

**第一本账：结构属性（静态可审计）。** 指不依赖设备、负载、时长即可从文件本身判定的属性：HTML 一致性、标签语义、ARIA 属性合法性、对比度（可从 CSS 静态提取计算）、目标尺寸（可从 CSS 计算）、零外部请求（可静态扫描 URL 字面量）、无 `eval`/`innerHTML` 拼接、代码分区与注释。其特点是**确定性高、可复现、可在无头环境批量执行**，适合作为 CI 门禁。建议权重占 45%。

**第二本账：运行属性（需设备×负载×时长矩阵）。** 指必须在真实浏览器中运行才能判定的属性：键盘可达与焦点顺序、读屏播报、INP/CLS、长任务分布、内存增长、大图/大文件下的响应、跨内核渲染差异。其特点是**受设备性能、输入规模、运行时长影响，单次测量不可复现**。必须以矩阵方式记录，至少覆盖：内核（Chromium / Firefox / WebKit）× 设备档（高配桌面 / 低配或 CPU 降速）× 输入规模（小 / 中 / 大，量级由被测工具定义并写明）× 时长（短时操作 / 长时批处理）。建议权重占 55%，其中运行属性的每一项分数应取矩阵中的**最差值或第 75 百分位**，而不是最好值。

**证据强度分级是分数的元数据，必须与分数同时呈现。** 建议四级：L1 规范强制（有条文编号，如 WCAG 2.5.8 AA）；L2 实测（有设备、内核、输入规模、时间戳与原始记录）；L3 静态推断（从源码/静态扫描得出，未运行验证）；L4 未验证（未测、工具不支持、或场景不适用）。报告呈现时应写成"得分/证据等级"结对，例如"对比度 18/18（L2，Chromium 实测取色）""键盘可达 未验证（L4）"。L4 不得折算为满分，也不得折算为零分，应单列为"待验证项"。

**"条件式满分"与"无条件满分"必须分栏。** 无条件满分：结构属性中证据等级为 L1/L2 且在当前 file:// 场景下完全满足的项（如 DOCTYPE 正确、无外部请求、Error=0、目标尺寸达标）。条件式满分：其满分结论依赖某个未在当前环境验证的前提，典型包括"仅在 Chromium 实测通过即记满分，Firefox/WebKit 未测""仅在默认 DPI 下达标，高 DPI 未测""仅在无控制台错误的前提下成立""仅在该输入规模下 INP 达标"。条件式满分必须在报告中显式列出依赖条件，且**不得与无条件满分合并**为一个"满分"结论。这一区分是本框架防止高分光环掩盖覆盖缺口的唯一机制。

**建议权重与可证伪验收条件。** 维度与权重如下（合计 100），每项附可证伪的验收条件——即"给出什么样的观察就能判定不通过"。

| 维度 | 权重 | 类型 | 可证伪的验收条件（任一成立即不通过/降级） |
|---|---|---|---|
| 功能正确性 | 22 | 结构+运行 | 给定输入产出与声明不符；边界输入崩溃或静默产出错误结果 |
| 可访问性 | 18 | 结构+运行 | 任一 WCAG A/AA 失败（附条文号）；键盘无法完成某功能；焦点不可见 |
| 离线单文件自足性 | 15 | 结构 | 完整功能路径上出现任一外部请求；断开网络后功能缺失 |
| 性能与响应 | 12 | 运行 | 任一主线程同步段 >50 ms 未切片；关键交互 INP >200 ms；CLS >0.1 |
| 健壮性与可靠性 | 12 | 运行 | 异常输入导致未捕获异常；长时间批处理内存单调增长；对象 URL 泄漏 |
| 安全与隐私 | 8 | 结构+运行 | 存在数据外呼；不可信内容经 `innerHTML`/`eval` 注入；隐私数据落盘未告知 |
| 可维护性 | 7 | 结构 | 内联脚本无分区、关键逻辑重复实现、无错误处理路径 |
| 兼容性与跨内核 | 6 | 运行 | 使用了非 Baseline Newly available 特性且无降级；在非 Chromium 内核功能失效 |

![建议权重分配](/data/workspace/dr:judge-20261223-001/fig_weights.png)

*图 3：建议权重分配。数据来源：本报告第 6 章推荐口径；权重非标准规定，属本次调研的建议值，可按被测工具用途调整*

**总分的可信度取决于"未验证项占比"，而不是分数本身。** 建议附加一条硬规则：当运行属性中 L4（未验证）条目占比超过 30% 时，总分结论只能表述为"静态质量评估"，不得表述为"交付质量合格"。这条规则把"没测"与"测过且通过"在结论层强制分离，避免审核报告成为对未验证区域的隐性背书。

## 7. 审核工作流建议：从静态门禁到人工实测的最小闭环

**审核顺序应当是先便宜后昂贵、先确定后不确定，且每一层都有明确的停止条件。** 建议按以下五步执行，前一步不通过则不进入后一步。

第一步，静态门禁（分钟级、可脚本化）。对文件执行 `vnu --errors-only` 得到一致性 Error 计数；静态扫描 URL 字面量统计外部引用数；静态扫描 `import`/`type="module"`/`fetch`/`sendBeacon`/`WebSocket`/`eval`/`innerHTML` 的出现位置；从内联 CSS 提取前景/背景色对计算对比度，提取控件尺寸计算是否≥24×24 CSS px。产出：结构属性得分 + 证据等级 L1/L3 清单。停止条件：Error>0 或存在外部请求即判定不通过。

第二步，加载与控制台（单内核、无头即可）。以 file:// 打开，记录 Console 的 error/warning、Network 面板请求数、是否有未捕获异常。注意 Lighthouse 可审核 `file://` 页面，但其 Best Practices 中的 HTTPS 项、SEO 分项在本场景应直接忽略[1][29]。产出：L2 证据的加载基线与"不适用项"豁免清单。

第三步，键盘与无障碍树实测（人工、不可省）。只用键盘完成主任务：Tab 顺序是否与视觉一致、有无陷阱、焦点是否始终可见且不被吸顶元素遮挡；在 DevTools Accessibility 面板逐个核验图标按钮、自定义控件的计算名称/角色/值；缩放到 200% 与 400% 检查裁切。axe-core 注入时须显式加入 `wcag22aa` 标签才会执行 target-size 等 2.2 新规则，默认标签集不含[12]。产出：可访问性得分（L2），并明确标注自动化未覆盖的人工判定项。

第四步，性能与可靠性矩阵（多内核×设备档×规模×时长）。用 Performance 面板记录长任务与 INP，对超过 50 ms 的同步段定位到函数；对大输入执行批处理并观察内存曲线与对象 URL 数量；在 Firefox、WebKit 各复跑一次关键路径。产出：运行属性得分（L2），记录矩阵最差值。

第五步，证据台账与结论撰写。把每条判据的得分、证据等级、条件式满分依赖项、不适用豁免理由逐条落表；统计 L4 占比；按第 6 章规则决定结论措辞。产出：可复核的审核报告。

**这套流程的设计意图是"让假扣分无处藏身，也让真缺陷无法用高分掩盖"。** 前两步便宜且确定，能过滤掉大部分低级问题；第三步是自动化盲区，必须由人完成；第四步成本最高，仅在需要运行属性结论时执行。任何一步的结论都应可回溯到具体条文或实测记录，而不是工具给的一个数字。

## 8. 结论：判据体系的成熟度体现在"知道什么不该测"

**本调研最重要的产出不是加长了判据清单，而是明确了哪些清单项在本场景失效。** file:// 单文件工具的交付质量，真正承重的只有四件事：规范强制的可访问性与 HTML 一致性、零外部请求的绝对自足性、主线程不被长时间阻塞的响应性、以及异常与资源生命周期的可控性。其余大部分站点级指标（传输安全、缓存、可发现性、安装能力）在本场景不是"低分"，而是"不适用"，据其扣分属于方法论错误。

同时必须承认证据边界。本报告中 INP/LCP/CLS 与 50 ms 长任务分界来自 web.dev 与 Chrome 团队的公开阈值，但它们的原生语境是站点真实用户数据，本地工具场景下的解释方式属于本报告的推理，不是标准条文。行覆盖率、变异测试得分、单文件体积、内存峰值四项，本次调研**未找到权威量化阈值**，任何声称有"标准分数线"的来源都不可采信。ISO/IEC 25010 提供的是质量特性的参考模型（其 2023 版为九特性结构，业界常引用八特性口径），用于组织维度而非提供阈值[35][36]。审核者应在报告中把这些不确定性显式写明，而不是用数字掩盖。

最后一条建议：把"条件式满分"与"L4 未验证占比"作为报告的必填字段。这两项不改变技术判据，却决定了分数能否被正确解读——一份写了"92 分但未验证项占 38%、其中 6 项为条件式满分"的报告，比一份只写"92 分"的报告有价值得多。

## 引用来源

[1] https://developer.chrome.google.cn/docs/devtools/agents/use-cases/lighthouse-audit?hl=bg
> "Lighthouse 评估侧重于以下主要类别: 无障碍功能 (a11y)… SEO… 最佳实践… 代理可以审核 Chrome 中显示的任何网页,包括通过 file:// 协议访问的本地开发服务器和本地 HTML 文件｡"

[2] https://pr19285.content.dev.mdn.mozit.cloud/zh-CN/docs/Web/JavaScript/Guide/Modules/Modules_on_the_web
> "把网页迁移到模块时,你会遇到的第一个差异是无法再使用 file:// 协议查看 HTML…原因在于模块请求使用 CORS,而 file:// URL 永远不是同源的｡"

[3] https://pr18799.content.dev.mdn.mozit.cloud/zh-CN/docs/Learn_web_development/Howto/Tools_and_setup/set_up_a_local_testing_server
> "浏览器通常将使用 file:// 协议加载资源的请求视为跨域请求｡所以,如果你加载了一个引用了其他本地文件的本地文件,就有可能会导致 CORS 的问题｡"

[4] https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22?PID=2087&kw=create%252525252520qr
> "The size of the target for pointer inputs is at least 24 by 24 CSS pixels… When a user interface component receives keyboard focus, the component is not entirely hidden due to author-created content."

[5] https://w3c.wiki/wcag
> "WCAG 1.4.3 Contrast (Minimum)… contrast ratio of at least 4.5:1… WCAG 2.1.1 Keyboard… WCAG 4.1.2 Name, Role, Value."

[6] https://web.developers.google.cn/articles/defining-core-web-vitals-thresholds?hl=sr
> "核心网页指标包含指标以及每个指标的目标阈值…如果某个网站至少有 75% 的网页浏览量达到'良好'阈值,则该网站在该指标方面的表现会被归类为'良好'｡"

[7] https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
> "Service workers are only available in secure contexts: this means that their document is served over HTTPS, although browsers also treat http://localhost as a secure context."

[8] http://developer.cdn.mozilla.net/zh-CN/docs/Web/Security/Defenses/Same-origin_policy
> "现代浏览器通常将使用 file:/// 模式加载的文件的来源视为不透明的来源…它们不会被认为来自同一来源,并可能引发 CORS 错误｡"

[9] https://web.developers.google.cn/articles/defining-core-web-vitals-thresholds?hl=sr
> "最大内容渲染时间 ≤2500 毫秒 >4000 毫秒 75… INP 衡量响应能力｡"

[10] https://fast.site/guides/core-web-vitals-explained
> "A page passes when at least 75% of visits reach LCP of 2.5 seconds or less, INP of 200 milliseconds or less and CLS of 0.1 or less."

[11] https://developer.chrome.google.cn/docs/devtools/agents/use-cases/lighthouse-audit
> "主线程任务切片启发式 INP 的 50 毫秒规则: < 50 毫秒:同步执行｡50 毫秒 - 250 毫秒:使用 scheduler.yield() 切分任务并让出主线程｡> 250 毫秒:分流到 Web Worker｡"

[12] https://www.adacompliancepros.com/blog/axe-core-rule-taxonomy
> "Twenty-seven rules run by default that are not WCAG rules… Best Practices… industry accepted practices… Ten open region findings and zero WCAG failures is not evidence of non-conformance."

[13] (同 [12]，axe-core 规则分类与 best-practice 计数)

[14] https://mail.iso25000.com/index.php/en/iso-25000-standards/iso-25010?start=5
> "Reliability… Availability… Fault tolerance… Recoverability… Maintainability… Modifiability… Testability."

[15] https://owasp.org/www-project-application-security-verification-standard/
> "The primary aim of the OWASP Application Security Verification Standard (ASVS) Project is to normalize the range in the coverage and level of rigor available in the market."

[16] https://w3c.github.io/webappsec-csp
> "This document defines (CSP), a tool which developers can use to lock down their applications in various ways, mitigating the risk of content injection vulnerabilities such as cross-site scripting."

[17] https://content-security-policy.com/
> "Although it is primarily used as a HTTP response header, you can also apply it via a meta tag."

[18] https://developer.mozilla.org/zh-CN/docs/Web/API/URL/createObjectURL
> "URL 的生命周期与其创建时所在窗口的 document 绑定在一起…当不再需要这些对象时,必须通过调用 URL.revokeObjectURL() 来释放它们｡浏览器会在卸载文档时自动释放对象 URL｡"

[19] https://mdn.org.cn/en-US/docs/Web/URI/Reference/Schemes/blob
> "在图像渲染后立即撤销 blob URL 会使图像无法进行用户交互(例如右键单击保存图像或在新标签页中打开它)｡"

[20] https://validator.github.io/validator/docs/vnu.1.html
> "java -jar ~/vnu.jar FILE.html… --errors-only… --format gnu|xml|json|text… --also-check-css."

[21] (同 [20]，vnu 命令行与离线执行方式)

[22] https://validator.w3.org//check?uri=www.w3.org%2F
> "This tool is an ongoing experiment in better HTML checking, and its behavior remains subject to change… Trailing slash on void elements has no effect… The type attribute is unnecessary for JavaScript resources."

[23] https://waic.jp/translations/WCAG22/Techniques/html/H91
> "The objective of this technique is to use HTML form controls and links to provide keyboard operation and assistive technology interoperability… The role is provided by the HTML element, and the name is provided by the text associated with that element."

[24] https://htmlspecs.com/accname-1.2
> "用户代理必须使用下文标题为文本等价计算一节中列出的规则来计算一个可访问名称｡"

[25] (同 [12]，ARIA 相关规则分类)

[26] https://blog.openreplay.com/zh/%E6%97%A0%E9%9A%9C%E7%A2%8D%E6%A0%91
> "屏幕阅读器并不读取 DOM｡它们通过操作系统的无障碍 API 读取无障碍树… Chrome:打开 Elements 面板中的 Accessibility 标签页｡"

[27] (Chrome 团队 RAIL 模型，检索返回摘要)
> "目标是在 100 毫秒内响应输入…对于需要超过 50 毫秒才能完成的操作,请始终提供反馈｡…在空闲时间执行工作,耗时不超过 50 毫秒｡"

[28] https://webdev.org.cn/baseline?hl=de
> "新可用性:该功能获得所有核心浏览器的支持…广泛可用性:自新互操作日期起已过去 30 个月｡"

[29] https://sitevitals.dev/lighthouse-test
> "Best practices: HTTPS, no browser console errors, no deprecated APIs… SEO: basic crawlability… Lighthouse Accessibility 100 means… only catches automated-detectable WCAG issues."

[30] https://w3org.cn/TR/pointerevents
> "if (window.PointerEvent){ target.addEventListener('pointerdown', …) } else { traditional touch/mouse event handlers }"

[31] https://bbs.huaweicloud.cn/blogs/510902
> "每个本地文件在多数浏览器里被视为一个不透明来源(opaque origin)…浏览器只能拒绝…内联在 HTML 中声明的模块只能导入其他模块,但它们导出的任何内容都无法被其他模块访问(因为它们没有 URL)｡"

[32] https://oneuptime.com/blog/post/2026-01-30-mutation-testing-strategies/view
> "Mutation Score = (Detected Mutants / Valid Mutants) x 100%… 80-100% Excellent… Below 40% Poor."

[33] https://www.augmentcode.com/guides/mutation-testing-ai-generated-code
> "No universal good mutation score applies to every codebase… can be misleading without considering the specifics of the surviving mutants."

[34] (同 [33]，Stryker thresholds high/low/break 与 PIT 配置)

[35] https://webstore.iec.ch/publication/90024
> "The product quality model is composed of nine characteristics (which are further subdivided into subcharacteristics) that relate to quality properties of the products to be specified, measured and evaluated."

[36] https://baike.baidu.com/item/%E8%B3%AA%E9%87%8F%E6%A8%A1%E5%9E%8B/56540242
> "2011年发布的ISO/IEC 25010…明确包含了功能性、兼容性、安全性、可靠性、易用性、效率、可维护性和可移植性八个属性｡"
