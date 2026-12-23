# 单文件 HTML 本地图片裁剪工具：用「生命周期契约」替代五条对症补丁的质量复审

## 摘要：五条补丁不是五个缺陷，而是三类契约缺位

复审结论是：清单①—⑤中，①②③④不是四个独立缺陷，而是**三类契约缺位**的症状——①是「视觉值没有单一权威定义点」，②是「交互入口没有唯一注册路径」，③是「几何尺寸在生命周期某一刻才被确定」。⑤不属于补丁，它是证据完备性动作，应被改写为「契约在目标矩阵上的验证」。能同时消掉①—④同类型问题族的，不是一个技巧，而是一个可核查的不变量：**「任何参与渲染或交互的值，在使用前必须已在唯一定义点声明并具备确定的尺寸、角色与对比度，且生命周期内只允许通过受控通道变更」**——本报告称其为「先声明后使用契约」（declare-before-use contract），落地为三份清单：token 表、控件注册表、尺寸契约表。

三条关键判断。第一，把对比度约束放在 token 定义处，确实优于逐个控件打补丁：W3C 的判定是「按组件、按状态」而非「按实例」，且 WCAG 4.1.2 明确「标准 HTML 控件按规范使用时已满足」，这意味着治理面应放在定义层与元素选择层，而不是实例修补层[1][7]。第二，CLS 0.975 与 HUD 竖条、结果卡跳动、倍率抖动共享同一根因——尺寸在生命周期某一刻才确定；`hadRecentInput` 只豁免用户输入后 500ms 内的偏移，「切换倍率后 stage 尺寸变化」若超出该窗口即被计入[10][11]。第三，把「>50ms 编码」判为**已知边界**而非硬修，有规范与工程双重依据：`toBlob` 的编码行为由用户代理决定，file:// 下 origin 为 opaque 使 Worker 方案不可靠，而 50ms 是「任务变为长任务」的公认边界而非可硬修目标[12][13][14]。

需要严格约束措辞：本报告不对具体项目打分，不把条件式 85/100 当作质量结论；「条件式满分」的措辞上限由 L4（未验证）项占比决定，在跨内核真机矩阵与 file:// 下 Worker 行为未经实测前，任何「已达标」表述都只能写成「在声明的验证范围内达标」。未找到「一个不变量覆盖 N 类失效」的权威量化阈值，复杂度口径为本次复审的估算，不是标准。

## 一、复审对象与判定口径：这不是打分，而是判断补丁是否可泛化

本次复审的对象是一份已经完成的 48 项判据审核结果（85/100，条件式）及其修复清单。复审不重复逐条判据，只回答一个问题：**清单上的五项修复，是否为「症状层」处置；是否存在一个机制层处置，使同类问题在新增代码时不再复发。**

**判定「根因修复」与「症状修复」的可操作标准，是看修复动作的作用面能否覆盖尚未写出的代码。** 一个修复若只改变当前出问题的那个实例（改一个颜色值、给一个 div 补三个属性、给两处元素加 min-height），它的作用面等于「已知失效点数量」，新增同类实例时缺陷会复发；一个修复若改变的是「实例被创建的方式」（定义点、注册表、契约检查），它的作用面覆盖未写出的代码。ISO/IEC 25010 把可维护性拆为模块化、可重用性、可分析性、可修改性、测试性等子特性，其中「模块化」的定义是「系统由离散组件构成，使得对一个组件的修改对其他组件影响最小」，「可修改性」是「在不引入缺陷或降低既有质量的前提下被有效修改的程度」[8]。这条定义给出判据：若一次修复之后，同类新实例仍需再次手工修补，则该修复未提升模块化与可修改性，属于症状修复。

**「新增入口考验」是成本最低、最不易自欺的机制覆盖度检验。** 具体做法是在机制落地后，人为增加一个同类型入口（例如新增一个「重置裁剪框」图标按钮、新增一个「对比度模式」切换、新增一个「适应窗口」倍率档），只写业务语义、不写任何无障碍或尺寸代码，然后检查新增入口是否自动满足键盘可达、名称角色、对比度、尺寸稳定。若需要再补属性才算通过，说明机制未成立。这条做法的泛化价值在于：它把「机制是否生效」从主观判断变成一次可重复的操作。

