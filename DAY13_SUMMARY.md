# SayItForMe — Day 13 全天工作总结（2026-12-23）

> 主题：Build 3 图标与提审配置收口 → 15 个 Flash 模型实测与 42 格盲测（只读报告）→ 提示词多语言/零脑补/三档阶梯重构 → 语言交互重做（动态语种探测弹窗 + 本地短路）→ RevenueCat 真实公钥兜底与付费墙保底卡 → 第 1 颗雷（语言探测超时）根治 + 双档思考分流 → Work 场景 C 档职场体面规则两轮微调。
> 本日已推送提交：`e1e8883`（Build 3 收尾）、`f900efb`（RevenueCat 公钥兜底 + 保底卡 + Build 3 确认）。
> **当日 21:30 之后的所有改动（双档分流 / 探测超时 / 本地双语兜底 / Work C 档规则）尚未 commit、未 push**；已部署到线上 Worker 与 Pages。

---

## 1. 全天最终状态

| 项目 | 结果 |
|---|---|
| 本地 / 远程 `main` | `f900efb`（`fix: embed public RevenueCat key fallback, restore paywall fallback cards, and finalize Build 3`） |
| 未提交改动（6 个文件） | `src/App.tsx`、`src/services/api.ts`、`src/types.ts`、`worker/src/index.ts`、`worker/src/prompts.ts`、`worker/src/types.ts` |
| 生产前端 | `https://sayitforme.pages.dev` → `main-DS0DFs7J.js`（部署 `8957d9bf`） |
| 最新 Worker 版本 | `ddccbc43-71c6-47d4-a32f-c4c1b7ca81b6`（Work C 档规则） |
| 模型接力链 | `gemini-3-flash-preview`（4500ms，low/medium 动态 thinkingLevel）→ `gemini-flash-lite-latest`（5000ms，省略 thinkingConfig，503 快速重试 1 次）→ `gemini-3.1-flash-lite`（5000ms，thinkingBudget:0） |
| 构建 / 类型 / 回归 | `npm run build` 0 错（`main-DS0DFs7J.js`）；worker `npx tsc --noEmit` 0 错；`node scripts/day6-verify.mjs` **21/21 PASS**；应用范围禁用词 0 命中 |
| iOS 配置 | Build 3：13 张 AppIcon（最终微调版）、Splash `#FAF7F2` + 图标 + slogan、`ITSAppUsesNonExemptEncryption=false`、`CURRENT_PROJECT_VERSION=3`、`codemagic.yaml` 的 `submit_to_testflight=false` |
| 遗留 | 本日晚间 6 个文件改动待 commit/push；`gemini-3-flash-preview` 免费额度 20 次/日曾耗尽；`/api/detect-language` 上游偶发挂起（约 1/5 请求 3.5s 超时返回 `[]`，已由前端本地兜底保证必弹窗）；根目录 `.miora` 工具产物未追踪 |

---

## 2. 时间线与工作明细

### 2.1 Build 3 图标 / 启动页 / 提审配置收口（下午，`e1e8883`）
- AppIcon 13 张按主体宽 88% 画布重切（RGB 无 alpha，实际缩放 1.1084x）；经三轮 `preview_icon.png` 微调后落盘：气泡组件缩到 65% 再缩至 92%，沿对角线向左下平移，气泡尖角到嘴轮廓最小间距 23.0px。
- 启动页 / 静态 splash 统一为 `#FAF7F2` + 图标 + `SayItForMe · Say what I really mean.`。
- Worker 生成请求加 9s 超时并切到最快可用模型；内购加 `@capacitor/app` 前台自动同步；CSS 9px + WebKit 前缀。
- 配置核对：`Info.plist` 加 `ITSAppUsesNonExemptEncryption=false`；`project.pbxproj` 两处 Build 号 3；`codemagic.yaml` 关闭 TestFlight 自动提交。

### 2.2 全量 Flash 模型实测 + 42 格盲测 + 只读报告（16:xx–17:2x）
- 用真实 key 清点 75 个模型（52 个支持 generateContent），实测 15 个 flash/flash-lite 名称；可用：`gemini-3-flash-preview`、`gemini-flash-lite-latest`（底层 3.5-flash-lite）、`gemini-3.1-flash-lite`、`gemini-3.1-flash-lite-preview`；3.5/3.6/3.8-flash 超时或 503，2.5 系 404。
- 4 场景 × 3 语气 × 3 模型盲测 42 格：发现中英夹杂输入偏英文、凭空脑补证据/市场价、三档语气梯度弱、`flash-lite-latest` 返回嵌套 options 等问题。
- 生成只读报告：`C:/Users/damao/Desktop/report.md`（约 2626 行）与 `C:/workbuddy/临时/DAY13_blindtest_report.md`；未改工程文件。

