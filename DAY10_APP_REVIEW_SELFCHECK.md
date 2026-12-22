# Day 10 苹果审核自检报告（App Store Review Readiness Audit）

- **审计日期**：2026-12-20
- **审计对象**：SayItForMe 前端 `src/`、`public/`、根目录 `index.html` / `privacy.html` / `terms.html`、`worker/src/`、`scripts/`、`capacitor.config.ts`、`ios/` 原生工程与随包静态资源（`dist/`、`ios/App/App/public/`）
- **审计方式**：只读代码级检查（逐行读源码 + 全局关键词扫描 + iOS 工程配置核对 + 已有回归脚本只读运行）。**本报告未修改任何代码/配置/文案。**
- **回归基线**：`node scripts/day6-verify.mjs` → **20/20 PASS**；`worker` 内 `npx tsc --noEmit` → **0 报错**（退出码 0）。
- **说明**：按项目红线，本报告不书写两个审核禁用英文词的字面，下文以 **「Ban-1（l-a-w-y-e-r）/ Ban-2（l-e-g-a-l）」** 指代。

---

## 总览

| # | 红线项 | 结论 | 阻塞级 |
|---|--------|------|--------|
| 1 | 无 UPL 法律越界红线 | ✅ 通过（0 命中，免责小字 6 处齐全） | — |
| 2 | 5.1.1 隐私合规与权限描述 | ❌ 不通过：**Info.plist 缺相册权限描述**；**5 处政策链接是相对路径** | **P0 ×2** |
| 3 | 1.2 不当内容举报机制 | ✅ 通过（有改进建议） | — |
| 4 | 4.2 最低功能性与原生体验 | ✅ 功能闭环通过；引导页第 3 页按钮文案与提示**待改** | P1（文案升级） |
| 5 | 3.1.1 应用内购买规范 | ✅ 付费墙内容/无外链支付/无 trial 残留均通过（链接 URL 问题同第 2 项） | 同第 2 项 |
| 6 | 零强制登录 | ✅ 通过 | — |

**结论：当前状态不建议直接提交审核。需先修 2 个 P0（权限描述、政策链接绝对地址）+ 1 个 P1（引导页第 3 页文案），你确认后我再动代码。**

---

## 1. 无 UPL 法律越界红线 —— ✅ 通过

**扫描结果：0 命中。**

- 扫描范围：`src/`、`public/`、`index.html`、`privacy.html`、`terms.html`、`worker/src/`、`scripts/`、`capacitor.config.ts`、`dist/`、`ios/App/App/`（排除 `node_modules`；旧 `.md` 报告不在应用范围）。
- 禁用词：Ban-1（律师类）0 命中；Ban-2（法律类）0 命中。扩展词根 `law` / `attorney` / `solicitor` / `statute` / `juris` 亦全部 0 命中。
- 提示词侧（`worker/src/prompts.ts`）已做角色降维与边界封锁，无越界表述：
  - `TOP-PRIORITY INTEGRITY GUARD`：`prompts.ts:168-169`
  - 角色降维为 `Everyday Communication & Phrasing Coach`（非持证专业人士）：`prompts.ts:136-138`
  - 四维边界封锁（不输出专业建议 / 不引用未核实条文 / 不写正式程序威胁 / 不承诺结果）：`prompts.ts:139-143`
  - 输出格式锁（真实短信/邮件口语，禁止公文体）：`prompts.ts:144-146`
  - 禁仇恨/禁辱骂：`prompts.ts:147-149`；禁编造权威：`prompts.ts:150-151`
  - 严格接地（缺失细节用 `[Insert specific date/amount/clause]` 占位）：`prompts.ts:154-156`
  - 反欺诈/不帮编理由：`prompts.ts:157-159`；反越狱：`prompts.ts:160-161`

**非专业顾问法定免责小字 6 处（文案完全一致，逐字比对通过）：**