**变异测试提供的是「测试套件对机制的盲区」，而非机制本身的度量。** Stryker 的官方定义是：向生产代码注入变更（mutant），若测试失败则 mutant 被 killed，若测试全部通过则 survived；存活突变体意味着「测试对这次改动是盲的」[9]。可用于复审的用法是：把契约实现（token 解析、控件注册、尺寸预留）中的关键不变量做成可变异点——例如把「语义 token 必须解析到已完成对比度校验的 primitive」这一判断条件变异为恒真，看是否有测试失败。若恒真变异存活，说明「契约存在但没有测试守着」，机制会在后续重构中静默退化。需要说明的是，Stryker 官方与相关文献均指出等价突变体不可判定、不应追求 100% 分数，因此本报告不引入任何「合格分数线」。

## 二、结论一：对比度不是五个控件的问题，是「值没有权威定义点」

**W3C 的判定单位是「组件 × 状态」，不是「控件实例」，这从规范层面决定了逐实例修补是错位的治理层级。** SC 1.4.11 的条文要求的是「用户界面组件用于指示状态与边界的视觉信息」以及「图形对象」与相邻颜色至少 3:1；理解文档进一步说明：凡是指示命中区的视觉边界，或指示选中、聚焦等状态的视觉效果，都必须与相邻背景达到 3:1，并逐图给出了 focus indicator 在内、在外、跨边界的判定示例[1][2]。同时，规范明确不比较「聚焦态与非聚焦态之间的差值」——若聚焦态只靠改变背景色，1.4.11 本身不对两态差异提出要求（那属于 Use of Color）[2]。这带来一个直接推论：**按实例逐个调色无法保证覆盖率，因为判定维度是「组件类型 × 状态集合」，而状态集合随交互增长；按定义层治理则一次覆盖全部实例与全部状态。**

**把约束放在 token 定义处，能覆盖「未来新增控件」这一族问题，依据是级联与继承的原生语义。** MDN 明确：在 `:root` 上声明自定义属性并在文档各处使用，可实现「对该值的一次权威性声明，便于日后统一变更」；自定义属性总是继承父元素的值，可在局部覆盖[3][4]。设计令牌社区组（DTCG）把 token 定义为「与人类可读名称关联的信息，至少是名/值对」，并已在 2025.10 发布 Format / Color / Resolver 模块，提供 `{group.token}` 引用与主题解析机制[5]。行业实践印证了这一治理方向：GOV.UK Design System 的 focus state 用黄底加粗黑边框，官方说明其意图是「在 GOV.UK 使用的任何背景色上」都满足 1.4.11，并要求扩展或改造组件时复用 `govuk-functional-colour(focus)`、`govuk-functional-colour(focus-text)`、`$govuk-focus-width` 等语义值而不是数字字面量[6]；Material 的颜色角色体系同样以「角色—令牌」映射组件，声明颜色对提供至少 3:1 对比度[7]。两者共同的做法是：组件只消费语义 token，不消费原始色值。

**因此，修 `--line` 的正确动作不是「换一个更深的灰」，而是把对比度约束前移到 token 定义点并建立校验。** 具体地：把原始色值降为 primitive 层（组件禁止直接引用），语义层只暴露 `--line`（边界）、`--line-strong`（状态/聚焦）、`--on-accent` 等少量角色；每个语义 token 在定义处附带其配对背景与期望用途，并在构建或自测时校验配对对比度 ≥3:1（文本配对 ≥4.5:1）。这样一来，「未来新增控件」只要消费语义 token，就自动继承已校验的对比度；新增状态只要复用状态 token，也不会出现第 N 个低对比边界。清单①改一个色值能消掉当前这条，但无法阻止下一个控件再写一个裸 hex——那才是复发路径。

**边界条件必须写明，否则会把 token 神化。** 第一，1.4.11 的 3:1 是「组件边界与相邻色」的比值，token 表必须知道组件被放在什么背景上；若同一组件出现在多种背景（例如裁剪遮罩上的半透明控件），单一 token 无法覆盖，需要按背景变体定义多个语义 token 或使用内外双色指示。第二，理解文档明确 hover 的额外视觉处理通常不属于「required to identify state」，不强制 3:1，但不得导致组件自身或其他状态的指示失去足够对比度[2]——这属于实现约束，不由 token 单独解决。第三，DTCG 的 Format 模块是社区组报告，其自身声明「不是 W3C Standard，不在 W3C 标准轨道上」，因此 token 格式本身没有规范强制力，强制力来自 WCAG 条文与项目自身的构建校验。

**不活跃控件与「用户代理决定外观」的控件是规范豁免项，不要为它们写补丁。** 1.4.11 明确豁免 inactive（不可用）组件，以及外观由用户代理决定且作者未修改的组件[1]。对应到本工具：原生 `input[type=range]` 若未改样式，其轨道不因 1.4.11 被要求；但一旦自定义了轨道外观，就进入要求范围。这条区分直接决定补丁数量——把「未改动原生控件」保留为原生外观，比给它补对比度更省，也更符合规范。

