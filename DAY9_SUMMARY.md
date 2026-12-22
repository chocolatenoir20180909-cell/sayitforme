# SayItForMe — Day 9 全天工作总结（2026-12-19）

> 主题：从零接入 Capacitor + RevenueCat，完成 iOS 内购订阅/恢复桥接层，写入真实 iOS 公钥，初始化 iOS 原生 Xcode 工程，清理全部试用文案并同步条款，最后推送 GitHub 归档。
> 本文件替代上半场的 `DAY9_FIRST_HALF_SUMMARY.md`（旧文件已删除，内容已全部并入本文）。
> 全天 3 次本地提交，均已 push 到 `https://github.com/chocolatenoir20180909-cell/sayitforme.git` 的 `main` 分支。

---

## 1. 全天最终交付状态

| 项目 | 结果 |
|---|---|
| 依赖 | `@capacitor/core@^9.2.0`、`@capacitor/ios@^9.2.0`、`@capacitor/cli@^9.2.0`（dev）、`@revenuecat/purchases-capacitor@^15.4.0`（peer 要求 `@capacitor/core >= 8`，版本匹配） |
| 新增文件 | `.env.example`、`capacitor.config.ts`、`src/services/purchases.ts`、`ios/` 原生工程（20 个文件）、本总结 |
| 主要修改 | `src/config.ts`、`src/vite-env.d.ts`、`src/services/purchases.ts`、`src/App.tsx`、`src/components/PaywallModal.tsx`、`src/components/SettingsDrawer.tsx`、`src/services/api.ts`、`terms.html`、`.gitignore`、`ios/.gitignore`、`package.json`、`package-lock.json` |
| 本地提交 | `b0de805` → `832a3e5` → `b2a0f6f`（共 3 个） |
| 远程仓库 | `origin = https://github.com/chocolatenoir20180909-cell/sayitforme.git`，`main` 已跟踪 `origin/main`，远程 HEAD = `b2a0f6f6e5cb8c49bdd6ce75c4c37ee9f21afc0c` |
| 构建 | `npm run build` 0 报错；最终主包 `main-DrBSYTdR.js` / `main-CdshaNs9.css`，RevenueCat 拆为独立异步 chunk |
| iOS 同步 | `npx cap sync ios` 成功，RevenueCat 插件 `PurchasesPlugin` 已登记进 `packageClassList` |
| 回归脚本 | `node scripts/day6-verify.mjs` → **20/20 PASS** |
| 敏感词扫描 | 应用范围（源码、页面、配置、`scripts/`、`dist/`）5 个禁用英文词根 **0 命中** |
| 用户可见文案 `trial` | 源码 / 页面 / 条款 / `dist` / iOS public **0 命中**（剩余命中仅为 SDK 内部标识、历史文档与第三方技能数据，见 §6） |
| Web 端冒烟 | 无头 Edge 375×812 全流程通过；320 / 375 / 390 无横向溢出；页面异常 0、控制台报错 0 |
| 线上部署 | **未重新部署**。Cloudflare Pages 生产仍是 `be61acb` 对应的 `main-CT_WG_L_.js`；Worker 未改动 |
| 密钥安全 | `.env` 从未被 Git 跟踪；`.p8` / `.p12` / `.mobileprovision` 已加入 `.gitignore`；远程文件树 161 个 blob 中敏感路径 0 命中 |

---

## 2. 全天时间线与 3 次提交

| 阶段 | 工作内容 | 提交 | 是否推送 |
|---|---|---|---|
| 上半场 | 接入 Capacitor + RevenueCat SDK 桥接层，Web 端优雅降级 | `b0de805` `feat(day9): integrate RevenueCat Capacitor SDK bridge and web fallback` | 当时仅本地，随后随 `832a3e5` 一起推上 |
| 后半场① | 写入真实 iOS 公钥、改变量名、清理付费墙试用文案、安装 iOS 平台并生成 `ios/` 工程 | 并入 `832a3e5` | — |
| 后半场② | 同步清理 `terms.html` 试用文案、补敏感文件忽略规则、重新构建同步 | `832a3e5` `feat(day9): wire iOS RevenueCat key, add Capacitor iOS project and align direct-subscription copy`（30 文件，+1770/-26） | 是（修正仓库地址后首次 push 成功） |
| 收尾体检 | 全项目扫描 `trial`，清理最后 2 处用户文案并再推 | `b2a0f6f` `fix(day9): remove remaining trial wording from reset notice and API error copy`（2 文件，+3/-3） | 是 |

