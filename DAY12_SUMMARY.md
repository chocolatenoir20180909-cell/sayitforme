# SayItForMe — Day 12 全天工作总结（2026-12-22）

> 主题：正式 App Icon 定稿 → 上线前 P0/P1/P2 全量精修（真实模型 / 多语言提示词 / 真实内购价 / 安全区 / 应用内法务页 / 表单重置 / 文案润色）→ 第 3 页胶囊框 4 轮像素级对齐 → 6 处母语文案替换 → 首次云端部署（Worker + Pages）并推送 GitHub → 修复 App Store 上传撞号（Build 1 → 2）与 Codemagic 自动递增加固。
> 本日共 **2 次提交**，已推送到 `https://github.com/chocolatenoir20180909-cell/sayitforme.git` 的 `main` 分支；远程 HEAD 与本地一致 = `11f9231`。
> 本日首次把 Worker 新版提示词与 Pages 新前端部署上线；`codemagic.yaml` 的创建/更新是 12-21 的远程提交（`f30bfcb`、`d24e28d`），本日只改其中的 Build 号递增步骤。

---

## 1. 全天最终交付状态

| 项目 | 结果 |
|---|---|
| 本地 / 远程 `main` | `11f9231`（`fix(ios): bump build number to 2 and make Codemagic increment collision-safe`） |
| 当日提交 | `d3e9a73`（release 大提交，rebase 到远程 `d24e28d` 之后）→ `11f9231`（Build 2 修复），均已 push |
| 生产前端 | `https://sayitforme.pages.dev` → `main-BnpjKWjv.js` / `main-D9StxcYE.css`（部署地址 `https://1202fd93.sayitforme.pages.dev`） |
| 后端 Worker | `https://sayitforme-worker.sayitforme.workers.dev`，版本 ID `71b9341c-9e5f-402e-ac9a-74687e2045cb`；`/health` 正常（`gemini-3.8-flash` 主 / `gemini-3.6-flash` 备） |
| 正式 App Icon | 用户上传的「复古暖杏黄底 · 漫画大嘴」图 → 13 个 PNG 覆盖全套 18 槽位，纯不透明 8-bit RGB、无 tRNS；旧 `AppIcon-512@2x.png` 已删 |
| iOS Build 号 | `project.pbxproj` Debug/Release `CURRENT_PROJECT_VERSION = 2`；`Info.plist` 用 `$(CURRENT_PROJECT_VERSION)` 自动跟随；`MARKETING_VERSION` 保持 `1.0` |
| 构建 / 类型 / 回归 | `npm run build` 0 错；`worker` `npx tsc --noEmit` 0 错；`node scripts/day6-verify.mjs` **21/21 PASS** |
| 界面实测 | 无头 Edge 390×844 全流程 + 375/320 窄屏：对齐差 0px、无换行溢出、无控制台报错；应用范围审核禁用词 0 命中 |
| 密钥安全 | `.env`、`*.p8`、`*.p12`、`*.mobileprovision` 均未被追踪；仅追踪 `.env.example`、`worker/.dev.vars.example` |
| 遗留 | App Store 上传需用 Build **2** 重新触发 Codemagic；iOS 真机（内购/恢复、SFSafariViewController、灵动岛安全区）仍需 macOS Xcode 验证；根目录工具产物 `*.miora` 仍未追踪 |

---

## 2. 时间线与工作明细

### 2.1 App Icon 方案对比与定稿（上午）
- 先用方案 A 的 1024 SVG 跑通「Edge 无头渲染 1024 PNG → Node 纯 zlib `icon-gen.mjs` 面积平均下采样 → 生成 13 个 iOS 尺寸」流水线，校验 18 槽位引用齐全、无 alpha/tRNS。
- 按用户要求又各生成两轮 1024 预览对比：`#FAF8F5` 暖米白 vs `#FFD166` 柠檬黄；`#EFE2C6` 燕麦奶油 vs `#FFDF4D` 波普柠檬（预览在 `C:/workbuddy/临时/`、`.workbuddy/tmp/`）。
- 定稿采用用户上传的「复古暖杏黄底 · 漫画大嘴」JPEG（`C:/Users/damao/Desktop/美食音频/image_351f5249.jpg`）：转 1024×1024 纯不透明 PNG，全套替换 `ios/App/App/Assets.xcassets/AppIcon.appiconset/`，`Contents.json` 保持 18 条；误生成的 `.miora` sidecar 已移出 appiconset。

