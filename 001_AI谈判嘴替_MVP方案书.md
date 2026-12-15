# Project 001：AI 截图“省钱谈判 & 高情商嘴替”极简 MVP 方案书

> **项目编号**：001
> **目标平台**：海外 iOS App Store（英语市场为主，北美/英澳优先）
> **开发方式**：单兵作战 · AI + No-code（推荐 FlutterFlow + 大模型视觉 API + RevenueCat）
> **核心准则**：100% 纯软件 · 零实体 · 零重运营 · 图片即时识别不存云端

---

## 一、 产品定位与核心卖点（千万别写成“法律工具”）

### 1. 安全的官方定位（规避 UPL 法律红线）
- **一句话定位**：Everyday Communication & Negotiation Coach for awkward, costly conversations（帮怕冲突、不想吃哑巴亏的人，在砍房租、要退款、拒加班等高压沟通里，一键写出得体又硬气的回复）。
- **核心情绪钩子**：*Save money without the confrontation anxiety.*（不用硬着头皮吵架，也能把钱省回来 / 把权益谈下来。）
- **红线提醒**：应用名称、副标题、商店截图和文案里**严禁出现 `AI Lawyer`、`Legal Advice`、`Sue` 等字眼**，统一用 `Reply Coach`、`Negotiation Script`、`Calm Counter`、`Dispute Helper` 等表达。

### 2. 聚焦 4 个最容易让老外掏钱的刚需场景
1. **房租谈判（Rent & Landlord）**：房东要涨租、押金被克扣、设施坏了不修。
2. **退款与账单申诉（Refund & Billing Dispute）**：健身房/SaaS 乱扣费、酒店/航司退改赔付、网购售后扯皮。
3. **二手交易砍价与防鸽（Marketplace & Pricing）**：Facebook Marketplace / Depop 砍价、拒绝离谱低价。
4. **职场与社交立边界（Work & Polite "No"）**：拒绝无偿加班甩锅、温和催朋友还钱、要求合理补偿。

---

## 二、 极简 MVP 页面流（一共只要 5 个页面，严控范围）

> **设计原则**：借鉴你擅长的高级法式极简审美，**不强制注册登录**（打开就能直接体验，苹果审核最喜欢！），UI 干净、克制、有质感。

### 页面 1：极简引导页（Onboarding，1~2 屏即可）
- **内容**：
  - 1 句直击痛点的欢迎语 + 3 个核心场景图标展示；
  - **显眼的一行隐私承诺**：*"Screenshots are analyzed in real-time and never stored on our servers."*（截图仅实时分析，绝不存服务器）；
  - 引导用户选一个最常头疼的场景（用于默认高亮首页场景，增强原生定制感）。

### 页面 2：首页工作台（Home — 核心交互页）
- **顶部**：4 个横向场景标签（Rent / Refund / Work / Custom），点击即切换对应的 AI 提示词侧重点。
- **中部输入区**：
  - **大按钮**：`Upload Screenshot`（从相册选聊天/邮件/账单截图，前端自动压缩后转 Base64）；
  - **备选输入**：`Or paste their message`（支持直接粘贴对方文字，照顾没截图的情况）；
  - **截图界面下方固定隐私小字**：*"Photos are processed in real-time and never saved."*
- **控制区**：
  - **语气强度滑块（Tone Slider）**：`1. Warm & Polite（礼貌温和）` ↔ `2. Calm & Firm（冷静坚定，默认推荐）` ↔ `3. Extra Assertive（强势有理）`。
- **底部主按钮**：`Generate 3 Replies`（剩余免费次数提示，如 `2 free tries left`）。

### 页面 3：回复结果页（Results — Aha Moment 发生地）
- 一次性生成 **3 张不同策略的英文回复卡片**，例如：
  - **Option A（The Bridge Builder）**：先礼后兵，适合还想维持关系的房东/同事；
  - **Option B（The Clear Boundary）**：不卑不亢、有理有据，直接给解决方案（最常用）；
  - **Option C（The Short Walk-Away）**：简短有力、表明底线，适合难缠客服或二手低价买家。