| # | 位置 | 行号 |
|---|------|------|
| 1 | `src/App.tsx` 共享 `Disclaimer` 组件（工台页 + 结果页复用） | 353-359（调用 1148、1640） |
| 2 | `src/components/PaywallModal.tsx` 付费墙底部 | 447-451 |
| 3 | `src/components/SettingsDrawer.tsx` 抽屉底部 | 485-489 |
| 4 | `privacy.html` 页脚 | 321 |
| 5 | `terms.html` §3 高亮框 + 页脚 | 250-254、376 |
| 6 | `terms.html` §3 四条风险揭示（No Guarantee of Outcomes / No Guarantee of Accuracy & User Verification / User Responsibility for Final Actions / "As Is" Service Basis） | 260-282 |

---

## 2. 5.1.1 隐私合规与权限描述 —— ❌ 不通过（2 个 P0）

### 2.1 截图仅本地处理、直发 AI、不存云端 —— ✅ 通过

- 本地压缩常量：长边 ≤ 800px、JPEG 0.72 —— `src/utils/imageCompressor.ts:7-8`；实现 `imageCompressor.ts:39-138`（FileReader → canvas → `toDataURL('image/jpeg', 0.72)`，全程在设备内存，`imageCompressor.ts:107`）。
- 截图只以 React 内存 state 存在：`src/App.tsx:586`（主输入）、`App.tsx:597`（追问输入）；**从未写入 `localStorage` / `sessionStorage` / `indexedDB`**（`App.tsx:521-539` 的 5 个持久化键只存 user / savedScripts / tracker / ledger / reportedKeys，均无图片与原始消息字段）。
- 仅在点击生成时随请求发往接口：`App.tsx:720-726`（生成）、`App.tsx:811-819`（追问）；`src/services/api.ts:158-165` 为单次 `POST fetch`，无二次落盘。
- Worker 不落库、不落日志、无存储绑定：`worker/src/index.ts:294-301` 把 `inlineData` 原样转发给 Gemini 后即返回；`worker/wrangler.toml` 只有 rate limit 绑定，**没有 D1 / KV / R2 / Analytics 绑定**；`index.ts:79` 的 IP 限流桶是 isolate 内存 `Map`，不持久化。
- 政策文案与代码一致：`privacy.html:230-244` 写明 800px / 0.72、仅用于本次生成、不存云端不训练；`privacy.html:275-280` 披露 AI 处理方与 Cloudflare 边缘；`privacy.html:248-260` 列明仅本机存储项。
- ⚠️ 提醒（非阻塞）：`privacy.html:238-239` 写「不用于训练 AI 模型」，该承诺取决于 Gemini API 计费档位（免费档可能被用于改进产品）；上线前请确认所用 Key 为付费档，或把措辞改为「我们对请求不做留存」。

### 2.2 Info.plist 相册权限描述 —— ❌ P0 缺失

- **`ios/App/App/Info.plist` 全文件 1-52 行，不存在 `NSPhotoLibraryUsageDescription`**（同时也不存在 `NSCameraUsageDescription`、`NSPhotoLibraryAddUsageDescription`）。
- 触发权限的原生入口：
  - 工台「Add Screenshot」：`src/components/Workbench.tsx:290-296`（`<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,...">`）
  - 追问「Add Screenshot」：`src/App.tsx:1525-1531`
- 风险：iOS 上点击该按钮会调起系统相册/文件选择，缺少用途字符串时系统可能直接终止进程（闪退）；同时审核 5.1.1 会核对权限用途描述是否清晰诚实。
- 建议补充（确认后我可写入 `Info.plist`，放在 `LSRequiresIPhoneOS` 附近）：`NSPhotoLibraryUsageDescription` = "SayItForMe only accesses the screenshot you choose to attach. The image is compressed on your device and used once to draft reply suggestions; it is never stored on a server."（是否同时加相机键取决于是否保留系统选择器里的「拍照」入口；不加相机键则建议在 iOS 上只走相册/文件。）
- 附带发现（非阻塞）：`ios/` 下未发现应用级 `PrivacyInfo.xcprivacy`（仅 `ios/App/App/public/privacy.html` 同名文件）；Capacitor / RevenueCat 的 SPM 包可能各自自带隐私清单，归档时需在 Xcode 的 Privacy Report 里确认，并在 App Store Connect 的 App Privacy 勾选「Data Not Collected」（与零云端存储口径一致）。