---

## 3. 上半场：Capacitor + RevenueCat 桥接层

### 3.1 硬约束
1. **零云数据库**：Pro 状态只来自 RevenueCat SDK 本地缓存 + 实时状态同步，不新增账号系统或服务端数据库。
2. **Web 端必须正常**：`https://sayitforme.pages.dev` 任何原生调用都要提前拦截，不能白屏或抛未捕获异常。
3. **敏感词红线**：源码、注释、文档不出现 5 个禁用英文词根。
4. **商业参数**：月度 `$7.99/月`（`sayitforme_pro_monthly`），年度 `$39.99/年`（`sayitforme_pro_yearly`），权益 ID `pro`。

### 3.2 环境变量与 `src/config.ts`
- 新建 `.env.example`：`VITE_USE_REAL_API=true`、`VITE_API_BASE_URL=...`、`VITE_REVENUECAT_IOS_KEY=appl_placeholder_key`（后半场由 `VITE_REVENUECAT_APPLE_KEY` 改名）。
- `src/vite-env.d.ts` 增加 `ImportMetaEnv` 类型声明。
- `src/config.ts` 新增常量：

| 常量 | 值 |
|---|---|
| `REVENUECAT_IOS_API_KEY` | 读 `VITE_REVENUECAT_IOS_KEY`，未设置回退 `appl_placeholder_key` |
| `PRO_ENTITLEMENT_ID` | `'pro'` |
| `PRO_PRODUCT_IDS.monthly` / `.yearly` | `sayitforme_pro_monthly` / `sayitforme_pro_yearly` |
| `PRO_FALLBACK_PRICES.monthly` | `{ priceString: '$7.99', perMonthString: '$7.99' }` |
| `PRO_FALLBACK_PRICES.yearly` | `{ priceString: '$39.99', perMonthString: '$3.33' }` |

### 3.3 `src/services/purchases.ts`（约 603 行新增）
| 方法 | 行为 |
|---|---|
| `initPurchases()` | 仅 `Capacitor.isNativePlatform() && getPlatform() === 'ios'` 时动态 `import('@revenuecat/purchases-capacitor')`，`Purchases.configure({ apiKey })` 并挂 `addCustomerInfoUpdateListener` 实时同步；Web 端静默返回 `false`，不加载 chunk。内部 Promise 缓存，重复调用幂等。 |
| `checkProStatus()` | 读 `customerInfo.entitlements.active['pro']`，写全局 Pro store 并返回布尔值；Web 端返回本地缓存；原生失败保留缓存，不抛异常。 |
| `getOfferings()` | 优先按 Product ID 匹配，找不到按 `packageType`（`ANNUAL` / `MONTHLY`）兜底；Web、未配置、失败或套餐不全时逐项回退本地兜底价，返回 `{ monthly, yearly, source }`。 |
| `purchasePackage(planType: 'monthly' \| 'yearly')` | Web 端本地预览模拟（450ms → 解锁，`status: 'preview'`）；iOS 端 `Purchases.purchasePackage({ aPackage })`。取消（`userCancelled` 或错误码 `'1'`）静默返回 `cancelled`；成功立即 `applyProStatus(true)`，权益延迟再查一次。常见错误码（网络 `10`/`35`、待确认 `20`、设备限制 `3`、商品不可用 `2`/`5`/`32`、已订阅 `6`、未初始化 `23`）翻译为友好英文。 |
| `restorePurchases()` | iOS 调 `Purchases.restorePurchases()`，返回 `{ status, message }`：成功 `restored` + `Pro access restored!`；无记录 `none` + `No active subscription found.`；失败 `error` 可重试。Web 端按本地 Pro 状态镜像。 |

- 所有公开方法返回结果对象、不 reject；`purchaseInFlight` / `restoreInFlight` 防重复发起；`seedProStatus()` 用 App 已持久化的 `isSubscribed` 做首屏初始值；`subscribeProStatus()` 通知 App 更新 `user.isSubscribed`；`localStorage` 键 `sayitforme_pro_status`（`1`/`0`）。
- iOS 原生壳若仍是占位 key，购买返回 `unavailable` 友好提示，**不会**降级成免费解锁；只有 Web 浏览器预览才走本地模拟解锁。

---

## 4. 后半场：真实公钥、付费墙文案与 iOS 原生工程

