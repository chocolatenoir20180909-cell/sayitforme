# SayItForMe — Day 6 收尾总结（2026-12-17）

> 主题：前后端全流程串联与异常防呆。严格限定在边界校验、错误提示与"失败绝不扣免费次数"，未新增任何产品功能。
> 代码提交：`fbd7415`；线上 Worker Version ID：`5080c391-8441-406b-bf18-9ce811184396`。
> 自动化验证脚本：`scripts/day6-verify.mjs`（`node scripts/day6-verify.mjs` → **20/20 通过**）。

---

## 1. 本轮改动文件

| 文件 | 改动 |
|---|---|
| `src/utils/imageCompressor.ts` | 新增 `isSupportedImageFile()`（仅 JPG / PNG / WebP / HEIC，空 MIME 时按扩展名兜底）与统一 `IMAGE_ERRORS` 英文文案；`compressImage()` 对非图片、0 字节、读取失败、解码失败（`img.onerror`）、画布异常全部转为友好错误，不再抛出内部技术报错；压缩结果为空/非 JPEG 也拦截。 |
| `src/services/api.ts` | `REQUEST_TIMEOUT_MS` 30s → **35000ms**（初版 25000ms，后放宽作最长安全保险丝）；新增 `USER_MESSAGES` 统一文案；超时 / 断网 / 429 / 5xx / 损坏 JSON / 缺 options / 截图不可读 / 安全拦截全部细分映射；新增 `isValidReplyPayload()` 严格校验 summary + 3 个 A/B/C 选项（id 集合必须为 A,B,C 且 reply 非空）；支持后端 `UNREADABLE_IMAGE` / `LOW_CONFIDENCE` 错误码与 `lowConfidence: true` 标记。 |
| `src/types.ts` | 新增 `NoticeKind` / `InlineNotice` 类型，区分"本地校验提示"与"请求失败提示"。 |
| `src/App.tsx` | 提示状态改为 `InlineNotice`；`handleGenerate` / `handleFollowUp` 加同步 `inFlightRef` 防重复提交；成功后、扣次数前再次调用 `isValidReplyPayload(data)` 做计费前最后一道校验；失败分支只写提示、保留已输入文本 / 截图 / 当前轮次；追问失败卡新增 **Try Again** 按钮且保留原草稿；新增 `handleStartNewNegotiation` 统一清理状态；追问上传复用同一套图片校验。 |
| `src/components/Workbench.tsx` | 空提交在按钮上方显示 `Please paste a message or upload a screenshot first.`，重新输入或选到有效图片后自动清除；文件选择框 `accept` 收紧为四种格式；非法格式在启动压缩前直接拦截；压缩异常以提示卡展示；请求失败提示卡内新增 **Try Again** 按钮（草稿与图片不清空）；主按钮在请求 / 压缩期间禁用。 |
| `worker/src/prompts.ts` | System Prompt 新增「UNREADABLE SCREENSHOT (IMAGE ONLY)」规则：纯黑 / 极糊 / 无关风景照且无可用文字时，禁止编造场景，固定返回 `{"summary":"","options":[],"code":"UNREADABLE_IMAGE"}`；图片+文本时不受影响。 |
| `worker/src/index.ts` | 解析模型 JSON 后识别 `code === "UNREADABLE_IMAGE"`，返回 `422 + UNREADABLE_IMAGE`（不再误报成普通 `PARSE_ERROR`）。 |
| `scripts/day6-verify.mjs` | 新增可重复运行的验证脚本：用项目自带 esbuild 打包真实 `api.ts` / `imageCompressor.ts`，mock `fetch` / `navigator` / 计时器 / 图片解码器，并在源码层断言计费与合规红线。 |

---

## 2. 六种异常测试用例与验证结果

全部由 `node scripts/day6-verify.mjs` 自动执行（真实源码打包后跑，不是口头检查），**20/20 PASS**。