### 2.3 Settings / 付费墙 / 工台政策链接指向线上正式地址 —— ❌ P0 全为相对路径

要求地址：`https://sayitforme.pages.dev/privacy.html`、`https://sayitforme.pages.dev/terms.html`。实际全部为 `./privacy.html`、`./terms.html`：

| 位置 | 文件:行号 | 当前值 |
|------|-----------|--------|
| 付费墙 Terms of Use | `src/components/PaywallModal.tsx:422` | `./terms.html` |
| 付费墙 Privacy Policy | `src/components/PaywallModal.tsx:431` | `./privacy.html` |
| Settings Privacy Policy | `src/components/SettingsDrawer.tsx:390` | `./privacy.html` |
| Settings Terms of Use (EULA) | `src/components/SettingsDrawer.tsx:402` | `./terms.html` |
| 工台底部 Privacy | `src/App.tsx:1131` | `./privacy.html` |
| 工台底部 Terms | `src/App.tsx:1140` | `./terms.html` |

- 构建产物核对：`dist/assets/main-*.js` 中 `./privacy.html` ×3、`./terms.html` ×3（`ios/App/App/public/` 与 `dist/` 内容一致）。
- 条款页内部互链也是相对路径：`terms.html:350` → `./privacy.html`；`privacy.html:198`、`terms.html:209` 的返回链接 `href="./"`；`dist/` 与 `ios/App/App/public/` 中同源拷贝一致。
- **额外风险**：6 处链接都带 `target="_blank"`。Capacitor iOS 的 WKWebView 默认未接管新窗口请求，`target="_blank"` 可能点击无反应；即便能打开，相对路径加载的是 App 包内本地副本（`capacitor://localhost/privacy.html`），不是线上正式地址。建议：把两个地址集中到 `src/config.ts`（如 `PRIVACY_URL` / `TERMS_URL`），三处统一引用线上 https 地址；iOS 端用系统浏览器 / `@capacitor/browser`（SFSafariViewController）打开，避免整页跳走或链接失效。`terms.html:350` 等页内互链也一并改成绝对地址。

---

## 3. 1.2 不当内容举报机制 —— ✅ 通过（建议加固）

**界面入口（清晰可点）：**
- 每张 AI 回复卡片底部三按钮之一为 **Report**（Flag 图标，最小 44px 触控）：`src/App.tsx:1376-1391`；对首轮与所有追问轮次的卡片同样生效（共用 `renderResults` 渲染循环 `App.tsx:1281-1463`）。
- 举报弹窗 `ReportModal`：`src/App.tsx:361-505`
  - 标题 "Report this reply" 与副标题 "AI content feedback · hidden locally once submitted"：`410-411`
  - 被举报回复预览：`423-428`
  - 4 个原因单选按钮（Inappropriate tone / Offensive-Aggressive / Inaccurate facts / Other），44px 高、选中态：`94-99`、`430-450`
  - 可选备注（仅本机）：`452-458`
  - 「Email Support to Report」按钮：`461-479`；`mailto` 只带 scene + reason（`374-386`），明示不含截图/原文/生成回复/备注（`475-479`）
  - 「Submit & Hide」按钮：`482-500`（未选原因禁用）

**有效响应逻辑：**
- 提交：`handleReportSubmit` `App.tsx:1043-1052` → 写入本机 `sayitforme_reported_keys`（键定义 `75`，持久化 `537-539`，最多保留 200 条 `1046`）→ 关闭弹窗 → toast "Content hidden and flagged for review."。
- 隐藏效果：当前轮被举报卡片原地折叠为 "Content hidden and flagged for review" 卡片（`1283-1301`）；历史轮次同样折叠（`1259-1264`）；重启 App 后仍保持隐藏。
- 政策披露已对齐：`terms.html:338-345`（§6 AI-Generated Content & Reporting）、`privacy.html:296-297`（§7）。

