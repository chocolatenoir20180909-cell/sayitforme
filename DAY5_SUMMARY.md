# SayItForMe — Day 5 收尾总结（2026-12-16）

> 本文件归档 Day 5 的全部改动：云端后端正式上线与提速、异常防呆与商业闭环封堵、合规页面与设置抽屉补齐，以及三轮真机实测后的 UI / 交互最终打磨。
> 关键 Git 提交：`458670f`（流程与布局修复）、`25c340d`（最终 UI 打磨与横滑轮播引导）；线上 Worker Version ID：`d9970d47-417f-4924-aadd-03cab141566d`。

---

## 1. 后端上线与提速（Cloudflare Workers）

- **线上地址**：`https://sayitforme-worker.sayitforme.workers.dev`（`/health` 与 `/api/generate`）。
- **模型选型实测**：`gemini-2.5-flash` 系列已对新用户返回 404；`gemini-3.5-flash-lite` 不支持 `thinkingConfig`；最终选定 **`gemini-3.1-flash-lite`** 为主模型、**`gemini-3.7-flash`** 为 fallback，响应时间从 10–20 秒降到约 1–4 秒。
- **强制关思考**：`generationConfig.thinkingConfig.thinkingBudget = 0`，避免长推理拖慢回复。
- **候选模型轮换**：遇 429 / 503 / 404 自动切换下一个候选模型；`/health` 返回当前主模型与备用模型。
- **前端超时**：`REQUEST_TIMEOUT_MS = 30000`；错误码统一映射为友好英文提示（网络异常、超时、解析失败、安全拦截、限流等）。
- **真实 API 接入**：`.env` 设置 `VITE_USE_REAL_API=true` 与 `VITE_API_BASE_URL`；真实接口失败时明确报错、不静默回退 mock。

## 2. Prompt 升级：母语化去 AI 味 + 第二人称教练口吻

- **去 AI 味重写**（`worker/src/prompts.ts`）：反 AI 黑名单（"Kindly / Please be advised / Thank you for your patience" 等）、短信短句节奏、首句直入主题、Soft / Firm / Assertive 三档语气梯度、合规禁词约束。
- **防编造硬规则**：用户没给的金额、日期、截止日一律用 `[your target rent]` / `[your deadline]` 占位，禁止自行补数字（如擅自写 `$1,700`、`by Friday`）。
- **Coach Summary 第二人称**：Round 1 与所有 Follow-up 轮次均要求直接对用户说 `you / your`，禁止出现第三人称的 "the user" 或需求文档式旁白。
- **多轮追问上下文**：携带完整 `history`，要求不重复已用话术、直接回应对方最新一条。

## 3. 异常防呆与商业闭环

- **四类异常不误扣免费次数**：仅请求成功才扣减 `freeTriesLeft`；输错、网络异常、超时、安全拦截均不扣。
- **0 次严格拦截**：免费次数为 0 且非订阅用户时，首页生成与结果页 `Counter Their Reply` 均在调用后端之前直接弹出硬付费墙。
- **封堵重置漏洞**：Settings 里 `Reset Local Data` 只清除 Saved Scripts、Saved $ Tracker、隐藏报告等本地记录，**不再重置免费试用次数**；确认弹窗与隐私政策第 7 条同步说明。
- **基础防刷限流**：Worker 保留 Cloudflare 原生 IP 限流（每 IP 每 60 秒 20 次），另有内存 fixed-window 兜底，超限返回 429 + `Retry-After`；调试路由已清除。

## 4. 新增页面与统一配置

- **Settings 抽屉**（`src/components/SettingsDrawer.tsx`）：Restore Purchases、Saved Scripts 复制/删除、隐私政策与服务条款入口、重播引导、Reset Local Data 二次确认。
- **独立合规静态页**：`privacy.html`、`terms.html`（项目根目录，经 Vite 构建输出为 `/privacy.html`、`/terms.html`），与 App 同款 Neo-Pop 手账视觉；全站清除 `lawyer / sue / legal advice` 等审核敏感词，仅保留规定的免责声明句。
- **客服邮箱统一常量**：`src/config.ts` 导出 `SUPPORT_EMAIL`，Settings 直接引用；隐私页与服务条款当时用构建期邮箱占位符，由 `vite.config.ts` 在开发与构建时注入（Day 9 已改为 HTML 内直接写入正式邮箱 `sayitformesupport@gmail.com`，并移除注入插件）。
- **去除技术黑话**：设置页、隐私页、服务条款中不再出现 Canvas 字样，改为 "compressed locally on your device" 等用户语言。