### ① 空输入（空提交拦截）
- **预期**：输入框为空 / 仅空格且无截图时，点击 Generate 不发任何网络请求；按钮上方显示 `Please paste a message or upload a screenshot first.`；重新输入或选图后提示消失。
- **验证**：
  - `generateResponse({ text: '   \n  ' })` 抛出 `ApiError(kind='empty')`，文案为 `Please paste a message or upload a screenshot first.`，`fetch` 调用次数 **0**。
  - `handleGenerate` 在调用 API 之前先判断 `!trimmed && !imageBase64`，只设置 `validation` 提示并 `return`；按钮不再是禁用态，保证空点也能看到提示。
  - 文本框 `onChange` 与有效选图成功回调都会调用 `onDismissNotice()` 清除提示。
- **结果**：PASS（单测 `empty input is blocked before the network (no request)`；UI 行为经源码断言）。

### ② 非图片文件 / 坏图（类型校验 + 压缩异常）
- **预期**：仅允许 `image/jpeg`、`image/png`、`image/webp`、`image/heic`；非图片直接提示 `Unsupported file format. Please upload a JPG, PNG, or WebP screenshot.`；0 字节或无法解码的图片提示重新选择清晰截图，绝不白屏。
- **验证**：
  - 类型白名单：`image/jpeg` / `image/png` / `image/webp` / `image/heic` / 空 MIME 的 `.HEIC` 全部通过；`image/gif`、`application/pdf`、`text/plain`、`image/svg+xml` 全部拒绝；`compressImage(txt)` 抛出 `IMAGE_ERRORS.unsupported`。
  - 0 字节 `empty.jpg` → 抛出 `IMAGE_ERRORS.empty`（`That file looks empty. Please choose a clear screenshot and try again.`）。
  - 模拟损坏 JPEG（FileReader 读取成功但 `Image` 触发 `onerror`）→ 被捕获并抛出 `IMAGE_ERRORS.unreadable`（`We couldn't open that image — it may be damaged. Please choose a clearer screenshot and try again.`），无未捕获异常。
  - 正常 2000×1000 PNG 走通压缩流程，返回 `data:image/jpeg` Data URL，最大边缩到 1080。
  - 主输入区与追问区共用同一 `compressImage`，两处均有独立 `compressError` / `followUpError(validation)` 展示。
- **结果**：PASS（4 条相关单测全部通过）。

### ③ 断网 / 网络中断
- **预期**：`navigator.onLine === false` 或 `fetch` 抛 `TypeError: Failed to fetch` 时提示 `No internet connection. Please check your network and try again.`，不清空已填内容，不扣次数。
- **验证**：
  - 置 `navigator.onLine = false` 后调用 `generateResponse` → `ApiError(kind='network')`，文案完全匹配，且 **`fetch` 未被调用（0 次）**。
  - `navigator.onLine = true` 但 `fetch` 抛 `TypeError('Failed to fetch')` → 同样映射为 `network` 文案，请求已发出 1 次但不计费。
  - `handleGenerate` / `handleFollowUp` 的 `catch` 只写入提示对象，文本、截图、轮次状态不动；扣减只存在于成功分支校验通过之后。
- **结果**：PASS（2 条断网单测 + 计费红线断言通过）。

### ④ 35 秒超时
- **预期**：`fetch` 挂起 35 秒后由 `AbortController` 中断，提示 `Request timed out. Your connection seems slow—please try again.`，不扣次数。
- **验证**：
  - 断言 `REQUEST_TIMEOUT_MS === 35000`。
  - 拦截 `setTimeout` 记录请求实际注册的延时 → 捕获到的唯一长延时为 **`35000` ms**（测试里压缩为 15ms 触发以加速）。
  - mock `fetch` 监听 `signal.abort` 并抛 `AbortError` → `ApiError(kind='timeout')`，文案完全匹配；控制器 `signal` 确实随请求传入 `fetch`。
  - 计时器 `clearTimeout` 放在整个请求（含读取响应体）外层 `finally`，响应体读取阶段卡住同样按超时处理。
- **结果**：PASS（`request aborts at exactly 35,000 ms and shows the timeout message`）。

### ⑤ 429 限流
- **预期**：触发 Workers / 边缘限流时提示 `Too many requests right now. Please wait a moment and try again.`，不扣次数。
- **验证**：
  - `HTTP 429` + `{ code: 'RATE_LIMITED' }` JSON → `ApiError(kind='rate_limit')`，文案完全匹配。
  - 裸 `HTTP 429`（边缘返回 HTML 文本、无 JSON）→ 同样命中限流文案。
  - 分类顺序：安全拦截 > 不可读截图 > 429 限流 > 解析错误 > 5xx。