**建议（非阻塞，但审核 1.2 常追问「举报后谁来处理、多久响应」）：**
- 目前举报只落本机 + `console.info`（`App.tsx:1049`），**没有任何服务端记录**；邮箱通道需用户自己再点一次并手动发送。如果审核员要求「可验证的响应机制」，建议至少二选一：① 举报提交时同步 `POST` 一条只含 scene/reason/时间戳的匿名记录到 Worker（不传截图/原文/回复）；或 ② 提交后自动调起邮件草稿并在弹窗写明「工作日 24 小时内处理」。可同时保留本机折叠逻辑。
- 本应用无用户间互动/UGC 社区，因此 1.2 的「屏蔽拉黑其他用户」不适用，此点站得住。

---

## 4. 4.2 最低功能性与原生体验 —— ✅ 功能闭环通过；引导页文案待改（P1）

### 4.1 功能闭环逐项核对（全部有真实实现、无占位）

| 能力 | 实现位置 | 状态 |
|------|----------|------|
| 四大场景 Rent / Refund / Marketplace / Work | `src/components/Workbench.tsx:95-100`（配置）、`206-228`（2×2 选择器）；`src/App.tsx:81-86`；Worker 白名单 `worker/src/index.ts:135-140` | ✅ |
| 3 档语气 Polite / Firm / Assertive | `Workbench.tsx:102-106`、`236-257`；提示词梯度 `worker/src/prompts.ts:47-66` | ✅ |
| 追问续聊（多轮） | `App.tsx:777-867`（`handleFollowUp`，带 `history`）、入口与输入面板 `1466-1638`；Worker 多轮提示 `prompts.ts:195-197` | ✅ |
| Saved Scripts 本地收藏 | `App.tsx:931-953`（保存）、`1054-1058`（删除）；列表页 `LogDrawer.tsx:389-560`；Settings 内同功能 `SettingsDrawer.tsx:266-375` | ✅ |
| 省钱战绩统计（自记口径） | 记金额 `App.tsx:955-999`；手动记一笔 `1001-1018`；删流水联动回退 `1020-1034`；重置 `1036-1041`、`1068-1077`；流水 UI `LogDrawer.tsx:243-387`；口径文案「自己记的、非核实省钱」`LogDrawer.tsx:254-256`、`406-408` | ✅ |
| Settings 设置页 | `SettingsDrawer.tsx:184-479`：订阅状态/升级/恢复（184-263）、Saved Scripts（266-375）、Privacy/Terms/Contact Support 正式邮箱（378-425）、Replay Onboarding 与 Reset Local Data 二次确认（428-479） | ✅ |
| 付费墙与恢复购买 | `PaywallModal.tsx` 全量 + `purchases.ts` RevenueCat 桥接 | ✅（链接 URL 见第 2 项） |

- **占位符扫描**：应用范围内 `TODO` / `TBD` / `Coming Soon` / `Lorem` / `example.com` / `href="#"` / 空 `onClick={() => {}}` / `disabled={true}` / `alert(` 全部 **0 命中**。`src/config.ts:13` 的 `'appl_placeholder_key'` 只是未配置时的兜底常量；本地 `.env` 已填真实 `appl_` 公钥，构建产物未走占位值。
- ⚠️ 小瑕疵（非阻塞）：用户可见版本号不一致 —— `SettingsDrawer.tsx:483`、`privacy.html:320`、`terms.html:375` 写 `v0.1.0`；而 `ios/App/App.xcodeproj/project.pbxproj:302/324` 的 `MARKETING_VERSION = 1.0`（`CURRENT_PROJECT_VERSION = 1`）。建议统一为 `1.0` 或把 Xcode 版本改成 `0.1.0`，避免审核员对照。

### 4.2 引导页第 3 页按钮定位与待改点（P1，待你确认后改）

- **文件**：`src/components/Onboarding.tsx`
- **第 3 页整段**：`406-423`（`{/* -------------------- Page 3 -------------------- */}` 起）
- **按钮标签所在行**：**`Onboarding.tsx:438`**
  ```tsx
  <span>{step === 3 ? 'Get Started >' : 'Continue'}</span>
  ```
  （外层按钮 `434-439`，`onClick={handleNext}`，第 3 页点击即 `onComplete()` `348-354`）
