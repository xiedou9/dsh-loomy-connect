# DSH Loomy Connect（社区续维护）

把 Loomy（讯飞办公助手）已登录账号的模型接入 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）的非官方插件。

> 当前版本 **0.4.21**（2026-12-31），本机在 DSH 0.4.0-rc.2 + Loomy 桌面端 2.0.2 实测。
> 本项目是社区维护的续版，**不是**讯飞 / Loomy / DeepSeek 官方产品，与它们没有隶属或背书关系。

## 来源与致谢

- 原始上游：[gdrpzym/dsh-loomy-connect](https://github.com/gdrpzym/dsh-loomy-connect)（0.2.0，MIT，Copyright (c) 2026 gdrpzym）。
- 2026-11 的社区修改版：[2239058652/dsh-loomy-connect](https://github.com/2239058652/dsh-loomy-connect)（0.4.x；原仓库现已不可用）。本仓库从留存的 0.4.1 本地版本继续维护。
- 本仓库后续改动（0.4.2 → 0.4.18）主要来自 xiedou9 的本地维护记录；详见 [CHANGELOG.md](CHANGELOG.md) 与 [ATTRIBUTION.md](ATTRIBUTION.md)。

## 功能

- **官方 2.0 模型凭证**：用 Loomy 网站的 `loomy_web_session`（本机浏览器存储里现有登录态）走 `POST https://loomy.xunfei.cn/api/workspace/auth/model-session` 换官方 2.0 模型会话（32 字符），到期前自动重取；取不到时依次回退到插件自己的短信账号会话、旧桌面 `auth-session.json`。
- **device-evidence**：聊天请求带 `X-Loomy-Device-Token` / `X-Loomy-Risk-Authorized`。临近到期时自动用无头 Edge 走官方 device-evidence 流程续期；插件详情页也有「授权设备令牌／重新授权」按钮与状态。此前设置里的浏览器 cookie 是同一来源。
- **对齐 2.0.2 客户端**：`loomy-version`（读本机 `loomy-build.json`）、`X-Loomy-Device-ID`、`X-Loomy-Client: loomy-desktop/<版本>`、`X-Loomy-Request-Purpose`、`InvokeOrigin: user`、`traceparent`、`ChatId`、`MsgId`、`TurnId`。**原生 mark**：有 Loomy 安装时通过它的 Electron 运行时调用自带 native addon，把 `traceparent` 的 span 写成 nonce+签名（与官方 marked 构建一致）；helper 失败会退回普通随机 traceparent，不阻塞请求。
- **官方富模型目录**：`GET /api/v1/desktop/models`（失败回退 `/models`），读 `display_multiplier`、`tags`、`token_pricing`。模型选择器显示 **名称 · xN.NN**（例如 `DeepSeek V4.1 Flash 1214 · x2.00`）与官方标签 badge（如「推荐模型」），不是本地估价。
- **账号池**：在插件详情页可短信登录添加多个 Loomy 账号、切换／移除；每账号显示积分（含 composer 的积分抽屉）。池文件 `~/.dsh/loomy-accounts.json` 权限尽量设 0600，首次使用会从旧单账号文件自动迁移。workspace 模型会话只用于它所属的 userId；切到别的池账号会用该账号自己的会话。
- **每账号并发默认 2**：FIFO 闸门按账号独立计；同一账号第 3 个请求排队。可用环境变量调整（见下）。
- **429 冷却与池内自动接替（0.4.18）**：按「账号＋模型」独立冷却（15s × 2^n，封顶 300s，尊重 Retry-After）；命中 429 或 HTTP 200 限流 envelope 后不再对同一账号自动重试。若账号池里还有另一个未冷却、未积分停用的账号，就释放原账号的槽，用备用账号自己的并发桶试**一次**；备用返回正常 SSE 后把 activeId 持久切到它，下轮直接沿用。两个账号都 429 就停止，不弹回、不轮询；失败文案带「约 N 秒后」及「已自动尝试另一个账号池账号」。主账号已在冷却时也可直接用合格备用。设 `LOOMY_AUTO_FAILOVER=0` 可关闭。只有真实 SSE 成功才清对应账号的退避。
- **0.4.20 扩大故障接替与安全加固**：同一账号的 workspace→account→desktop 凭证链耗尽后，**401/403 鉴权失败、402 积分不足、明确的模型/能力暂不可用或瞬时503** 也可用池内另一个合格账号试一次；402 在切换前先把失败的池账号记入 30 分钟停用，另一个也失败才合并报错，仍不轮询、不无限重试、不随机换号。三个 HTTP 路由显式声明 `auth: "required"`，接入 DSH 0.4 路由准入。
- **0.4.21：官方请求形态与断流保真**：`prepareLoomyBody` 将 `max_completion_tokens` 归一为官方使用的 `max_tokens`（显式 max_tokens 优先），剔除 store/stream_options/reasoningEffort 别名字段；不改变用户选择的 reasoning_effort。上游 SSE 中途断开时直接中止本次响应，不再伪造 `data: [DONE]` 把截断装成正常完成。
- **脱敏诊断 CLI**：`node lib/cli.js doctor [--offline] [--json]` 只读检查本地凭据/模型目录/积分（不打印 token、cookie、userId 或消息）；`probe [--model <id> --yes]` 默认只挑 x0 免费模型，无免费模型则拒绝；不带 `--yes` 永远只 dry-run。
- **积分不足自动停用**：读到余额 ≤ 0（或自定义阈值）后 30 分钟内直接在本地快速失败、不发上游请求；读到正余额立即解除。读不到余额或 401 不会被当成 0。HTTP 402 也按积分不足停用 30 分钟，不自动重试。
- **积分显示**：composer 抽屉的账号合计行与顶部明细使用同一份可用积分；当前账号行取最新主读数（可用合计优先用 `available`），不再误用其它账号或旧缓存。
- **图片输入**：给 PiAiAdapter 的便携 profile 补齐了 DSH 0.3.0-rc.4 需要的归一化图片预算字段（可发图；模型目录的 input_modalities 决定哪些模型支持）。
- **稳定性**：workspace → account → desktop 凭证逐级回退并标记失效的 workspace 会话 60s；使用当前浏览器 cookie 刷新，不再只信任旧缓存；`developer` 消息转 `system`，丢掉只有 reasoning 的空 assistant 消息。
- **可选**：模型关闭开关（profile 的 disabledModels），中英文界面。

## 兼容性与前置

| 项 | 要求 |
|---|---|
| DSH | `engines.dsh: >=0.4.0-rc.1 <0.5.0`；0.4.0-rc.1、0.4.0-rc.2 实测 |
| Node | `>=22.19` |
| Loomy 桌面端 | **推荐 2.0.2 并已登录**。device-evidence、workspace 模型凭证、模型倍率、原生 mark 都依赖本机 desktop 的登录态/文件 |
| 其它 Loomy 插件 | 不要与别的注册 `loomy` provider 的插件同时装（包括上面列的原作者/其它 fork） |

没有桌面端时仍可用插件自己的短信登录，但会失去部分 2.0 device-evidence / native mark 能力；无法保证上游都接受。

## 安装

本仓库只分发可直接运行的 ES modules（`lib/`）；无需构建。安装前确保 DSH 的 `plugin add` 能访问本目录。

```powershell
git clone https://github.com/xiedou9/dsh-loomy-connect.git
dsh plugin --profile web add "C:\path\to\dsh-loomy-connect"
```

安装后在 DSH 插件页启用并按提示重载/重启 DSH。安装包（`.tgz`）也会随 GitHub Release 提供：

```powershell
dsh plugin --profile web add "file:<绝对路径>\dsh-loomy-connect-0.4.21.tgz"
```

不要为了这个插件重装 DSH。

### 第一次用

1. 先登录 Loomy 桌面端（或直接在插件详情页用手机号+验证码登录插件自己的账号）。
2. 在 DSH 选 Loomy 的模型，如要发图选 input_modalities 含 image 的模型（如 1214）。
3. 需要时到插件页「授权设备令牌／重新授权」按浏览器引导完成；之后运行时会自动续期。
4. 在模型选择器确认名称后的倍率（如 x2.00）与标签。若目录还没刷新，重新加载页面或点插件页刷新。

## 配置（环境变量，都是可选的）

| 变量 | 默认 | 作用 |
|---|---|---|
| `LOOMY_MAX_CONCURRENT_STREAMS` | 2 | 每账号同时打到上游的流数上限（FIFO） |
| `LOOMY_CREDIT_FLOOR` | 0 | 积分 ≤ 此值视为不足并自动停用；默认 0 只挡 0 |
| `LOOMY_CLIENT_MARK` | 1 | 设 0 关闭原生 mark 签名（只发普通 traceparent） |
| `LOOMY_BUILD_FILE` / `LOOMY_APP_PATH` | 自动找 | 非标准安装路径时指定 `loomy-build.json` / `Loomy.exe` |
| `LOOMY_DEVICE_ID` / `LOOMY_VERSION_OVERRIDE` | 读本机 | 覆盖 device id / loomy-version（排障用） |
| `LOOMY_EDGE_PATH` | 系统 Edge | device-evidence 自动续期使用的无头浏览器 |
| `LOOMY_DEVICE_EVIDENCE_FILE` / `LOOMY_MODEL_SESSION_FILE` / `LOOMY_STATE_DIR` | 标准路径 | 覆盖状态文件位置 |

> 这些是排障/进阶开关；正常使用不需要设置。若你不想让插件调用 Loomy.exe 的原生 mark，设 `LOOMY_CLIENT_MARK=0` 即可。

也可以读 [docs/PROTOCOL-NOTES.md](docs/PROTOCOL-NOTES.md) 看接口依据以及哪些是观察、哪些只是推断。

## 数据与隐私

插件只在 **本机** 这些位置写状态；仓库里不含任何 token、cookie、手机号或设备状态：

- `~/.dsh/loomy-account.json` — 旧单账号 active 快照（兼容用）
- `~/.dsh/loomy-accounts.json` — 多账号池（session 等）
- `~/.dsh/loomy-model-session.json` — workspace 2.0 模型会话
- `~/.dsh/loomy-device-evidence.json` — device token + web session cookie

读取的本机文件包括 Loomy 桌面端 `~/.loomy/device-id`、Chromium cookie 库（只读，DPAPI 解密 `loomy_web_session`）、`loomy-build.json` 和旧 `auth-session.json`。请求只发往：

- `https://loomyad.xunfei.cn`（模型目录、chat、积分）
- `https://loomy.xunfei.cn`（workspace auth/model-session、device-evidence）
- `https://account.xfinfr.com`（短信登录）

没有作者运营的中转服务器、没有遥测。请勿把上述本地状态文件、cookie 或 token 贴到 issue/截图里。
