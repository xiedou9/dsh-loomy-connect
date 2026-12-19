# Protocol notes（来源与已知限制）

本文件记录维护者对 Loomy 2.0.2 桌面端可公开观察行为的笔记；不是官方文档，也会随版本漂移。

- **Model session**：`POST https://loomy.xunfei.cn/api/workspace/auth/model-session`，Cookie `loomy_web_session`，body `{}` → `data { userId, session(32), baseUrl, expiresAt }`。`baseUrl` 为 `https://loomyad.xunfei.cn/api/v1`。同一仍有效的 cookie 连调返回同一 session。
- **核心请求的客户端身份**：模型 fetch 包装器（`createCoreFetch`）对有凭据的请求加 `X-Loomy-Client: loomy-desktop/<app版本>`；本机 Electron 运行时里 `native.hasMark("2.0.2")` 为 true，所以是 `loomy-desktop/2.0.2`（非 `-unmarked`）。`traceparent` 的 16-hex span 在 marked 构建下为 4-byte nonce(8 hex)+native mark(8 hex)。native.mark 的参数为：UTC/服务器偏移后的分钟、method、pathname（含 /api/）、body 前 64 KiB UTF-8 的 sha256 hex 前 32 位、nonce、sha256(session.trim()) 的 64 hex。native addon 只有放进 Loomy 自己的 Electron 运行时（`ELECTRON_RUN_AS_NODE=1`）时 hasMark 才为 true；普通 Node 里直接 require 得到 false/空签名。
- **device-evidence**：官方 workspace 服务在受保护 POST（匹配 `chat/completions` 等路由）前加 `X-Loomy-Device-Token` 与 `X-Loomy-Risk-Authorized: true`。header 验证只校验存在 token/授权，不等于官方认可第三方调用。
- **模型目录**：`GET https://loomyad.xunfei.cn/api/v1/models` 是基础列表（id,name,context_length,max_output_tokens,capabilities,reasoning_efforts...）。客户端实际用 `GET .../api/v1/desktop/models`，额外有 display_multiplier、tags、token_pricing、image_pricing、is_default_model 等。2026-12-19 实测 12 条（5 个文本模型）；1214 的 display_multiplier=2，tags=[推荐模型]。
- **把字段送到 DSH**：DSH 的 LlmModelInfo.badge 只在 adapter `listModels()` 的返回值里被 host 保留（resolveModel 会丢），因此覆写 `listModels` 挂官方标签；名称后缀则直接写入 PiAiAdapter 的 model.name（同 WorkBuddy 的 `名称 · xN.NN` 惯例）。
- **不承诺项**：浏览器 TLS 指纹/User-Agent 仍是 Node fetch 的形态，不是 Electron 原生网络栈；本地不模拟或验证服务端风控评分。设备令牌只在官方授权页流程成功时存在。

## 环境依赖

- 读取的 Loomy 桌面路径：标准安装位置或 `LOOMY_BUILD_FILE` / `LOOMY_APP_PATH`（非标准位置可覆盖）。
- 未安装 / 不登录桌面端时，仅短信账号会话与基础模型目录可用；workspace 凭证、device-evidence、native mark 需要本机桌面 cookie/安装。