### 4.1 `.env` 与真实公钥
- 本地 `.env` 写入真实 `appl_` 公钥，变量名统一为 `VITE_REVENUECAT_IOS_KEY`；`.env.example` 保留 `appl_placeholder_key`。旧变量名 `VITE_REVENUECAT_APPLE_KEY` 全库 0 残留。
- 同步改 `src/vite-env.d.ts`、`src/config.ts`（常量改为 `REVENUECAT_IOS_API_KEY`）、`src/services/purchases.ts` 读取处。
- 已核对 `dist` 与 `ios/App/App/public` 的构建产物包含真实公钥、无占位符；`.env` 被 `.gitignore` 第 8 行排除，不会进提交。

### 4.2 `PaywallModal.tsx` 直接订阅文案（4 处）
| 位置 | 原文案 | 最终文案 |
|---|---|---|
| 副标题 | `...unlock unlimited access with a 3-day free trial.` | `...unlock unlimited access with SayItForMe Pro.` |
| 年付副文案 | `3-Day Free Trial · Just $3.33/mo` | `Just $3.33/mo · billed annually` |
| 年付按钮 | `Start 3-Day Free Trial` | `Subscribe Now`（月付保持 `Unlock Pro Access Now`） |
| 底部小字 | 含 `...free trial is forfeited...` | 删除该句，保留扣款 / 自动续费 / 24h 取消 / App Store 管理说明 |

### 4.3 Capacitor 配置与依赖
- 新增 `@capacitor/ios@^9.2.0`、`@capacitor/cli@^9.2.0`（devDependency）。
- 新建 `capacitor.config.ts`：`appId: 'com.sayitforme.app'`（暂定，需与 App Store Connect 的 Bundle ID 核对）、`appName: 'SayItForMe'`、`webDir: 'dist'`、`ios.contentInset: 'automatic'`。

### 4.4 Windows 环境两个坑及处理
1. **Node 版本**：终端默认 Node v22（WorkBuddy 自带），Capacitor CLI 9 要求 Node ≥ 24 直接拦下。改用系统 `C:/Program Files/nodejs/node.exe`（v26.15.0）执行。
2. **符号链接 EPERM**：Capacitor 9 通过 `CapApp-SPM/symlinks/capacitor-ios` 符号链接挂载 `@capacitor/ios`，Windows 非管理员且未开开发者模式时创建目录符号链接被拒。在本地 `node_modules/@capacitor/cli/dist/util/capacitor-package.js` 打补丁：链接比较改绝对路径，`symlink(...,'dir')` 失败时 win32 回退 `junction`（目录联接）。补丁后 `npx cap sync ios` 成功。
   - 注意：补丁位于 `node_modules`，以后 `npm install` 会重置；macOS 上不需要该补丁（可直接 `npx cap sync ios`），或开启 Windows 开发者模式/管理员终端。

### 4.5 生成的 iOS 工程
- `ios/App/App.xcodeproj`、`ios/App/App/`（`App.swift`、`AppDelegate.swift`、`SceneDelegate.swift`、`CapacitorView.swift`、`Info.plist`、`Assets.xcassets`、`Base.lproj/LaunchScreen.storyboard`）。
- `ios/App/CapApp-SPM/Package.swift`：链接本地 `capacitor-ios` 与 `../../../node_modules/@revenuecat/purchases-capacitor`。
- `ios/App/App/capacitor.config.json` 已登记 `packageClassList: ["PurchasesPlugin"]`（该文件被 `ios/.gitignore` 忽略，由 `cap sync` 生成）。
- `ios/App/App/public/` 已拷入最新 `dist`（同样被忽略、不入库）。

---

## 5. 条款清理、忽略规则与 GitHub 存档

### 5.1 `terms.html` 同步去试用文案
- §4 年付副文案：`3-day free trial where available · just $3.33/mo` → `Just $3.33/mo · billed annually`。
- 删除整条试用作废 `<li>`（`If a free trial is offered, any unused portion is forfeited...`）。
- `terms.html`、`dist/terms.html`、`ios/App/App/public/terms.html` 三份文件中 `trial` / `3-day` 均 0 命中。

