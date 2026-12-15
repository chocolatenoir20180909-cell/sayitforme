# SayItForMe — Day 4 收尾总结（2026-12-15）

> 本文件归档 Day 4 的全部核心改动、最终视觉规范、苹果过审合规修改与真实后端接口配置。
> 当前版本已打标签 `v0.1.0-day4-complete`（`37be45d`），上一版 UI 快照为 `v0.1.0-ui-final`（`9eaee88`）。

---

## 1. 今日核心改动

### 1.1 前端入口与功能流
- 新建 `src/main.tsx`（React 18 `createRoot` + `StrictMode`）与 `src/App.tsx`，串联已有组件：
  - **Onboarding**（3 步引导，含打字机效果）→ **Paywall**（软性弹窗；免费 2 次用完后硬拦截）→ **Workbench** → **Results** → **Saved Scripts** → **Settings**
- **Results 策略 A/B/C 卡片**：Copy（Clipboard API + `execCommand` 降级，带震动与 `Copied ✓`）、Save（弹省钱估算浮条 `+$50/+$100/+$200/Custom`）、🚩 Report（`Inappropriate tone` / `Offensive-Aggressive` / `Inaccurate facts` / `Other`，提交后本地屏蔽该条）。
- **多轮追问**：`They replied? Follow up` 可粘贴对方新回复或再传截图，请求携带全部 `history`，支持 Round 2 / Round 3。
- **Saved Scripts 收藏夹**：按场景筛选、复制、删除、统计汇总；**Saved $ Tracker** 支持手动记账与重置。
- **离线内置回复**：`src/data/mockResponses.ts` 提供 4 场景 × 3 语气 × 3 策略首轮 + 每场景 2 轮追问话术，输出结构与 Worker 一致，作为真实接口失败时的兜底（`requestStrategies` 中 `console.warn` 后回退）。
- **本地持久化**（`localStorage`）：`sayitforme_user_state`、`sayitforme_saved_scripts`、`sayitforme_tracker_state`、`sayitforme_reported_keys`、`sayitforme_initialized`；首次打开为**干净空状态**（Tracker `$0`、0 条收藏、2 次免费），并对旧版 `demo-*` 预置数据自动迁移清除。

### 1.2 修复与稳定性
- 补 `src/vite-env.d.ts`，修复 `import.meta.env` 类型报错；清理未用导入。
- 修复一次 Vite 内存缓存导致的**白屏**：HMR 后 `Workbench.tsx` 被缓存成 171B 空模块 → 重启 `npm run dev` 即恢复（排查方法：`curl` 各模块大小）。
- 修复嵌套弹窗层级 `z-60` → `z-[60]`。

---

## 2. 最终视觉规范（奶油手账 × 轻潮酷）

| 项目 | 最终值 |
|---|---|
| 页面底色 | 奶油米白 `#FAF6EE`（`index.html` theme-color 同步） |
| 主文字 / 次要文字 | 深墨蓝 `#0F172A` / 石板灰 `#475569` |
| 卡片 | 纯白 `#FFFFFF` + `border-2 #0F172A` + 硬阴影 `3px 3px 0 #0F172A` |
| 选中态（场景/语气/价格） | 芥末黄 `#FACC15` + 深墨字 + 深墨框 + 同款硬阴影 |
| 主 CTA 按钮 | 焦糖橙 `#EA580C`（hover `#C2410C`）+ 白字加粗 + 深墨框 + 硬阴影；按压 `translate(2px,2px)` 且去阴影 |
| 策略徽章 | A 礼貌破冰 `#D1FAE5/#065F46`；B 坚定谈判 `#FEF08A/#854D0E`；C 强硬底线 `#FFEDD5/#9A3412` |
| 信任/隐私横幅 | `#D1FAE5` 底 + `#065F46` 字 |
| 输入框 textarea | 白底 `bg-white`、深墨字 `text-[#0F172A]`、占位 `#64748B`、2px 深墨框、聚焦边框 `#EA580C`（背景保持纯白） |
| 字体 | `Inter`（Google Fonts）+ 系统回退；标题 extrabold，正文 400–600 |
| 其他 | 顶部/底部安全区适配；`amber-underline` 手绘橙下划线；`paper-card` 系列类；轻量 fade-up 入场动画 |

涉及文件：`src/index.css`、`tailwind.config.js`、`index.html`、`BotAvatar.tsx`、`Onboarding.tsx`、`Workbench.tsx`、`PaywallModal.tsx`、`TrackerModal.tsx`、`App.tsx`。

---

## 3. 苹果过审合规修改（App Store）