- **结果**：PASS（2 条 429 单测通过）。

### ⑥ 追问失败重试
- **预期**：追问提交失败后保留用户刚输入的回复文本 / 截图 / 当前 Round，展示友好错误与 **Try Again**；重试成功后正常追加下一轮并只扣 1 次；重试期间按钮禁用、防连点。
- **验证**：
  - 服务层模拟：同一 `history` 载荷第一次返回 `503 UPSTREAM_BUSY` → 得到 `ApiError(kind='server')` + `Our AI coach hit a temporary snag. Please tap retry—no free trial credit was used.`；第二次返回合法 A/B/C → 正常 resolve 为完整 `GenerateResponseBody`，`fetch` 共 2 次。
  - `handleFollowUp` 成功前执行 `isValidReplyPayload(data)` 再次校验；仅在成功分支之后出现 `freeTriesLeft - 1`（源码断言：`handleGenerate` 与 `handleFollowUp` 各 1 处，且都位于校验之后，`catch` 块内无 `setUser` / `freeTriesLeft`）。
  - 同步 `followUpInFlightRef` + `followUpLoading` 双重防连点；追问按钮 `disabled={followUpLoading || followUpCompressing}`。
  - 错误卡新增 Try Again 按钮，点击重新调用 `handleFollowUp`，草稿与图片保留。
- **结果**：PASS（`follow-up failure then retry...` 与 `App.tsx only deducts...` 均通过）。

---

## 3. 额外覆盖的容错分支（超出 6 条清单但同属 Day 6 范围）

| 场景 | 映射文案 / 行为 | 验证 |
|---|---|---|
| HTTP 500 / 502 / 503 | `Our AI coach hit a temporary snag. Please tap retry—no free trial credit was used.` | PASS（三个状态码循环测试） |
| 200 但 JSON 损坏 | 同上（`kind='parse'`） | PASS |
| 200 但缺少 options / 只有 2 项 / reply 为空 / 编号不是 A,B,C 各一次 / summary 为空 | 文本输入 → 临时故障文案；仅图片输入 → 截图引导文案 | PASS（5 种坏结构循环测试） |
| 后端 `UNREADABLE_IMAGE` / `LOW_CONFIDENCE` | `We couldn't clearly read the text in that screenshot. Try uploading a sharper crop or pasting the message directly.` | PASS |
| 仅图片 + 后端 `PARSE_ERROR` 或 200 空 options | 同上"截图引导文案" | PASS |
| 200 且 `lowConfidence: true` | 同上"截图引导文案" | PASS |
| 安全拦截 `SAFETY_BLOCKED` / 451 | 保留原有安全提示，不扣次数 | 保留原逻辑，未改动 |
| 0 次免费额度且非订阅 | 仍然在请求前弹硬付费墙 | 未改动 |
| 正常请求 | 返回合法 A/B/C 才进入结果页并扣 1 次；默认请求地址为 `https://sayitforme-worker.sayitforme.workers.dev/api/generate`，带 `AbortController` signal | PASS |

---

## 4. 全站合规与硬编码扫描

- **生产地址**：`src/services/api.ts` 默认值 + `.env`（gitignored，本机部署用）均指向 `https://sayitforme-worker.sayitforme.workers.dev/api/generate`，`VITE_USE_REAL_API=true`。
- **测试地址残留**：`src/`、`worker/src/`、`index.html`、`privacy.html`、`terms.html`、`.env`、`vite.config.ts`、`package.json`、`worker/wrangler.toml`、构建产物 `dist/` 中 `localhost` / `127.0.0.1` / `0.0.0.0` 均为 **0 处**（仅 Day 4 历史归档文档 `DAY4_SUMMARY.md` 记录了当时的联调地址，不参与运行与构建）。
- **禁用词**：`src/`、`index.html`、`privacy.html`、`terms.html` 中 `lawyer` / `attorney` / `legal advice` 均为 **0 处**；仅保留规定免责声明 `For communication reference only. Not legal or financial advice.`。
- **技术黑话**：用户可见文案已无 `Canvas` / `base64` / `API` / `JSON` 等词；`src/utils/imageCompressor.ts` 中 `canvas` 仅为浏览器绘图 API 变量名，非用户文案；已把 Workbench 里旧注释 "Canvas button" 改为 "on-device compression button"。
- 自动断言：`production build points to the Cloudflare Worker...` 与 `user-facing copy has no banned legal terms...` 均 PASS。