### 2.2 上线前 P0 / P1 / P2 全量精修（下午，`d3e9a73`）
**P0 真实大模型与超时**
- `src/App.tsx` 移除静态 mock 导入；仅 `import.meta.env.DEV && VITE_USE_LOCAL_MOCK === 'true'` 时才动态加载 `mockResponses`，生产恒走 `generateResponse`（杜绝静默回退到静态模板）。
- `src/services/api.ts` 新增 `PRODUCTION_API_BASE_URL = 'https://sayitforme-worker.sayitforme.workers.dev/api/generate'` 兜底；`REQUEST_TIMEOUT_MS = 45000 → 20000`；免费次数仍只在 `isValidReplyPayload` 通过后扣减（两处），失败/超时不扣。

**P0 多语言自适应 + 无关图片软提示**
- `worker/src/prompts.ts` 新增 `MULTILINGUAL_ADAPTATION_RULES`：自动检测输入文本/截图语言（100+ 种），默认用对方消息的语言、按当地消费维权与职场习惯写 3 条回复和 Coach Summary；用户指定目标语言时优先；`strategy` / `id` / JSON key 保持英文。
- 新增 `IMAGE_RELEVANCE_CHECK_RULE`：无关图片不拒答、不失败，在 `summary` 首句追加固定英文提示 `Note: No conversation screenshot was detected in the image, so these replies are crafted based on your text.`；`UNREADABLE_IMAGE` 仅用于「无文本且图不可读」。
- `buildUserPrompt` 同步语言指令；结果页摘要/回复/标签/折叠区、`ReportModal`、`LogDrawer`、`SettingsDrawer` 全部加 `dir="auto"`；输入框加 `dir="auto"` 与占位文 `Paste chat or type in any language...`。

**P0 移除内购写死价格**
- `src/config.ts` 删除 `PRO_FALLBACK_PRICES`；`src/services/purchases.ts` 改为 `getOfferings(): OfferingsResult`（`ready` / `unavailable` + `retryable`），`configurePromise` 失败可重试，不再提供任何兜底价格。
- `PaywallModal.tsx` 三态：加载骨架 → 拉取失败提示 + `Try Again`（仅可重试错误显示；Web 预览为不可重试说明）→ 实时本地化价格，年省百分比由实价动态计算（算不出不显示）；Web 预览按钮保留 `Unlock Pro in Web Preview` 本地演示解锁。权益列表新增第一条 `Replies in any language you type (100+)`。

**P1 安全区与固定导航**
- `Workbench.tsx` 顶部导航+绿色隐私条包进 sticky `<header>`，`paddingTop: calc(env(safe-area-inset-top) + 26px)`（比原先多留 14px）。
- `App.tsx` 结果页新增 sticky header；根级加 `fixed inset-x-0 top-0 z-[60] bg-paper` 状态栏同色遮罩（高度 `env(safe-area-inset-top)`）；根容器统一 `paddingBottom: calc(env(safe-area-inset-bottom) + 20px)`。

**P1 法务链接应用内浏览器**
- 安装 `@capacitor/browser@9.0.3`；`src/utils/externalLinks.ts` 重写：iOS 原生动态 `import('@capacitor/browser')` → `Browser.open({ url })`（应用内 Safari 抽屉，不再跳出 App），失败降级 `window.location.href`；Web 仍 `window.open`。
- 用 Node 24+（`C:/Program Files/nodejs/node.exe` v26）跑 `npx cap sync ios`，`CapApp-SPM/Package.swift` 已加入 `CapacitorBrowser`；Settings / Paywall 法务入口均走 `openExternalUrl`。

**P1 「开启新协商」重置**
- `handleStartNewNegotiation` 全量清空 rounds、amount、copied、followUp 文本/图片/错误、notice、输入文本、图片、切回 workbench 并滚回顶部；左上角 `← Home` 仍只切回首页并保留草稿。实测两种行为均正确。