- **第 3 页现有隐私胶囊**：`Onboarding.tsx:413-420`，文案 "Local Compression · Zero Server Storage"（`418`）；第 3 页插图组件 `Page3Scene` 定义在 `207-325`。
- **缺提示**：全 `src/` 检索 `sign up / signup / sign-up` 为 0 命中，第 3 页及全应用**没有任何 "No sign-up required" 提示**。
- **拟改方案（仅方案，未实施）**：`438` 行 → `{step === 3 ? 'Try 2 Replies Free >' : 'Continue'}`；在 `411-421` 的胶囊区或按钮上方（`434-439` 前）加一行 `No sign-up required` 小字（建议 `text-[11px] font-bold text-[#475569] text-center`），与现有隐私胶囊并列或上下排。注意第 3 页用 `justify-evenly` 布局，360px 宽屏需复测不溢出。

---

## 5. 3.1.1 应用内购买规范 —— ✅ 内容齐全（链接 URL 归入第 2 项 P0）

### 5.1 无外部网页支付引导 —— ✅ 通过

- 全 `src/` 检索 `window.open` / 第三方支付（Stripe、PayPal、checkout、外部 manage subscription 等）：**0 命中**；全部 URL 仅 `api.ts:9`（Worker 接口）与 `App.tsx:398`（content report 的 `mailto`，非支付）。
- 原生判定：`purchases.ts:158-165`（仅 iOS Capacitor 视为原生）；非原生时的本地预览解锁分支 `purchases.ts:457-466`（含 "Web preview..." 提示）**只在浏览器环境可达，iOS 包内不会触发**，不构成外部支付引导。
- 真实购买与恢复均走 StoreKit（RevenueCat）：
  - 初始化/配置：`purchases.ts:209-245`（`Purchases.configure({ apiKey })`、客户信息监听）
  - 购买：`purchases.ts:446-534`（`purchasePackage`，用户取消静默 `515-517`）
  - 恢复：`purchases.ts:547-603`（`restorePurchases`）
  - 校验：`purchases.ts:194-198`（`entitlements.active['pro']`）
  - 商品 ID：`src/config.ts:17-23`（`pro` / `sayitforme_pro_monthly` / `sayitforme_pro_yearly`）——需与 App Store Connect、RevenueCat 后台保持一致

### 5.2 付费墙完整展示项 —— ✅ 全部齐备（除链接地址）

| 审核要求项 | 位置 | 现状 |
|------------|------|------|
| 订阅产品名 | `PaywallModal.tsx:150`（SayItForMe Pro） | ✅ |
| 方案名（年/月） | `285`（Annual Plan）、`315`（Monthly Plan） | ✅ |
| 年付价格 $39.99/yr（含 $3.33/mo 折算、SAVE 58%） | `292-295`、`287`、`281`；兜底价 `config.ts:28`；58.3% 计算正确 | ✅ |
| 月付价格 $7.99/mo | `322-325`、`317`；兜底价 `config.ts:27` | ✅ |
| 自动续费条款（Apple ID 扣款、提前 24h 关自动续费、续期前 24h 内扣费、App Store 设置管理） | `440-446` | ✅ |
| 使用条款链接 | `420-428`（href `422`） | ❌ 相对路径，见 2.3 |
| 隐私政策链接 | `429-437`（href `431`） | ❌ 相对路径，见 2.3 |
| Restore Purchases 按钮（独立回调） | `375-385`（处理 `122-137`）；Settings 内亦可恢复 `SettingsDrawer.tsx:217-228` | ✅ |
| 购买中/恢复中 Loading 锁定 | `50-52`、`334-351`、`156`、`378-384` | ✅ |
| 退款/恢复结果提示（restored / none / error） | `387-418` | ✅ |
| 非专业免责小字 | `447-451` | ✅ |

- 补充：线上动态价来自 `getOfferings()`（`PaywallModal.tsx:65-78`），失败时回退 `config.ts:26-29` 的 `$7.99` / `$39.99`，与要求一致。