## 三、结论二：CLS、HUD 竖条、结果卡跳动、倍率抖动共享同一根因——尺寸在生命周期某一刻才确定

**「尺寸在生命周期某一刻才确定」是这一族问题的共同根因，单一「尺寸契约」机制可以覆盖。** web.dev 列出的 CLS 常见原因包括未设置尺寸的图片（应以 width/height 或 CSS `aspect-ratio` 预留空间）、未预留空间的动态注入内容（应以占位符或骨架预留）、以及在现有内容之上插入内容；注入位置越靠上，偏移影响越大[10][11]。本工具的四个现象可以逐一对上：`thirds` 元素从 0 尺寸出现属「0→N 尺寸插入」；结果卡出现属「未预留空间的动态内容」；切换倍率后 stage 尺寸变化属「依赖运行期才确定的几何」；HUD 竖条属「同族的第二实例」——它同样是内容在某一刻才获得尺寸。CLS 0.975 的量级表明这不是轻微抖动，而是多处几何在不同时机被确定的叠加结果。

**CLS 的评分机制给出了「哪些偏移必须消掉、哪些可以保留」的判据，避免把全部动态几何都当缺陷。** 布局偏移分数 = 影响分数 × 距离分数；新增到 DOM 的元素本身起始位置不算变化，但既有元素起始位置改变即属不稳定元素[11]。关键语义是 `hadRecentInput`：**用户输入后 500ms 内发生的布局偏移会设置该标志并从 CLS 计算中排除**[11]。因此「切换倍率后 stage 尺寸变化」要分两种情形：若偏移发生在用户点击倍率按钮后的 500ms 内，它不计入 CLS 指标；但这**不等于体验无损**——用户主动触发的变换虽被指标豁免，仍会造成可读性与误点击问题，且若实现为异步（例如等图片解码后再改 stage 尺寸）而越过 500ms 窗口，就会被完整计入。把「已知边界」误当「已修」是复审中要防的第二类错误。

**单一机制的形式是「尺寸契约 + 先量后写」，其核心是不变量：任何参与布局的盒子，在首帧前必须已有非零的、可推导的尺寸；运行期只允许通过受控通道改变尺寸。** 落地为三条可核查规则：

| 规则 | 内容 | 覆盖的同类型问题 |
|---|---|---|
| 声明期定尺寸 | 所有布局盒子在 CSS 中有明确尺寸或 `aspect-ratio`；`thirds`/结果卡/HUD 预留 `min-height` 而非 0 | 0→N 插入、动态注入无预留、HUD 竖条跳动 |
| 先量后写 | 依赖图片自然尺寸的 stage  geometry，先读 `naturalWidth/naturalHeight`（或先 `decode()`），**一次**写入尺寸，禁止「先渲染占位再实测再改」的两段式 | 倍率切换抖动、载入后 stage 二次跳变 |
| 变换不触发布局 | 拖拽/缩放的视觉反馈走 `transform`，几何提交在交互结束时一次性写入 | 拖动过程连续重排 |

**transform 不触发布局偏移的依据与注意点。** web.dev 将「动画与过渡若处理得当」列为不产生意外的更新方式，并指出未预期偏移才构成不良体验[11]。但需注意一个常见实现误区：`transform` 改变的是视觉位置，不改变布局盒子的起始位置，因此已在文档流中预留尺寸的容器用 transform 做视觉位移不会贡献 CLS；反过来，若容器尺寸本身在动画中被改写（例如高度从 0 过渡到 N），仍会产生偏移。所以「transform 化」必须与「预留尺寸」同时成立才构成机制。

**这份契约的适用边界：** 当尺寸在原理上不可预知（例如用户任意缩放窗口、图片源尺寸极端不一）时，契约不承诺「零偏移」，只承诺「偏移发生在受控通道且可预测」；此时应把窗口 resize 归入已知边界，并在实现上采用保持宽高比的一次性重算，而非逐帧跟随。

## 四、结论三：交互入口的唯一注册路径，比逐元素补 tabindex 更能泛化

