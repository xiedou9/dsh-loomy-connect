# Changelog

本文件只做版本要点；协议依据、验证与回滚细节在维护者本地记录中，发布仓库不含个人状态。
版本线从 2239058652 留存的 0.4.1 本地版继续。

| 版本 | 主要变化 |
|---|---|
| 0.4.1 | 接手时的本地基线（短信登录 + 实时积分 + DSH 0.2.x/0.3 适配）。 |
| 0.4.2 | 动态 `loomy-version`、`X-Loomy-Device-ID`、`TurnId` 等请求真实性字段。 |
| 0.4.3 | 并发闸门（2，FIFO），HTTP 200 envelope `100005` / HTTP 429 共用冷却。 |
| 0.4.4–0.4.5 | Loomy 2.0 device-evidence 设备令牌与自动续期（无头 Edge）；过期不带头，失败不影响请求。 |
| 0.4.6 | 过滤只有 reasoning 的空 assistant 消息（解决部分上游断流/400）。 |
| 0.4.7 | DSH 0.3 兼容声明 `engines.dsh <0.4.0`；仅 manifest/版本。 |
| 0.4.8 | 插件详情页设备令牌状态、「授权设备令牌／重新授权」按钮与实时轮询。 |
| 0.4.9–0.4.10 | 官方 2.0 workspace `model-session` 凭证（首选）+ 自动刷新、inflight 去重/失败退避；ChatId 按 DSH sessionId 稳定。 |
| 0.4.11 | 修 DSH 0.3.0-rc.4 带图预算 NaN（补齐归一化字段）；修重启后误显手机号登录（credential source）。 |
| 0.4.12 | 401 回退顺序改 workspace→account→desktop；被拒 workspace session 冷却 60s；优先读取浏览器当前 cookie。 |
| 0.4.13 | 对齐官方 2.0.2 `X-Loomy-Client` 与 native mark 的 `traceparent` 签名（常驻 Electron-as-Node helper，可关）。 |
| 0.4.14 | 多账号池、手动切换/移除/添加账号、逐账号积分（详情页 + composer 积分抽屉）；每账号并发桶（默认 2）。 |
| 0.4.15 | 积分不足自动停用：余额 ≤0 时 30 分钟本地快速失败，正余额读数立即解除，状态标到账号池。 |
| 0.4.16 | 官方富模型目录 `/desktop/models`：选择器显示 ` · xN.NN` 倍率 + 官方标签 badge（如「推荐模型」）。 |
| 0.4.17 | 修 429 重试风暴：按账号+模型冷却、冷却期间本地快速失败不发上游；本地 busy/402 转非重试 UNKNOWN，从 retryableCodes 移除 RATE_LIMIT；402 自动停用 30 分钟；修积分抽屉当前账号行用错 points 的显示 bug。 |
| 0.4.18 | 429 文案带约 N 秒；池内自动接替一次（仅限该账号+模型已 429/冷却且另有健康账号；成功后持久切 active，双429停止）；明确 `LOOMY_AUTO_FAILOVER=0` 可关闭。 |
| 0.4.19 | 兼容 DSH 0.4.0-rc.1：`engines.dsh >=0.4.0-rc.1 <0.5.0`，`@deepseek-ai/dsh-*` peers 同步放宽；Cordis/Schemastery peers 对齐运行时 4.3.0/3.21.0。仅 manifest/文档，无运行时逻辑变化。 |
| 0.4.20 | 三个 HTTP 路由显式 `auth: required`；一次性池内接替扩展到 401/403、402（先停用失败账号）及明确模型不可用/503，未分类400不换号；新增脱敏只读 doctor 与默认免费模型的 opt-in probe CLI。 |
| 0.4.21 | 对齐 DSH 0.4.0-rc.2 再验证；请求体归一为官方 max_tokens 形态并剔除 store/stream_options/reasoningEffort；上游 SSE 中断不再伪造 [DONE]，改为中止响应让宿主识别断流。 |

## 已知限制（不是 bug 列表的免责声明）

- 全部基于非公开接口与桌面客户端的静态/动态观察；Loomy 更新后可随时失效。
- 不保证不被上游限流/限制/风控，也不宣称绕过任何计费。device-evidence 只是按官方 2.0 客户端流程取令牌。
- 从 DSH 的调用上下文里只能拿到 sessionId：ChatId 稳定，MsgId/TurnId 仍每请求随机。
- native mark 可能因 Loomy 安装位置/权限/升级失败而回退普通 traceparent；启用需要本机有 Loomy.exe。
- 余额刷新来自状态读取；余额读不到不当 0；积分不足自动停用的实际清零路径未做过真烧光测试。
- 多账号的短信验证码流程仅完成了表单/存储/切换单测，没有第二个真实手机号做端到端验证。
- composer 积分抽屉的多账号合计行只为显示；切换/移除在插件详情页的账号池里操作。
- 接口行为 (例如 display_multiplier、tags) 可能随官方目录变化而改变。