---

## 5. 构建与线上状态

- **前端构建**：`npm run build`（`tsc && vite build`）**0 TypeScript 报错、0 构建警告**。
  - `dist/index.html` 0.92 kB
  - `dist/assets/main-B5_sXJVP.css` 26.36 kB（gzip 5.69 kB）
  - `dist/assets/main-i9WHZNF-.js` 241.42 kB（gzip 69.95 kB）
  - `dist/privacy.html` 10.93 kB、`dist/terms.html` 11.86 kB
- **Worker**：`tsc --noEmit` 0 报错；`GET /health` 返回 `{"status":"ok","model":"gemini-3.8-flash","fallbackModel":"gemini-3.6-flash"}`。
- **模型权限修复（后续更新）**：确认该 Gemini API Key 仅有 3.8 与 3.6 系列调用权限（原 `gemini-3.1-flash-lite` / `gemini-3.7-flash` 不在权限内，导致上游 403 / 线上 502）。已通过 `GET /v1beta/models` 核对可用模型并实测图片+文本调用：主模型切换为 `gemini-3.8-flash`（3.8 系列唯一非 TTS 文本模型，图片探测约 4.1s），备用模型为 `gemini-3.6-flash`；同步更新 `worker/wrangler.toml` 与 `worker/src/index.ts` 默认值/健康检查，重新部署（Version ID `770f2270-f017-47fe-9431-94b565e31076`）后 `/health` 返回 200，线上真实英文房租谈判请求 `/api/generate` 返回 **HTTP 200**（耗时 22.87s），输出 `summary` 与 A/B/C 三条完整回复。
  - 备注：后续连续复测时遇到上游 `503 UPSTREAM_BUSY`（耗时 6.5s）及直连 Gemini 也挂起超时，属 3.8/3.6 模型当下容量波动，非配置或权限问题；另外 3.8 Flash 单次生成 20s+，贴近原前端 25s 超时阈值；已将 `REQUEST_TIMEOUT_MS` 放宽到 35000ms 作为最长安全保险丝（正常 3 秒返回时仍立即跳转），并核实 Worker 请求已带 `thinkingConfig: { thinkingBudget: 0 }`（线上成功返回 200 的请求即使用该参数，3.8 Flash 接受不报 400）。
- **⚠️ 线上上游异常（已解决，见上方“模型权限修复”）**：
  - 本轮实测 `POST /api/generate`（文本请求与 1×1 全黑图片请求各 1 次）均返回 `HTTP 502 {"error":"Upstream AI service rejected the request.","code":"UPSTREAM_ERROR"}`。
  - 使用 `worker/.dev.vars` 中的密钥直连 Gemini 校验，Google 返回 `HTTP 403 PERMISSION_DENIED - Permission denied on the service.`，与本轮改动无关（未更换密钥、未改模型配置，Day 5 同一密钥可用）。
  - 影响：目前线上一旦真正发起生成会命中该 502；按 Day 6 新逻辑，前端会展示 `Our AI coach hit a temporary snag...`（不扣次数、可 Try Again），不会白屏或误扣额度。
  - 建议：登录 Google AI Studio / Cloud 控制台检查该 API Key 所属项目是否被停用、权限是否被回收或配额/账单异常，必要时重新生成密钥并用 `wrangler secret put GEMINI_API_KEY` 更新线上加密变量。**在密钥恢复前无法做真机成功生成回归；本轮成功路径由 mock 单测覆盖。**
- 未启动 `npm run dev` 常驻进程，验证完成后端口保持释放。

---

## 6. Git 存档

- `fbd7415` — `feat(day6): harden input guards, error mapping, and no-charge failure paths`（8 个文件：7 个源码/Worker 文件 + `scripts/day6-verify.mjs`）。
- 本文件 `DAY6_SUMMARY.md` 随后以 docs 提交归档。