**div+role=button 是一条「必须手工重建浏览器已免费提供的语义」的路径，逐元素补属性在结构上必然漏。** WAI-ARIA APG 的 Button Pattern 要求：按钮获得焦点时，Space 与 Enter 都要激活；按钮具有 button 角色与可访问名称，禁用态用 `aria-disabled`，切换态用 `aria-pressed`[15]。APG 同时给出明确的优先级判断：当元素外观像链接而功能是按钮时，给出 `role=button` 有助于辅助技术理解，但「更好的方案是调整视觉设计，使其与功能和 ARIA 角色匹配」；页面开头还写明「No ARIA is better than Bad ARIA」[15]。WCAG SC 4.1.2 的条文注释进一步指出：该条主要针对自行编写脚本组件的作者，「标准 HTML 控件在按规范使用时已满足本条」[16]。SC 2.1.1 要求内容的所有功能可通过键盘接口操作，不要求对单次按键有时序要求，例外仅限底层功能本身依赖运动路径的情形[17][18]。

**这意味着清单②的「加 tabindex/role 三行」在规范上是次优解，机制层处置是「统一注册交互入口 + 默认用原生元素」。** 具体机制为：所有可点击行为通过同一个工厂或注册函数创建，该函数只接受语义参数（标签、是否切换、是否禁用、回调），输出一律是原生 `<button>`（必要时 `<input>`）；当视觉确实无法用 button 实现时，注册函数是唯一允许注入 `role`/`tabindex`/键盘处理的地方，并在开发期对「非注册路径创建的交互元素」报警。这样，新增控件只要走注册入口，就自动获得可聚焦、Enter/Space 激活、名称派生、禁用与切换语义；不走入口的控件在开发期即被拦截。

**机械化守门是可行的，axe-core 的规则提供了现成判据。** axe-core 的 `button-name` 规则映射到 WCAG 4.1.2，检查每个 button 元素与 `role=button` 元素是否具备可感知名称（内含文本、非空 `aria-label`、`aria-labelledby` 指向有文本内容，或 `role=presentation/none` 且不在 tab 序内）[19]；另有 `tabindex` 规则禁止大于 0 的 tabindex，其说明强调默认 Tab 顺序等于源码顺序，CSS 视觉重排会导致 Tab 顺序混乱[20]。把这两条规则接入自测（在本工具场景下以轻量断言或构建期静态检查实现，不引入联网依赖），即可把「新增入口自动满足键盘可达」从口号变成可失败的条件。

**需要写明的代价与边界。** 第一，原生 `<button>` 的默认样式在跨内核下不完全一致，若设计要求像素级一致，重置样式的成本会转移到 CSS；但对比度与焦点环仍应由语义 token 提供，而非逐控件写。第二，APG 的 button pattern 只覆盖按钮；裁剪工具中的滑块、可拖拽裁剪框属于「路径依赖输入」，2.1.1 对滑块本身有例外空间，但必须提供等价的键盘可达替代（数值输入或方向键步进），这属于「控件类型选择」问题，不是补属性可解。第三，`aria-disabled` 与原生 `disabled` 语义不同（前者仍可聚焦），在注册入口中需统一约定，否则会出现「禁用但可聚焦」与「禁用且不可聚焦」混用。

## 五、结论四：>50ms 编码是已知边界，不是待硬修的缺陷

**把 `canvas.toBlob` 的 155/105/67ms 判为已知边界，有规范与平台双重依据；把它当硬修目标则会破坏「零依赖、零联网、file:// 双击即用」这一根本约束。** MDN 对 `toBlob` 的描述是：创建代表 canvas 图像的 Blob，文件可缓存于磁盘或存于内存由用户代理决定，格式与质量由调用方建议，默认 PNG、分辨率 96dpi，回调可能收到 `null`，canvas 非 origin-clean 时抛 `SecurityError`[12][13]。要点在于：编码行为的实现细节（是否分块、是否异步、耗时）由用户代理决定，规范不承诺耗时上限。因此「155ms」不是违反规范，而是实现特性与输入规模的函数。

**主线程拆分在理论上可用，但在 file:// 单文件场景下 Worker 路径不可靠，这是边界判定的关键支撑。** MDN 明确 `Worker()` 的脚本 URL 必须遵守同源策略，违反则抛 `SecurityError`；浏览器厂商对 `data:` URI 是否同源存在分歧[21]。同时，MDN 的同源策略文档指出，现代浏览器通常把 `file://` 加载的文件源视为 **opaque origin**，同一目录的文件也不假定同源，可能触发 CORS 错误；URL 规范把文件源行为留给实现，并建议拿不准时按 opaque 处理[22][23]。结论是：外部脚本 Worker 在 file:// 下按同源策略即不可行；`blob:` URL Worker 在 file:// 下的具体行为存在跨内核差异的实证报告（有来源称在 file:// 下静默失效、不抛错），该报告并非一手规范来源，因此本报告把「blob: Worker 在 file:// 下的可用性」标为 **L4 未验证**，而不是断言可行或不可行[24]。`OffscreenCanvas.convertToBlob()` 本身在 Worker 中可用且返回 Promise，这一点有一手定义，但它的可用性受制于能否成功创建 Worker[25]。