| 条款 | 处理 |
|---|---|
| **Guideline 2.2** 演示/测试字样 | 清除界面全部 `Offline Demo`、`Offline Demo Mode` 提示、`Demo Tools`、`Reset Free Tries (Demo)`、`Offline Demo Build` 等标签；版本行改为 `SayItForMe v0.1.0 · Local-only storage` |
| **Guideline 2.3.1** 虚假评价 | 删除 Paywall 中五星 + 虚构人名（Sarah M. / David K. / Alex T.）的 “USER FEEDBACK” 假评价轮播，替换为客观功能示例 **REAL SCENARIOS COVERED** 双列静态卡（不截断、不增高弹窗） |
| **Guideline 3.1.2** 定价误导 | 年卡右侧主价格直接显示实际扣款 **`$39.99/yr`**（与月卡 `$7.99/mo` 同为 `text-lg font-extrabold`），左侧副标题 `3-Day Free Trial · Just $3.33/mo`；顶部副标题：`You have N complimentary generations left — or unlock unlimited access with a 3-day free trial.` |
| **Guideline 3.1.1** 订阅规范 | Paywall 底部保留 `Restore Purchases`、`Terms of Use (EULA)`、`Privacy Policy`，以及自动续订/24 小时取消说明 |
| **Guideline 5.1** 隐私 | 文案明确：截图仅在设备本地 Canvas 压缩（长边 ≤1080px）并实时用于生成，绝不上传/存云端；无账号、无自定义键盘、无键盘权限；收藏与 Tracker 仅存本机 `localStorage` |
| 禁用词 / No-UPL | 全 `src/` 已无 `lawyer / sue in court / statute / legal claim / representation`；`legal` 仅保留在规定的常驻免责声明：**`For communication reference only. Not legal or financial advice.`**（App 底部、Paywall 底部、Terms 弹窗） |
| 初始数据真实性 | 首次打开 Tracker `$0`、0 条收藏；移除 “Restore Demo Library ($320)” 入口与预置数据种子 |

Paywall 两列场景卡最终文案：
- **Rent & Marketplace** — `Push back on unfair deposit deductions, sudden rent hikes, or lowball buyers.`
- **Refunds & Work** — `Turn billing disputes into refunds and set firm boundaries on overtime.`

---

## 4. 真实后端接口配置（Cloudflare Workers）

- **后端工程**：本项目内 `worker/`（Wrangler `4.173.1`，`wrangler.toml` 指定 `main = "src/index.ts"`，默认端口 8787；`.dev.vars` 内配置 `GEMINI_API_KEY`，不提交 Git）。未发现已部署的 `*.workers.dev` 域名，当前使用本地 `wrangler dev`。
- **接口地址**：
  - 生成接口：`POST http://127.0.0.1:8787/api/generate`
  - 健康检查：`GET http://127.0.0.1:8787/health` → `{"status":"ok","model":"gemini-3.8-flash"}`
  - 已配置 CORS：`Access-Control-Allow-Origin: *`，`OPTIONS` 预检返回 204
- **前端 `.env`（本地文件，已 gitignore，不入库）**：
  ```env
  VITE_USE_REAL_API=true
  VITE_API_BASE_URL=http://127.0.0.1:8787/api/generate
  ```
  `VITE_USE_REAL_API=true` 关闭离线模拟，优先调用真实 Worker。
- **启动方式**（两个终端）：
  ```bash
  # 后端
  cd worker && npx wrangler dev --port 8787 --ip 127.0.0.1
  # 前端（改了 .env 后需重启）
  npm run dev        # http://localhost:5173/
  ```
- **联调实测与已知限制**：
  - `/health` 200、参数校验 400、CORS 204 均正常。
  - 真实 `POST /api/generate` 在当前机器返回 500：本机网络无法访问 `generativelanguage.googleapis.com`（直连超时、环境代理 CONNECT 502），非代码/密钥问题；前端失败后会回退到内置回复（约 24 秒）。
  - 要拿到真实 AI 回复：在可访问 Google 的网络环境运行 `wrangler dev`，或 `cd worker && npx wrangler deploy` 部署到 Cloudflare 后，把 `.env` 的 `VITE_API_BASE_URL` 改为 `https://<name>.workers.dev/api/generate` 并重启前端。
  - 手机经局域网访问前端时，`127.0.0.1:8787` 指向手机自身；手机联调需把 `.env` 改成电脑局域网 IP，并让 Worker 监听 `0.0.0.0`。

---

## 5. 验证与版本

- `npx tsc --noEmit`：0 报错；`npm run build`：成功（`vite v6.4.6`，2233 modules，`dist/assets/index-B-2rBrD1.js` 247.76 kB / gzip 72.62 kB）。
- 服务端渲染（SSR）冒烟：初始 Onboarding 正常输出 HTML，无运行时崩溃。
- Git：`main` 分支本地仓库；`.gitignore` 排除 `node_modules/`、`dist/`、`.env`、`worker/.dev.vars`、`worker/.wrangler/` 等敏感/生成文件。
  - `9eaee88` — `v0.1.0-ui-final` — `chore: finalize Neo-Pop UI and 4-scene paywall`
  - `37be45d` — `v0.1.0-day4-complete` — `chore: complete Day 4 UI polish, App Store compliance, and worker API wiring`