### 5.3 free trial / 试用残留 —— ✅ 通过（0 用户可见残留）

- `src/`、`public/`、`index.html`、`privacy.html`、`terms.html`、`worker/src/`、`scripts/`、`ios/App/App/`：`trial` 相关 **0 命中**。
- `dist/`：主业务包 `main-*.js` 0 命中；仅 RevenueCat SDK 内部 chunk（`dist/assets/esm-qhgNa4DP.js`、`dist/assets/web-BGeF97HL.js`，同样存在于 `ios/App/App/public/assets/`）含 SDK 自带枚举 `FREE_TRIAL` 等内部标识，**不会渲染给用户**，无需处理。
- `terms.html` §4 已无试用作废条款（`285-317`），与付费墙文案一致；`SettingsDrawer` 与 `api.ts` 的免费次数措辞为 complimentary / free tries，语义清楚。

---

## 6. 零强制登录 —— ✅ 通过

- 启动即用：`App.tsx:571-573` 仅按 `hasCompletedOnboarding` 决定进引导或工台；`handleOnboardingComplete` `644-649` 直接进工台；引导页有 Skip（`Onboarding.tsx:370-375`）。无任何登录墙/注册页/验证码。
- 全 `src/` 无登录、注册、账号 SDK、token、OAuth、邮箱校验逻辑（检索 `login / sign in / register / auth` 仅命中文案 "no account needed"、Apple ID 续费条款与 SVG 命名空间）。
- 设置页明示 "Local-only preferences · no account needed"（`SettingsDrawer.tsx:165`）；`privacy.html:209-225`（§1 No Account, No Identity Collection）、`terms.html:350-352` 口径一致。
- 购买与恢复不需要 App 自建账号，走 Apple ID + StoreKit 原生弹窗（`purchases.ts:209-245`、`446-534`）；`purchases.ts:5-6` 注释亦确认无账号系统。
- 无账号体系 → 不会触发 5.1.1(v) 的账号删除要求。

---

## 阻塞项与待办清单（等你确认后再改代码）

| 优先级 | 事项 | 涉及文件:行 |
|--------|------|-------------|
| **P0-1** | `Info.plist` 补 `NSPhotoLibraryUsageDescription`（并评估相机键）；归档时确认插件隐私清单与 App Privacy 填「不收集」 | `ios/App/App/Info.plist`（全文件 1-52 无该键） |
| **P0-2** | 6 处政策链接改为线上正式地址 `https://sayitforme.pages.dev/privacy.html` / `.../terms.html`（建议收口到 `config.ts`；iOS 用系统浏览器/SFSafariViewController 打开，避免 `target="_blank"` 在 WKWebView 失效）；`terms.html:350` 互链同步改绝对地址 | `PaywallModal.tsx:422,431`；`SettingsDrawer.tsx:390,402`；`App.tsx:1131,1140`；`terms.html:350` |
| **P1-3** | 引导页第 3 页按钮文案改为 `Try 2 Replies Free >`，并加 `No sign-up required` 提示；360px 复测不溢出 | `Onboarding.tsx:438`（按钮 434-439），提示加在 `413-420` 附近 |
| **P2-4**（建议） | 举报响应机制加固（服务端匿名记录或自动拉起邮件并写明 24h 响应） | `App.tsx:1043-1052`、`374-399` |
| **P2-5**（建议） | 统一版本号：`v0.1.0` 文案 vs `MARKETING_VERSION 1.0` | `SettingsDrawer.tsx:483`、`privacy.html:320`、`terms.html:375`、`project.pbxproj:302/324` |
| **P2-6**（确认） | 确认 Gemini Key 为付费档，或调整 `privacy.html:238-239` 「不用于训练」措辞 | `privacy.html:238-239` |

**改动后复检命令**：`npm run build` → `cd worker && npx tsc --noEmit` → `node scripts/day6-verify.mjs`（应 20/20）→ 应用范围禁用词 grep 应保持 0 命中。

—— 报告完 ——