**因此机制层处置不是「消灭长任务」，而是「把编码放进受控通道并对耗时设契约」。** 具体为：其一，编码前用 `scheduler.yield()` 或等价的 `setTimeout(0)` / `MessageChannel` 让出主线程，把「用户交互 → 可响应」的链路与「编码」解耦；Chrome 文档明确 50ms 是任务成为长任务的边界，并给出以 50ms 为 deadline 分批让出的写法，同时指出 `scheduler.yield()` 不被支持时需用 `setTimeout` 兜底[26][27]。其二，把「导出」设计为可取消、可重试、带进度反馈的显式操作，而不是在拖拽结束的同步路径上直接编码。其三，把「单次编码 >50ms」登记为已知边界并在文档中说明适用条件（输出格式、质量、像素尺寸），而不是用压缩质量、降分辨率等方式偷换指标。

**这条机制的适用边界要说清：** 若目标环境是 HTTP(S) 部署而非 file://，Worker + `OffscreenCanvas` 是更彻底的方案，此时清单④从「已知边界」升级为「可优化项」；在零依赖单文件的约束下，主线程让出 + 显式导出流程是代价最低且不破坏约束的选择。此外，`createImageBitmap` 可用于把解码从主线程绘图中分离，但其可用性同样需要在目标矩阵上实测，本报告未取得解码耗时的一手实测数据。

## 六、结论五：跨内核矩阵是证据完备性动作，不是补丁

**清单⑤「补跨内核真机矩阵」与前四项不同质：它不是修复，而是把 L4 转成 L2 的验证动作，应当被重新表述为「契约在目标矩阵上的验证」。** 前四项改变代码，第五项改变结论的可信度。若把它与补丁并列，会掩盖一个事实：在未完成矩阵验证前，关于 Worker、OffscreenCanvas、自定义属性继承细节、表单控件默认渲染的结论都停留在推断层。

**矩阵的最小内容应由「契约的假设」推导，而不是由「浏览器名单」罗列。** 建议的验证面：token 层验证自定义属性继承与层叠在目标内核的一致性；注册入口层验证 Enter/Space、Tab 顺序、焦点环可见性与屏幕阅读器名称；尺寸契约层验证 0→N 插入在目标内核下的实际偏移与 `aspect-ratio` 支持；编码层验证 `toBlob` 耗时分布、`convertToBlob` 可用性与 blob: Worker 行为。每项输出「通过/失败/不适用」，而不是给出一个总分。

**机制化的价值在复杂度收敛，但本报告未找到权威量化阈值。** 可核查的口径只有三项：独立规则数（需要记住并重复执行的约束条数）、写入点数量（同一约束在代码中的落地处数）、新增实例的边际成本（多一个同类控件需要多少额外工作）。![机制化与逐条补丁的写入点对比](/data/workspace/dr:dr-review/fig1_mechanism_vs_patch.png)

*图 1：按复审清单①—⑤估算的写入点/独立规则数对比。机制化把散落的写入点收敛为每个关注点一个定义点；图中数值为本次复审的估算口径，不是权威阈值，也不构成对项目代码的量化评分。数据来源：本报告对修复清单①—⑤的口径化统计。*

从图中读出的结论不是「机制化代码更少」，而是「机制化的维护面不随同类实例增长」。逐条补丁的写入点随控件数线性增长，机制化的定义点数量由关注点数量决定（对比度、交互入口、尺寸各一个）。ISO/IEC 25010 的模块化与可修改性定义支持这一方向，但不提供可引用的数值门槛；同理，未找到「一族失效」的权威计数标准。

## 七、证据等级与措辞限制：条件式分数的上限由 L4 决定

**复审结论必须分级呈现，否则「建议」会被误读为「事实」。** 本报告采用四级：L1 规范强制（W3C/WCAG/HTML/ARIA 条文与官方理解文档，可直接引用条目号）；L2 实测（在目标环境实际观测到的数值或行为，需注明环境与日期）；L3 静态推断（由 L1 与代码结构推导，未在运行期验证）；L4 未验证（缺乏一手证据或存在跨实现差异，只能标注为待验证）。

![证据等级分布](/data/workspace/dr:dr-review/fig2_evidence_levels.png)

*图 2：本报告承重结论的证据等级分布（条目数为本报告归纳口径，非项目评分）。L4 项集中在 file:// 下 Worker/OffscreenCanvas 行为、跨内核实测与解码耗时，恰好对应清单⑤。数据来源：本报告证据分级统计。*

