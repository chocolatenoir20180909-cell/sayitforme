# SayItForMe — Day 7 前半段总结（2026-12-17）

> 主题：部署前端至 Cloudflare Pages，并补齐 iPhone Safari / 主屏幕 PWA 全屏安全区适配。
> 线上前端：**https://sayitforme.pages.dev**
> 本次部署：`38843bc8-d73e-4c16-9ae0-abb538dcf909`（Production / main，https://38843bc8.sayitforme.pages.dev）
> 代码基线：`0fc8d6f`（本次部署后已提交本文件及安全区改动）

---

## 1. iPhone 全屏与安全区适配

### 1.1 PWA / Safari meta（`index.html`、`privacy.html`、`terms.html`）
- `viewport-fit=cover`：三个页面均已保留/确认，允许内容延伸到刘海与底部安全区。
- 新增 `apple-mobile-web-app-capable="yes"` 与 `mobile-web-app-capable="yes"`：支持“添加到主屏幕”后以独立全屏模式启动。
- 新增 `apple-mobile-web-app-status-bar-style="black-translucent"`：全屏模式下状态栏透明，由页面安全区留白避让灵动岛/刘海。
- `index.html` 另加 `apple-mobile-web-app-title="SayItForMe"` 与 `format-detection="telephone=no"`。

### 1.2 `env(safe-area-inset-*)` 留白补齐
| 位置 | 处理 |
|---|---|
| `src/App.tsx` 主容器 | 已有 `paddingTop: calc(env(safe-area-inset-top) + 12px)`、`paddingBottom: calc(env(safe-area-inset-bottom) + 20px)`，保留。 |
| `src/App.tsx` Toast | `bottom` 改为 `calc(env(safe-area-inset-bottom) + 24px)`，避免悬浮提示被底部小黑条遮挡。 |
| `src/components/Onboarding.tsx` | 全屏引导页根容器增加上下安全区 padding（`inset-top + 16px` / `inset-bottom + 16px`），Skip 按钮与底部 Get Started 按钮不再被遮挡。 |
| `src/components/PaywallModal.tsx` | 底部抽屉面板增加 `paddingBottom: calc(env(safe-area-inset-bottom) + 24px)`，底部订阅按钮不贴小黑条。 |
| `src/components/SettingsDrawer.tsx` | 头部已有 `paddingTop: calc(env(safe-area-inset-top) + 14px)`；滚动内容底部新增 `paddingBottom: calc(env(safe-area-inset-bottom) + 16px)`。 |
| `privacy.html` / `terms.html` | `.wrap` 上下左右改为 `env(safe-area-inset-*)` + `max()` 组合留白。 |

---

## 2. 构建产物核对

- `node scripts/day6-verify.mjs` → **20/20 PASS**（回归无破坏）。
- `npm run build`（`tsc && vite build`）→ **0 报错 0 警告**。
- `dist/` 产物：
  - `dist/index.html`（1,253 bytes）
  - `dist/privacy.html`（11,267 bytes）
  - `dist/terms.html`（12,196 bytes）
  - `dist/assets/main-B5_sXJVP.css`（26.36 kB，gzip 5.69 kB）
  - `dist/assets/main-Djud-pVU.js`（241.73 kB，gzip 70.02 kB）
- 生产接口核对：线上 JS 中仅存在 `https://sayitforme-worker.sayitforme.workers.dev/api/generate`；`dist/` 中无 `localhost / 127.0.0.1`。
- 产物 HTML 中已包含 `viewport-fit=cover`、`apple-mobile-web-app-capable` 与 `safe-area-inset-*`。

---

## 3. Cloudflare Pages 部署与线上验证

- 首次创建 Pages 项目：`wrangler pages project create sayitforme --production-branch main`（此前无同名项目）。
- 部署：`wrangler pages deploy dist --project-name sayitforme --branch main --commit-dirty=true` → 上传 5 个文件，部署成功。
- 最终生产链接：**https://sayitforme.pages.dev**

| 访问地址 | 结果 |
|---|---|
| `https://sayitforme.pages.dev/` | HTTP 200，`<title>SayItForMe - AI Communication & Negotiation Coach</title>`，含 PWA/安全区 meta |
| `https://sayitforme.pages.dev/privacy.html` | 308 → `https://sayitforme.pages.dev/privacy` → HTTP 200，标题 `SayItForMe — Privacy Policy`（Pages 自动 clean URL） |
| `https://sayitforme.pages.dev/terms.html` | 308 → `https://sayitforme.pages.dev/terms` → HTTP 200，标题 `SayItForMe — Terms of Use (EULA)`（首次请求遇一次 522 边缘抖动，重试后 200） |
| `https://sayitforme.pages.dev/assets/main-Djud-pVU.js` | HTTP 200，内含生产 Worker 地址与安全区样式 |

> 说明：Cloudflare Pages 默认启用 clean URL，访问 `/privacy.html`、`/terms.html` 会自动 308 到 `/privacy`、`/terms`，原 `.html` 链接仍可正常打开。

---

## 4. 待后续（Day 7 后半段）
- 真机 iPhone Safari / 添加到主屏幕后的全屏视觉检查（灵动岛、底部 Home Indicator 实测截图）。
- 剩余 Day 7 验收项待执行。