**P2 文案、多语言卖点与动效**
- 引导页第 3 页胶囊改为 16px 圆角两行框；第 2 页 4 个气泡恢复 `ob-bubble-float`（`translate3d` + `will-change` + `backface-visibility`，3.6s 循环、负延迟错峰）。
- 语气副标题：`Smooth Icebreaker → Warm & Friendly`、`Calm & Direct`、`Firm & Final`；`api.ts` `USER_MESSAGES`、Workbench 加载语/场景描述、Paywall、Settings、Log 等全站英文按北美母语润色；`hasn't"t returned` 源码未发现（现有样例为正常 `hasn't changed`）。
- `.env.example` 去掉 `VITE_USE_REAL_API`，改注释说明 `VITE_API_BASE_URL` 与仅 dev 的 `VITE_USE_LOCAL_MOCK`；`src/vite-env.d.ts` 同步；本机 `.env` 删掉旧变量行（保留真实 Key）。
- `scripts/day6-verify.mjs` 更新：超时断言 20000，新增「真实 API 不回退 mock」「无写死内购价格」两项 → **21/21**。

### 2.3 第 3 页胶囊框像素级微调（4 轮）
1. 去掉系统 Emoji 🌍 旁的小绿点（实为 Noto 地球表情里的马达加斯加离岛），改为内联 SVG 蓝海绿地地球；
2. 两行拆成独立 flex 行，每行 `items-center`，图标与文字垂直居中；390/375/320 实测两行图标与文字中心线差 **0px**、左右起点对齐；
3. 为统一粗黑描边画风，弃用彩色 SVG，第二行改用 lucide `Globe`（`w-[11px] h-[11px]`、`#065F46`、`strokeWidth 2.8`），放入与第一行盾牌完全相同的 18px 薄荷绿圆形徽章（`bg-[#A7F3D0] border-2 border-[#0F172A]`）；
4. 最终定稿：两行文字同为 `text-[11.5px] font-extrabold leading-[1.15] whitespace-nowrap`，三档宽度下均不换行、不溢出、`Try It for Free` 按钮可见。局部预览：`C:/workbuddy/临时/day11-p3fix/p3-capsule-preview-v2.png`。

### 2.4 6 处母语文案纯文字替换 + 首次云端上线（12:51–12:58）
- `worker/src/prompts.ts`：`begin the "coach_summary"` → `begin the "summary"`；`[Insert specific date/amount/clause]` → `[your specific date/amount/clause]`（第 188、201 两处一并统一）。
- `src/components/LogDrawer.tsx`：`Log a Negotiation Win You Noticed ($)` → `Log What You Saved ($)`；统计改为 `{totals.wins} {totals.wins === 1 ? 'win' : 'wins'} logged`。
- `src/App.tsx`：`✓ No free try was used.` → `✓ No free reply was used.`；`Start a new response if you want fresh options.` → `Start a new negotiation if you want fresh options.`。
- `src/components/SettingsDrawer.tsx`：`Your complimentary generation count will remain unchanged.` → `Your remaining free replies won't be affected.`。
- **部署 Worker**：`cd worker && npx wrangler deploy` 成功，新版本 `71b9341c-9e5f-402e-ac9a-74687e2045cb`（20 秒超时 + 多语言提示词生效）。
- **部署 Pages**：`npm run build` 后用绕代理命令 `wrangler pages deploy dist --project-name sayitforme --branch main --commit-dirty=true` 成功，生产确认指向 `main-BnpjKWjv.js` / `main-D9StxcYE.css`。
- **Git 推送**：首次 push 被拒（远程有 `f30bfcb`/`d24e28d` 两个 `codemagic.yaml` 提交）；`fetch` 后 rebase，本地提交 `d3e9a73` 干净落在远程之上并推送成功。rebase 后复核远程 HEAD 与新包均生效。初始暂存时剔除了工具生成的 `生成iOS应用图标并更新工程资源.miora`（仍留工作区未追踪）；DAY8/9/10 总结随本次提交入库。