### 2.3 提示词体系重构（17:4x–18:xx，`worker/src/prompts.ts`）
- **三档结构阶梯**：A 暖场+真实让步筹码（禁威胁/走人）→ B 摆事实+唯一要求（禁甜头/后果）→ C 底线+即时后果（英文严格 25–38 词、约为 A 一半，自检字数）。
- **语言规则重做**：废除「中英夹杂自动猜英文」；改为 `buildLanguageRules(replyLanguage)`——`auto` 严格跟随输入语言；指定 `replyLanguage` 时 A/B/C 100% 该语言、Summary 用输入主语言。
- **零脑补与安全红线**：新增 `ZERO_HALLUCINATION_AND_SAFETY_RED_LINES`（禁编造法律/合同/凭证/历史记录/市场价/已执行动作，禁替用户让步，禁一切方括号占位符，禁暴力威胁敲诈违法）。
- **最高优先级语言锁**：纯英文输入且未指定其他语言 → Summary+A/B/C 100% 英文，严禁掺杂西/中；指定语言 → 回复 100% 该语言。
- **多语言自适应**：自动识别 100+ 语言，默认按对方消息语言生成；无关截图不拒答，仅在 summary 首句加固定英文软提示；`UNREADABLE_IMAGE` 仅限无文本且不可读。

### 2.4 语言交互重做（18:xx–19:xx）
- 移除 `Workbench.tsx` 常驻「Reply: X」胶囊与语言按钮，主界面无语言选择入口。
- 新增 Worker `POST /api/detect-language`：`gemini-3.1-flash-lite`、thinkingBudget 0、temperature 0，返回 `{languages:[{name,nativeName}]}`（最多 4 个，自动去重扁平化）。
- 新建极简 `LanguageModal.tsx`：只渲染探测到的 2–4 个语言（母语名主显、`dir="auto"`），无预设列表/下拉/输入框。
- `api.ts` 增 `detectInputLanguages()`、`matchSavedReplyLanguage()`、`sayitforme_reply_language` 持久化；`App.tsx` 流程：点 Craft My Reply → 探测 → 单语言直接生成不弹窗；≥2 语言且已存偏好命中则直接生成，否则弹窗，选择后保存偏好并立即生成；追问沿用 `replyLanguage`。

### 2.5 RevenueCat 公钥根因与付费墙保底（18:4x–18:5x，`f900efb`，已推送）
- 真机报 `Couldn't load App Store prices.` 根因：云端未注入 `VITE_REVENUECAT_IOS_KEY`，构建回落 `appl_placeholder_key` → `Purchases.configure` 失败。
- `src/config.ts` 内置真实 RevenueCat 公钥 `EMBEDDED_REVENUECAT_IOS_PUBLIC_KEY` 作兜底（env 优先，placeholder 彻底移除）。
- `purchases.ts` 恢复 `PRO_FALLBACK_PRICES`（$7.99/mo、$39.99/yr、Save 58%）与保底卡：原生初始化失败/无 offering 时返回 `isFallback:true`，`purchasePackage` 遇兜底返回 `storeNotReady` 提示。
- `PaywallModal.tsx` 兜底卡显示提示 + `Try Live Prices` 重试，保留 `Restore Purchases`；`day6-verify.mjs` 断言改为「实时优先 + 兜底卡双保险」。
- 构建 0 错，worker tsc 0 错，21/21，已 commit 并 push `f900efb`。