## 5. UI / 文案最终打磨

| 项目 | 最终状态 |
|---|---|
| 引导页（Onboarding） | 3 页原生横向 `scroll-snap` 轮播：跟手平推、松手吸附、隐藏滚动条；`onScroll` 同步圆点与按钮文字；第 3 页显示 `Get Started >`；点击 Continue 平滑 `scrollTo` |
| 引导结束流程 | 滑完 3 页或点 Skip 直接进入主操作界面，不再弹出开屏付费墙；保留免费额度耗尽硬付费墙与顶部 Upgrade 入口 |
| 结果页顶部绿条 | 文案精简为 `Processed on-device • Never stored in the cloud`，圆角容器允许换行，窄屏不截断 |
| 结果页底部双按钮 | 上层 `They replied? Follow up →` 主品牌橙 `#EA580C` 白字；下层 `Start a new negotiation` 暖蜜黄 `#FCD34D` 深炭黑字；同为 2px 黑边 + 硬阴影的全宽粗体按钮，单手好点 |
| Saved 筛选胶囊 | 全屏贴边横向滚动（`-mx-4 sm:-mx-5 px-4 sm:px-5`），首尾留白且静止时与卡片左对齐，隐藏原生滚动条并加 Safari 尾部占位，不再被屏幕边缘切断 |
| 付费墙（Paywall） | 移除假评价，改为双列 `REAL SCENARIOS COVERED`；核心权益文案重写；年卡 `$39.99/yr`；续订声明改为 `24 hours before` |
| 场景文案 | Refund 副标题改为 `Gyms, SaaS & flight fees` 并允许换行不截断；等待提示 `Usually takes 5–10 sec · Screenshots stay local until you hit send` |

## 6. 验证与版本

- **构建**：`npm run build`（`tsc && vite build`）零报错，最终产物 `dist/assets/main-KQ_wnDH2.js`（238.53 kB，gzip 69.17 kB）、`dist/assets/main-B5_sXJVP.css`（26.36 kB）。
- **线上接口**：`/health` 正常；实测 `/api/generate` 返回第二人称 Coach Summary，耗时约 1–4 秒。
- **Git 存档**：`458670f` → `25c340d`（本轮 `DAY5_SUMMARY.md` 单独用 docs 提交归档）。
- **开发服务器**：收尾后 Vite 5173、Wrangler 8787 均已停止，端口已释放；需要预览时执行 `npm run dev` 即可重启。

---

## 7. 下一步 Day 6 衔接建议

1. **上架前替换客服邮箱**：修改 `src/config.ts` 里 `SUPPORT_EMAIL` 为真实 Gmail 客服邮箱，重新 `npm run build` 即可同步到设置页、隐私页与条款页。
2. **内购真实接入**：在 App Store Connect 创建月付 `$7.99/mo`、年付 `$39.99/yr` 与 3 天试用产品，用 StoreKit / RevenueCat 替换当前 `handleSubscribeSuccess` 的本地模拟解锁，并做沙盒购买、恢复购买与自动续订回归测试。
3. **iOS 壳打包与 TestFlight**：用 Capacitor 封装离线前端（`dist/`），补齐 App 图标、启动屏、隐私清单（Privacy Manifest）与相机/相册权限文案，上传 TestFlight 真机回归全流程。
4. **提审素材与元数据**：准备截图、副标题、描述、关键词、隐私政策 URL 与条款 URL；隐私政策明示「截图仅在本地压缩，仅用于本次生成，不在云端存储」。
5. **成本与防刷监控**：在 Cloudflare 控制台查看 Gemini 调用量与限流命中情况，必要时加自定义域名、开启速率限制日志与预算告警。
6. **版本标识**：可给当前里程碑打 tag（如 `v0.1.0-day5-complete`），方便后续回滚与对照。