### 2.5 App Store 上传撞号修复（16:49–16:52，`11f9231`）
- 现象：Codemagic 打包 IPA 全部成功，上传 App Store Connect 报 `The bundle version must be higher than the previously uploaded version (previousBundleVersion: 1)`。
- 修复 `ios/App/App.xcodeproj/project.pbxproj`：Debug / Release 两处 `CURRENT_PROJECT_VERSION` 由 `1` 改为 `2`；`Info.plist` 的 `CFBundleVersion = $(CURRENT_PROJECT_VERSION)` 自动变 2；`MARKETING_VERSION` 不变。
- 加固 `codemagic.yaml` 的 `Increment build number`：
  - 从 `app-store-connect get-latest-testflight-build-number` 输出中只提取纯数字，空/失败/非数字按 0；
  - 读取工程里的 `CURRENT_PROJECT_VERSION` 作基线，`NEW_BUILD = max(LATEST + 1, PROJECT_BUILD)`，保证至少为 2、永不倒退；
  - 打印 `Latest TestFlight build / project baseline / new build` 并加 `set -e`。
- 本地模拟验证：latest=1 → 2；空/报错 → 2；latest=2 → 3；`Version 17` → 18。已 commit `11f9231` 并 push 到 `origin/main`。

---

## 3. 本日关键文件清单

| 文件 | 改动 |
|---|---|
| `ios/App/App/Assets.xcassets/AppIcon.appiconset/*` | 13 个正式图标 PNG 全套替换；旧 `AppIcon-512@2x.png` 删除 |
| `worker/src/prompts.ts` | 多语言规则、无关图片软提示、`summary` 字段名、占位符措辞 |
| `src/App.tsx` | 去 mock 回退、安全区 sticky + 遮罩、新协商重置、文案与 `dir="auto"` |
| `src/services/api.ts` | 生产 URL 兜底、超时 20000、错误文案 |
| `src/services/purchases.ts` | 去兜底价、`OfferingsResult` 三态、失败可重试 |
| `src/components/PaywallModal.tsx` | 加载骨架 / 错误重试 / 实时价三态 + 多语言权益条目 |
| `src/components/Workbench.tsx` | sticky 导航 + 14px 额外安全区、场景/占位/加载文案 |
| `src/components/Onboarding.tsx` | 第 3 页两行胶囊（盾牌 + 同款 `Globe` 圆徽章）、第 2 页气泡动效 |
| `src/components/LogDrawer.tsx` / `SettingsDrawer.tsx` | 去「trial/免费次数」旧措辞、英文润色、`dir="auto"` |
| `src/utils/externalLinks.ts` / `src/config.ts` | `@capacitor/browser` 应用内打开；删除兜底价常量 |
| `src/index.css` | `ob-bubble-float` 气泡漂浮关键帧 |
| `ios/App/CapApp-SPM/Package.swift`、`package.json`、`package-lock.json` | 接入 `@capacitor/browser` 与 `Globe` 图标依赖 |
| `.env.example`、`src/vite-env.d.ts`、`scripts/day6-verify.mjs` | 环境变量说明同步、回归断言 21 项 |
| `ios/App/App.xcodeproj/project.pbxproj`、`codemagic.yaml` | Build 号 2、自动递增防撞号 |
| `DAY8_SUMMARY*.md`、`DAY9_SUMMARY.md`、`DAY10_SUMMARY.md`、`DAY10_APP_REVIEW_SELFCHECK.md`、`DAY7_SUMMARY.md` | 随 `d3e9a73` 提交入库 |

---

## 4. 明日待办

1. 在 Codemagic 重新触发 `ios-testflight`，确认构建日志显示 `new build: 2`，上传 TestFlight 成功；
2. 若上传成功，在 TestFlight 安装 Build 2 做 iOS 真机回归：引导页/首页/结果页/付费墙、内购购买与恢复、应用内 Safari 抽屉、灵动岛与底部 Home Indicator 安全区；
3. 线上抽测多语言输入、指定目标语言回复、无关图片软提示、诱导/编造请求拒答；
4. 若后续还要发版：每次只需让 Codemagic 跑递增步骤即可（工程基线 2 已作为下限，无需再手改）。