各条结论的等级如下：

| 结论 | 等级 | 依据与限制 |
|---|---|---|
| 1.4.11 按组件×状态判定，3:1 对相邻色 | L1 | WCAG 理解文档逐状态举例[1][2] |
| 4.1.2 原生控件按规范使用即满足；自定义控件需自行暴露名称角色值 | L1 | WCAG 条文 Note 与 Understanding[16] |
| 2.1.1 全功能键盘可达，例外限路径依赖输入 | L1 | WCAG 条文与理解文档[17][18] |
| 2.5.8 目标尺寸 24×24 CSS px 及五类例外 | L1 | WCAG 2.2 Understanding[28] |
| 自定义属性「一次权威声明」+ 继承/层叠 | L1（机制）/L3（对本工具有效） | MDN 机制说明为事实；对本工具的覆盖效果为推断[3][4] |
| CLS 常见原因与修复（预留尺寸、aspect-ratio、不插入无预留内容） | L1（指标定义）/L2（触发条件） | web.dev/Chrome 文档[10][11] |
| hadRecentInput 豁免输入后 500ms 内偏移 | L1 | 指标语义[11] |
| toBlob 编码实现相关、默认 PNG、可能返回 null、非 origin-clean 抛错 | L1 | MDN/HTML 语义[12][13] |
| file:// 源为 opaque origin；Worker 脚本须同源 | L1 | MDN 同源策略与 Worker 文档[21][22] |
| blob: URL Worker 在 file:// 下可用性 | **L4** | 仅有非一手实证报告，存在跨内核差异，不得作为结论[24] |
| OffscreenCanvas.convertToBlob 在 Worker 可用 | L1（API）/L4（本场景可达性） | API 定义一手；本场景能否创建 Worker 未验证[25] |
| 50ms 为长任务边界、scheduler.yield 分批让出 | L2（Chrome 建议） | Chrome 文档与 web.dev[26][27] |
| 本工具 CLS 0.975、长任务 155/105/67ms 的数值 | L2（条件式） | 来自前序审核，本次复审未复现实测 |
| token/注册表/尺寸契约三机制对「未来新增实例」的覆盖效果 | L3 | 由 L1 与结构推断，未经长期回归数据 |
| 复杂度收敛的量化收益 | **L4（未找到权威量化阈值）** | ISO/IEC 25010 只给定义不给门槛；本报告不设自造分数线 |

**措辞限制（必须遵守）：**

1. 不得把 85/100 或任何「条件式满分」表述为质量结论。条件式分数的含义是「在若干未验证前提成立时可得此分」，其措辞上限由 L4 项决定：只要 blob: Worker 可用性、跨内核行为、解码耗时等仍为 L4，任何「已达标」「已修复完成」的表述都必须限定为「在声明的验证范围内达标」。
2. 不得把「已知边界」写成「已解决」。>50ms 编码、窗口 resize 引起的几何重算属于「在约束下不可消除，只能受控」，与「缺陷已修复」是两种状态。
3. 不得引用本报告的图 1 数值作为项目指标或对外评分依据；该图是复杂度口径的示意，非标准阈值。
4. 不得把 L3 推断写成规范强制。例如「token 化必然覆盖未来控件」是推断，其成立条件是「新增代码确实只消费语义 token」，一旦出现裸色值即失效。
5. 未找到权威量化阈值的地方（复杂度收敛幅度、一族失效的计数标准、CLS 的「可接受」数值除官方分档外）一律如实标注，不以经验数字替代。

## 八、推荐机制与证据链

**推荐采纳一个主机制加两个支撑机制：主机制是「先声明后使用契约」，两个支撑机制是「语义 token 单点治理」与「尺寸契约」。** 三者不是三个补丁，而是同一不变量在三个关注点上的投影；它们共享同一条检查方式——新增实例是否能在不写新规则的前提下自动合规。