### 2.6 第 1 颗雷：语言探测漏弹窗根治 + 双档思考分流（21:3x–23:0x，未提交）
**根因锁定**
- 原 `/api/detect-language` 内部 1500ms 超时小于实测 1.77s 耗时，导致返回空数组 `[]`，前端跳过弹窗。
**双档思考分流**
- 请求体新增 `isFollowUp`；`deepThinking = isFollowUp || 文本长度 > 350 || 带截图`；主模型 `thinkingConfig.thinkingLevel` 动态 `low` / `medium`；备用 `flash-lite-latest` 省略 thinkingConfig；第三 `3.1-flash-lite` 保持 budget 0。
- 响应新增诊断头 `X-Model-Used`、`X-Thinking-Profile`、`X-Thinking-Tier`。
**本地快速短路与双语兜底**
- `api.ts` 新增 `detectLocalSingleLanguage()`：纯英/纯中 0ms 跳过云端探测；纯 ASCII 文本加英语/西法德意停用词校验，命中任一外语高频虚词则交回云端。
- Worker 探测超时改为**单次 3500ms、不重试**；前端 `DETECT_LANGUAGE_TIMEOUT_MS=4500`。
- 前端新增 `detectLocalBilingualMix()`：云端失败/超时/429/返回空或仅返回单语言时，本地词频同时命中英语与某一外语（西/法/德/意）就直接返回双语数组，确保双语弹窗必弹。
**零脑补加码**
- `ZERO-HALLUCINATION` 红线新增「禁编造过往记录、市场价或已执行动作」（禁按时交租/安静租客/周边行情/已派人上门/已发邮件/有照片凭证等）。
**验收**
- Worker `tsc` 0、构建 0 错、day6 21/21；纯英 5 连测全英文无串语种；双档实测 low / medium 命中正确；本机/线上 `gemini-3-flash-preview` 免费额度曾耗尽（429，次日后重置）。

### 2.7 Work（职场）场景分寸规则两轮加固（23:0x–23:3x，仅 `worker/src/prompts.ts`）
**第一轮：职场体面与留后路**
- 严禁辞职威胁、指责对方、消极甩手（`or I quit`、`deal with it`、`we'll see tomorrow`、`Lo veo mañana` 等）。
- 用户提到的无薪加班只作背景动机，**不得**把「不给加班费就不加班」写进回复台词，避免劳资对立；改为守住客观个人时间边界。
- 每条拒绝加班回复必须以明确的次工作日早推进节点收尾（如 `I'll prioritize finishing the report first thing tomorrow morning.`）。
- 仅对 Work 生效的硬覆盖，Refund / Marketplace / Rent 原有犀利 C 档风格不变；附 BAD / GOOD 正反例。

**第二轮：C 档资深专业口吻微调**
- 原样写入四条英文规则：
  - `For the Work scenario, Option C (Assertive) must sound like a seasoned, high-value professional setting an unshakeable boundary—calm, direct, and self-assured, never defensive, apologetic, or confrontational.`
  - `Do NOT over-explain personal details (e.g., avoid sounding like you are begging for permission to leave for family/kids) and NEVER bring up unpaid overtime or threaten to quit.`
  - `Ban weak/apologetic filler words ("sorry", "unfortunately", "hope you understand", "if possible").`
  - `Own the timeline decisively: state unavailability clearly and lock in the exact next-morning deliverable (e.g., "I won't be able to stay late tonight—I have a hard stop. I'll prioritize the report first thing tomorrow morning.").`
- 旧的正反例与西语示例同步替换为坚定专业口径。
- 实测无薪加班英文句：HTTP 200 / 3.67s（`gemini-flash-lite-latest`），C 档输出：
  `I can't stay late this evening due to a prior commitment. I'll be at my desk first thing tomorrow morning to finish the report.`

---

## 3. 部署记录

- Worker 当日多次部署，最终版本：`ddccbc43-71c6-47d4-a32f-c4c1b7ca81b6`。
- 当日中间版本（供追溯）：`101bb58f-…`（三档阶梯）、`85d58d6d-…`（replyLanguage + 接力链）、`a0677d12-…`（detect-language）、`9e945ca7-…`（首轮语言锁）、`c67a2b60-…`（双档分流）、`2563d38a-…`（探测 3500ms 单次）。
- Pages 最终部署：`https://8957d9bf.sayitforme.pages.dev`，生产别名 `https://sayitforme.pages.dev` 指向 `main-DS0DFs7J.js`。

## 4. 明日待办

1. 将当前 6 个未提交文件整理后 commit（用户确认后再 push）。
2. `gemini-3-flash-preview` 日额度重置后复测主模型 low 档 2–3 秒速度与稳定性。
3. 继续处理遗留：付费墙剩余边界、JSON 输出校验、纯外文字符串语种识别等。
4. `/api/detect-language` 上游偶发挂起可考虑并行双请求对冲（需评估配额）；前端本地兜底当前已保证弹窗。