### 5.2 敏感文件忽略规则
- 根 `.gitignore` 追加 `*.p8`、`*.p12`、`*.mobileprovision`（`# signing keys & provisioning files (never commit)`）。
- `ios/.gitignore` 追加 `App/CapApp-SPM/symlinks`（Windows 上 junction 会被 Git 当真实目录，不忽略会把整个 `@capacitor/ios` 源码误提交）。
- `App/App/public`、`capacitor.config.json` 原本已被 `ios/.gitignore` 忽略。

### 5.3 提交 `832a3e5`（30 个文件）
- 根目录：`.env.example`、`.gitignore`、`capacitor.config.ts`、`package.json`、`package-lock.json`、`terms.html`。
- 源码：`src/components/PaywallModal.tsx`、`src/config.ts`、`src/services/purchases.ts`、`src/vite-env.d.ts`。
- `ios/`：`.gitignore`、`.xcodeproj/project.pbxproj`、`project.xcworkspace/xcshareddata/IDEWorkspaceChecks.plist`、`App.swift`、`AppDelegate.swift`、`SceneDelegate.swift`、`CapacitorView.swift`、`Info.plist`、`Assets.xcassets`（AppIcon / Splash / Contents）、`Base.lproj/LaunchScreen.storyboard`、`CapApp-SPM/.gitignore`、`Package.swift`、`README.md`、`Sources/CapApp-SPM/CapApp-SPM.swift`。
- 已核对：暂存区与提交中不含 `.env`、`.p8`/`.p12`/`.mobileprovision`、`symlinks`、`App/App/public`、`capacitor.config.json`，也不含真实公钥字符串。

### 5.4 GitHub 推送过程
- 首次提供的 `https://github.com/huxiaohong86/sayitforme.git` 不可用：用户页与仓库页均 404，GitHub API 也 404（同期测试其他账号 API 200，网络正常），且本机无 GitHub 凭据，`git ls-remote` / `push --dry-run` 卡在认证直至超时。
- 用户更正为 `https://github.com/chocolatenoir20180909-cell/sayitforme.git`（初始为空仓库）后，`git remote set-url origin ...` → `git push -u origin main` 成功，远程 `main` 指向 `832a3e54d2ee047bf9ad61c65f55bae707935346`。
- 远程递归文件树核对 161 个 blob，敏感路径（`.env`、`.p8`、`.p12`、`mobileprovision`、`CapApp-SPM/symlinks`、`App/App/public`）命中 0。`main` 已设为跟踪 `origin/main`。

---

## 6. 收尾体检：全局 `trial` 扫描与最后清理

- 全项目（排除 `node_modules`、`.git`、`symlinks`）不区分大小写扫描 `trial`，按来源分类：
  - 用户可见文案残留 **2 处**，已修：

| 文件 | 原文案 | 改为 |
|---|---|---|
| `src/components/SettingsDrawer.tsx` | `Your free trial count will remain unchanged.` | `Your complimentary generation count will remain unchanged.` |
| `src/services/api.ts` | `...no free trial credit was used.` | `...no complimentary generation was used.` |

- 修复后 `npm run build` 0 报错（主包 `main-DrBSYTdR.js`）、`npx cap sync ios` 成功；源码 / 页面 / 条款 / `dist` / iOS public 的用户文案 `trial` 0 命中；day6 回归 20/20；敏感词扫描 0。
- 仍会命中的非文案位置（无需清理）：
  1. RevenueCat SDK 内部标识：`FREE_TRIAL` 枚举、`checkTrialOrIntroductoryPriceEligibility` 方法名，位于 vendor chunk `esm-*.js` / `web-*.js`。
  2. 历史总结文档（`DAY4` / `DAY6` / `DAY8` / `DAY9_*.md`）对旧文案的记录。
  3. `.agents/` 第三方技能库数据（如字体名 `Questrial`、模板词）。
  4. `.workbuddy/memory/` 本地工作日志。
- 提交 `b2a0f6f` 并 push 成功，远程 `main` 更新为 `b2a0f6f6e5cb8c49bdd6ce75c4c37ee9f21afc0c`。

---

## 7. 最终配置与代码要点速查

### 7.1 环境变量（`.env` 本地，不入库）
```
VITE_USE_REAL_API=true
VITE_API_BASE_URL=https://sayitforme-worker.sayitforme.workers.dev/api/generate
VITE_REVENUECAT_IOS_KEY=<真实 appl_ 公钥，仅本地>
```
`.env.example` 同结构，最后一行为 `appl_placeholder_key`。