| 候选机制 | 覆盖的同类型问题（含未写出的新增实例） | 支撑证据 | 代价与适用边界 |
|---|---|---|---|
| **M1 先声明后使用契约**（任何参与渲染/交互的值在使用前须在唯一定义点声明，生命周期内只经受控通道变更） | ①低对比边界与聚焦态；②div 按钮缺 role/tabindex/键盘；③CLS 与 HUD/结果卡/倍率抖动；④编码阻塞主线程；以及未来新增控件、新增状态、新增倍率档、新增面板 | WCAG 4.1.2「标准控件按规范使用即满足」；APG「No ARIA is better than Bad ARIA」；1.4.11 按组件×状态判定；MDN 自定义属性一次权威声明；web.dev 预留尺寸与受控变换；ISO/IEC 25010 模块化/可修改性定义[1][2][3][4][8][15][16] | 需要一次性建立定义点与开发期断言；不承诺消除原理上不可预知的几何变化；对路径依赖输入（自由拖拽裁剪框）仍需提供等价键盘替代 |
| **M1.1 语义 token 单点治理**（primitive 层禁用于组件，语义层携带配对背景与用途，构建期校验 ≥3:1） | 对比度族：当前 `--line`、未来新增控件的边界与聚焦态、主题切换、深色模式 | MDN 继承与层叠；DTCG token 定义与引用语法；GOV.UK 要求扩展组件复用 functional colour 而非数字；Material 颜色角色声明 ≥3:1[3][4][5][6][7] | DTCG 格式非 W3C 标准（无规范强制力）；多背景场景需多个语义 token；hover 额外视觉效果不在 1.4.11 强制范围 |
| **M1.2 交互入口唯一注册**（所有可点击行为经同一工厂创建，默认输出原生 button；非注册路径开发期报警） | 键盘可达族：div 按钮、未来图标按钮、切换按钮、禁用态、焦点顺序 | APG Button Pattern（Enter/Space、角色、名称、aria-pressed/aria-disabled）；WCAG 2.1.1/4.1.2；axe-core `button-name`、`tabindex` 规则[15][16][17][19][20] | 原生样式跨内核不一致，需 CSS 重置成本；滑块与自由裁剪框不在 button pattern 覆盖内 |
| **M1.3 尺寸契约 + 先量后写**（首帧前非零尺寸或 aspect-ratio；依赖自然尺寸时先量再一次写入；视觉反馈走 transform） | 布局稳定性族：thirds 0→N、结果卡跳动、HUD 竖条、倍率抖动、未来新增面板 | web.dev CLS 常见原因与修复；影响分数×距离分数；hadRecentInput 500ms 语义；transform 不触发布局[10][11] | 尺寸原理上不可预知时只承诺「偏移可预测」不承诺「零偏移」；需区分指标豁免（500ms 内）与体验无损 |
| **M2 编码受控通道**（导出走显式可取消流程，编码前让出主线程，>50ms 登记为已知边界） | 长任务族：155/105/67ms 卡顿、导出期间输入无响应、未来更大尺寸导出 | toBlob 实现相关语义与异常；Worker 须同源、file:// 为 opaque origin；50ms 长任务边界与 scheduler.yield 分批[12][13][21][22][26][27] | 在 file:// 单文件约束下 Worker 路径不可靠；blob: Worker 可用性为 L4；HTTP(S) 部署时可升级为 Worker+OffscreenCanvas |
| **M3 契约验证矩阵**（按契约假设而非浏览器名单设计验证项，每项输出通过/失败/不适用） | 把 L4 转 L2：跨内核差异、file:// 下 Worker/OffscreenCanvas、解码耗时、焦点与读屏行为 | ISO/IEC 25010 可分析性与可测试性；Stryker 变异测试 killed/survived 语义[8][9] | 只是证据动作，不改变代码行为；等价突变体不可判定，不追求满分 |
| 反例：**逐条补丁**（改色值、补属性、加 min-height、调质量参数） | 仅覆盖当前已知实例 | 在规范要求「按组件×状态」判定的前提下，实例级修补无法覆盖未写出代码[1][2][16] | 边际成本随同类实例线性增长；新增入口必然复发 |

**落地顺序建议。** 先做 M1.3 与 M1.2：这两项有最硬的规范支撑（L1）且改动面可控，同时消掉③④两族。再做 M1.1：把现有色值分层为 primitive 与语义 token，并加构建期对比度校验，消掉①及其复发路径。M2 以「登记 + 让出」形式落地，不追求消灭耗时。M3 贯穿全程，把 L4 项逐步转为 L2，并据此收紧措辞。每一步完成后用「新增入口考验」验证机制是否真的成立——这是成本最低、最不容易自欺的验收方式。

## 引用来源

[1] https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast
> "The visual presentation of the following have a contrast ratio of at least 3:1 against adjacent color(s): User Interface Components … Graphical Objects"

[2] https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast
> "this success criterion does not directly compare the focused and unfocused states of a control"

[3] https://mdn.org.cn/en-US/docs/Web/CSS/CSS_cascading_variables/Using_CSS_custom_properties
> "允许对所需属性值进行一次权威性声明(--main-bg-color: teal;)"

[4] https://mdn.org.cn/en-US/docs/Web/CSS/CSS_cascading_variables/Using_CSS_custom_properties
> "使用两个破折号 -- 而非 @property 定义的自定义属性总是继承其父元素的值"