- **每张卡片必须自带 3 个按钮**：
  1. `Copy`（一键复制到剪贴板，弹出轻震动反馈）；
  2. `Save`（收藏到手机**本地**话术库）；
  3. **`🚩 Report`**（右上角/右下角小图标，点击可反馈不当内容，**苹果审核 1.2 必查**）。
- **页面下方加 1 个实用高留存功能**：
  - **`They replied? Follow up →`（追问接招按钮）**：用户把对方新回复再粘进来或截图，AI 接着往下接招，直接拉开和单次生成网页的差距！
- **页面最底部固定一行灰色小字（法律免责，不可删）**：
  - *"For communication reference only. Not legal or financial advice."*

### 页面 4：本地话术收藏夹（Saved Scripts — 补足原生工具厚度）
- 用户点击 `Save` 的话术全部存在手机本地（App State / Local Storage），**零云数据库成本**。
- 可按“房租 / 退款 / 职场”简单筛选，方便日后直接点开复制复用，彻底打消苹果“功能太单薄”的 4.2 拒审风险。

### 页面 5：订阅付费墙（Paywall）与设置页（Settings）
- **Paywall（RevenueCat 驱动）**：
  - 展示省钱对比心理锚点（比如 *"One successful negotiation saves you \$100+ — get unlimited replies for less than a coffee."*）；
  - 方案 1（主打默认选中）：**\$2.99 / 周**（可测试带 3 天免费试用或直接周付）；
  - 方案 2（高性价比锚点）：**\$25.99 / 年**（标注 Save 80%）；
  - **底部必须有 `Restore Purchases`（恢复购买）、`Privacy Policy`、`Terms of Use` 链接**（苹果审核硬性要求）。
- **Settings 设置页**：放 Privacy Policy 链接、Terms 链接、联系邮箱（如一个 Gmail）、Restore Purchases。

---

## 三、 No-code（FlutterFlow）单兵技术落地路径

1. **为什么这套架构最适合“电脑小白”？**
   - **不需要自己搭后端服务器，也不需要建复杂数据库**！所有收藏和历史记录全放客户端本地状态（Local State），截图上传直接客户端压缩后走 API Call 发给大模型（如 Gemini / OpenAI 视觉接口），拿到 JSON 结果直接渲染在页面上。
2. **核心组件对应表（FlutterFlow 内置就能拖）**：
   - 选截图 + 压缩：`Upload Media (Local File)` + 开启图片压缩参数（限制最大宽高如 1080px、压缩质量 70%，防止大图超时和浪费 Token）；
   - 场景切换：`ChoiceChips`；
   - 语气滑块：`Slider`；
   - 调 AI 接口：`API Call`（注意：正式上线时，为了不在前端代码里明文暴露 AI API Key，建议通过极简无服务器中转如 FlutterFlow 内置 Cloud Functions / Cloudflare Workers 转发一下）；
   - 订阅收款：`RevenueCat` 官方集成（FlutterFlow 原生支持）；
   - 震动反馈：`Haptic Feedback` Action（复制成功时震一下，原生手感立刻提升）。
3. **硬件与账号分阶段准备（替 8 年联想老笔记本省钱省精力版）**：
   - **第 1 阶段（0 额外花费，直接用现有联想老笔记本）**：FlutterFlow、AI 接口调试全在**浏览器网页端**运行（8 年联想老本优先用 **Microsoft Edge 并开启效率模式/标签页休眠**，比 Chrome 更省内存），无需买 Mac、也**先不用急着交 \$99/年开 Apple Developer 账号**！先把程序发布成手机浏览器可访问的 Web 测试版（用手机扫码真机测试，千万别在老笔记本上装本地手机模拟器，会非常卡顿），甚至直接拿这个测试版录屏发 TikTok 测试视频反馈。
   - **第 2 阶段（原型跑通、准备上架前 2~3 周再投入）**：
     - **合规注册开发者账号（防封号红线）**：**必须使用与本人真实身份证件一致的实名 Apple ID**（直接用中国大陆真实身份证 + 人脸核验 + 支持外币的双币信用卡注册即可，\$99/年，约 688 元人民币）；**切勿用虚构资料注册的外区 Apple ID 升级开发者账号**，否则实名核验不符极易封号。中国大陆个人开发者账号完全可以面向欧美全球上架英文应用；
     - **没 Mac 怎么打 iOS 包**：优先使用 **FlutterFlow 官方云端部署（一键对接 App Store Connect API）** 或 **Codemagic 云打包**；若必须用到 macOS 界面调配置，再按天/按小时租用云端 Mac，前期完全不用花几千块专门买一台新 Mac！
     - **隐私政策与条款网页**：用 Notion / Carrd / GitHub Pages 免费建一个干净网页放英文 Privacy Policy 和 Terms，专门给苹果审核员点开看。