### 7.2 依赖版本
- 运行时：`@capacitor/core ^9.2.0`、`@capacitor/ios ^9.2.0`、`@revenuecat/purchases-capacitor ^15.4.0`、`lucide-react ^1.16.0`、`react ^18.3.1`、`react-dom ^18.3.1`。
- 开发：`@capacitor/cli ^9.2.0`、`typescript ~5.6.2`、`vite ^6.0.3` 等。

### 7.3 数据键与文案
- `localStorage`：`sayitforme_pro_status`（`1`/`0`）、`sayitforme_user_state.isSubscribed`。
- 恢复结果文案：`Pro access restored!` / `No active subscription found.` / 失败可重试提示 / Web 预览购买 toast `Web preview: Pro unlocked locally for this browser. Real subscriptions run in the iOS app.`。
- 购买成功 toast（原生）：`Pro unlocked — unlimited tactics and follow-ups.`。

---

## 8. 验证汇总

| 验证项 | 结果 |
|---|---|
| `npm run build`（多次，最终一次在 `b2a0f6f` 前） | 0 报错 |
| `node scripts/day6-verify.mjs` | 20/20 PASS |
| 应用范围敏感词扫描（含 `dist`、`capacitor.config.ts`） | 0 命中 |
| 用户可见文案 `trial` 扫描 | 0 命中 |
| `npx cap sync ios` | 成功，RevenueCat 插件已识别 |
| Web 端无头 Edge 375×812 全流程 | 打开付费墙 → 价格 `$39.99/yr`、`$7.99/mo`、`$3.33/mo` → 恢复无记录提示 → 切 Monthly CTA 变 `Unlock Pro Access Now` → 购买中全部按钮锁定 → 约 550ms 解锁并弹预览 toast → 刷新仍为 PRO → Settings 恢复显示 `Pro access restored!` |
| 窄屏 320 / 375 / 390 | 弹窗 `scrollWidth == clientWidth`，无横向溢出 |
| 页面异常 / 控制台错误 | 0 / 0 |
| 远程敏感文件路径 | 0 命中（161 blob） |

---

## 9. 未完成事项与下一步

1. **在 macOS 上编译 iOS 工程**：用 Xcode 打开 `ios/App/App.xcworkspace`，配置 Team 签名、App 内购能力，编译/归档到真机（Windows 无法编译，也无法跑 StoreKit）。
2. **核对 Bundle ID**：`capacitor.config.ts` 中 `com.sayitforme.app` 为暂定值，需与 App Store Connect 已注册的 Bundle ID 一致，否则改完重新 `npx cap sync ios`。
3. **RevenueCat 后台配置**：创建 `pro` 权益，关联 `sayitforme_pro_monthly` / `sayitforme_pro_yearly`，并与 App Store Connect 的两个自动续费商品一致；确认后台没有配置试用 offer（与当前直接订阅文案一致）。
4. **真机验证**：沙盒账号测试购买成功、用户取消、恢复购买、断网、重复购买等场景。
5. **重新部署前端**：Day 9 的代码尚未部署到 Cloudflare Pages，线上仍为 `be61acb` 对应版本；需你确认后再按既有流程 `npm run build` + `wrangler pages deploy`。
6. **CLI 补丁提醒**：Windows 本地 `node_modules` 里的 junction 回退补丁在 `npm install` 后失效，重新 `cap sync ios` 若再报 EPERM，重打补丁、开开发者模式或换 macOS 执行。
7. **未提交的历史文档**：`DAY7_SUMMARY.md`（既有改动）、`DAY8_SUMMARY.md`、`DAY8_SUMMARY_2026-12-19.md`、`DAY9_SUMMARY.md`（本文件）仍在工作区未入库，按惯例保存本地，待你决定是否归档提交。

---

## 10. 常用自检命令

```bash
npm run build                       # TypeScript 检查 + Vite 生产构建
node scripts/day6-verify.mjs        # 应 20/20 PASS
cd worker && npx tsc --noEmit       # Worker 类型检查（本次未改动 Worker）

# 敏感词自检：按项目记忆记录的 5 个禁用英文词根扫描应用范围，应 0 命中
# 用户文案 trial 自检：
grep -rniI "trial" src index.html privacy.html terms.html public worker/src scripts \
  vite.config.ts tailwind.config.js capacitor.config.ts | wc -l    # 应为 0
# 若需在 Windows 跑 Capacitor CLI，需使用系统 Node 24+（C:/Program Files/nodejs/node.exe）
```