[5] http://designtokens.org/
> "The Design Tokens W3C Community Group (DTCG) … standardizing how design tokens are defined and exchanged."

[6] https://design-system.service.gov.uk/get-started/focus-states
> "to make sure they meet Web Content Accessibility Guidelines (WCAG) 2.2 success criterion 1.4.11 Non-text contrast, level AA on any background colour used on GOV.UK"

[7] https://developer.android.google.cn/design/ui/wear/guides/styles/color/roles-tokens
> "这些颜色对可提供至少 3:1 的色彩对比度"

[8] https://iso25000.com/index.php/en/iso-25000-standards/iso-25010?start=7
> "Modularity - Degree to which a system or computer program is composed of discrete components such that a change to one component has minimal impact on other components."

[9] https://stryker-mutator.io/docs/
> "If your tests fail then the mutant is killed. If your tests passed, the mutant survived."

[10] https://web.dev/articles/optimize-cls
> "请务必为图片和视频元素添加 width 和 height 大小属性。或者，使用 CSS aspect-ratio 或类似方法预留所需空间。"

[11] https://web.dev/articles/cls
> "在用户输入后 500 毫秒内发生的布局偏移将设置 hadRecentInput 标志，以便从计算中排除。"

[12] http://pr18948.content.dev.mdn.mozit.cloud/zh-CN/docs/Web/API/HTMLCanvasElement/toBlob
> "创造 Blob 对象,用以展示 canvas 上的图片;这个图片文件可以被缓存或保存到本地(由用户代理自行决定)"

[13] http://pr18948.content.dev.mdn.mozit.cloud/zh-CN/docs/Web/API/HTMLCanvasElement/toBlob
> "SecurityError canvas“被污染”的情况下不能使用此方法。"

[14] https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy
> "Modern browsers usually treat the origin of files loaded using the file:/// scheme as opaque origins."

[15] https://www.w3.org/WAI/ARIA/apg/patterns/button
> "Space: Activates the button. Enter: Activates the button."

[16] https://www.w3.org/TR/2014/NOTE-UNDERSTANDING-WCAG20-20140311/ensure-compat-rsv.html
> "standard HTML controls already meet this success criterion when used according to specification."

[17] https://www.w3.org/WAI/GL/WCAG20/WD-UNDERSTANDING-WCAG20-20070730/keyboard-operation-keyboard-operable.html
> "All functionality of the content is operable through a keyboard interface without requiring specific timings for individual keystrokes"

[18] https://w3org.cn/TR/UNDERSTANDING-WCAG20/keyboard-operation-keyboard-operable.html
> "内容的所有 功能 必须能够通过 键盘界面 操作,无需对各个按键的时序作出特殊要求"

[19] https://dequeuniversity.com/rules/axe/4.4/button-name
> "Ensure that each button element and elements with role="button" have … Inner text … Non-empty aria-label attribute … aria-labelledby"

[20] https://dequeuniversity.com/rules/axe/4.4/tabindex
> "Elements should not have tabindex greater than zero"

[21] https://anonymous:flabada@developer.mozilla.org/zh-CN/docs/Web/API/Worker/Worker
> "这个脚本必须遵守 同源策略 。如果 此 URL 有一个无效的语句,或者违反同源策略,一个 SECURITY_ERR 类型的DOMException被抛出"

[22] https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy
> "Modern browsers usually treat the origin of files loaded using the file:/// scheme as opaque origins."

[23] http://pr18555.content.dev.mdn.mozit.cloud/en-US/docs/Web/HTTP/Guides/CORS/Errors/CORSRequestNotHttp
> "Many browsers, including Firefox and Chrome, now treat all local files as having opaque origins (by default)."

[24] https://www.volcengine.com/article/4035801
> "采用Blob对象创建Web Worker的实现,仅能在HTTP/HTTPS协议下正常运行,本地file协议打开单HTML时静默失效无报错"

[25] http://mdn.org.cn/en-US/docs/Web/API/OffscreenCanvas/convertToBlob
> "此功能在 Web Workers 中可用。"

[26] https://developer.chrome.com/docs/web-performance/optimize-long-tasks
> "50 milliseconds is the boundary for when a task becomes a long task."

[27] https://web.dev/articles/optimize-long-tasks
> "常见的截止时间是 50 毫秒,目的是防止任务变成长任务"

[28] https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
> "The size of the target for pointer inputs is at least 24 by 24 CSS pixels, except when: Spacing … Equivalent … Inline … User Agent Control … Essential"