---

## 四、 苹果 App Store 提审前必查“生死清单”

提审前逐条打勾，全部通过再点 Submit：

- [ ] **无法律建议越界**：标题、副标题、关键词、截图、AI System Prompt 里均不含 `lawyer / legal advice`，且结果页底部有免责小字。
- [ ] **隐私声明（5.1.1）**：选图区明确写“截图仅实时处理不存服务器”，Privacy Policy 里写明使用第三方大模型接口且不将用户截图用于模型训练。
- [ ] **AI 内容举报机制（1.2）**：每条生成的回复卡片都有可点击的 `🚩 Report` 按钮，点击后弹出确认提示并记录/屏蔽该条输出；AI Prompt 里严禁生成恐吓、辱骂、违法威胁内容。
- [ ] **最低功能厚度（4.2）**：已包含 4 个场景预设、语气滑块、本地收藏夹、追问接招功能及复制震动反馈，不是单一文本框。
- [ ] **内购与恢复购买（3.1.1）**：全部通过 Apple IAP（RevenueCat）扣款，付费墙和设置页均有清晰的 `Restore Purchases` 按钮、订阅续费说明及条款链接。
- [ ] **零强制登录**：打开 APP 不用注册账号就能免费试用 2 次，降低用户流失也大幅提升苹果过审率。

---

## 五、 首批 5 条“不露脸”TikTok / Reels 测试脚本思路

> 遵循**低体力获客原则**：全程不用真人出镜！只需 **手机录屏 + 英文大字标题 + 热门轻节奏 BGM**（每周花 1~2 小时批量做出 5 条即可测试）：

1. **脚本 1（房租涨价反杀 —— 最强省钱钩子）**
   - 开头 2 秒大字：*"My landlord tried to raise my rent by \$200/mo. I froze until I tried this..."*
   - 中间 5 秒：录屏把一张英文涨租短信截图丢进 APP，滑块拉到 `Calm & Firm`，点生成。
   - 结尾 3 秒：展示生成的高情商不卑不亢回复 + 模拟结果：*"Saved \$2,400/year without a single phone call."*
2. **脚本 2（客服拒绝退款反杀）**
   - 开头：*"Airline / Gym refused my \$150 refund. Here's the exact reply that got my money back."*
   - 录屏演示上传客服扯皮邮件 → 生成强硬但礼貌的回复。
3. **脚本 3（职场礼貌拒绝周末加班/甩锅）**
   - 开头：*"How to say NO to your boss on Friday at 5:30 PM without sounding rude."*
   - 对比 3 个档位（Polite vs Calm & Firm vs Short）的语气差别，让评论区讨论选哪条。
4. **脚本 4（二手平台低价砍价反怼）**
   - 开头：*"When someone offers \$20 for your \$100 item on Marketplace..."*
   - 用幽默又不失体面的回复化解尴尬，趣味性强、极易引发转发。
5. **脚本 5（社恐人真实心理共鸣）**
   - 开头：*"POV: You spent 40 minutes staring at a text message because you hate confrontation."*
   - 展示 5 秒钟上传截图直接拿走 3 个完美回复的爽感，评论区自然引导主页下载。
