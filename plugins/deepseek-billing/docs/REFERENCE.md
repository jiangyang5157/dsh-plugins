# DeepSeek billing reference

DeepSeek billing beneath the composer: a compact peak/off-peak and signed-in account-balance row, with official model prices and the full 24-hour horizon in its detail panel.

## What it shows

- The live peak/off-peak state with a minute-level countdown to the next switch. The collapsed row includes a compact 24-hour Beijing-time peak timeline using the same geometry as the full horizon; it is a schedule, not a progress bar.
- In the expanded panel, the current session's selected model and current official cache-hit/miss input and output prices, when the session uses an official DeepSeek provider.
- A 24-hour Beijing-time price horizon: peak bands, the current position, weekends and Chinese public holidays.
- A full official price table for every listed model and both currencies, with the active period highlighted.
- Each wallet currency separately: topped-up balance, granted balance, total, and a composition bar.

The row is intentionally compact. Open it for the full details. It never replaces the built-in context meter and does not send anything to a model.

## Where the data comes from

- **Prices** are read from the official documentation's Markdown rendition:
  [English page](https://api-docs.deepseek.com/quick_start/pricing.md) and
  [Chinese page](https://api-docs.deepseek.com/zh-cn/quick_start/pricing.md).
  The USD and CNY tables are kept separately; no exchange-rate conversion is performed.
- **Billing periods** follow the official footnote. Peak windows are converted to Asia/Shanghai time and the price table is validated on every refresh. The official pages are not a formal data API, so a changed page format is treated as a failed check and the last verified table stays visible. The current period, horizon, and countdown are computed locally from that verified schedule and the device clock; the 2026–2027 holiday list is bundled and is not re-fetched by the six-hour check. Dates outside that list are marked as uncovered.
- **Chinese public holidays** come from the State Council notices for
  [2026](https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm) and
  [2027](https://www.gov.cn/zhengce/zhengceku/202611/content_7085102.htm).
  The calendar is labelled as not covering the day when its range is exhausted. Weekends remain off-peak regardless of make-up workdays, matching the pricing page.
- **Balance** is read through DSH's signed-in DeepSeek account service. No Open Platform API key is requested or stored. The balance is account-wide; the model price applicable to a session is session-specific.
- **Account availability** is optional. The billing row still appears without the account service or account permission; only the balance section becomes unavailable. The account state stream clears the wallet as soon as the account signs out or its credentials change.

## Refresh behaviour

- Price pages are fetched lazily while the row is in use, revalidated at most once per six hours, and sent with `If-None-Match` / `If-Modified-Since`. A 304 response still counts as a successful verification. Failed checks keep the last verified snapshot and back off from five minutes toward six hours.
- A refresh is started only when the browser asks for status. There is no Host polling timer while nothing is displayed.
- While a window is visible, the balance is read on mount, after focus/visibility when the last read is at least 30 seconds old, and every five minutes. Hidden windows stop their minute tick. A failed balance read is retried with backoff.
- The account state stream is followed while the plugin is loaded and account access is granted, including while no dock is visible. Signing out, switching credentials, or reconnecting the stream clears the wallet instead of waiting for the next poll.
- When no currency was explicitly selected and the account reports a single wallet currency, prices use that currency. Explicit choices are stored locally and win over the automatic default.
- The verification state distinguishes verified, checking, stale, and built-in snapshot data. The header status chip shows the relative age; the exact local verification time remains in its tooltip and assistive text. The compact row marks stale, snapshot, or unavailable data itself.
- The countdown updates once a minute and its period calculation needs no network request. The panel computes the price change at the switch locally.
- The Host, not the browser, fetches the official pages. The route is read-only, authenticated by DSH, and returns no account credentials.

## Limitations

- The Open Platform API exposes a current balance but no historical usage, quota, or per-key spend endpoint. This plugin therefore does not invent a "spent / limit" gauge.
- The balance path requires a DeepSeek account signed in to DSH. API-key-only installations see prices but no balance; an API-key balance fallback is intentionally out of scope.
- The holiday dataset covers 2026–2027. Dates outside that range are shown with a visible calendar-coverage warning rather than guessed silently.
- The session price summary and table apply only to the official DeepSeek providers `deepseek-account` and `deepseek-official`. Other compatible gateways can still see the official reference table, but the panel does not imply their billing.
- Session-level estimated spend, alerts, charts of balance history, and configurable budgets are not part of this version.

## Privacy and cost

The plugin registers no model tool, adds no system-prompt text, and writes no session events. Its outbound traffic is limited to the two official pricing pages (Host) and DSH's own account service for the balance. No API key, credential, or account token is stored by this plugin.

---

# DeepSeek 计费参考

输入框下方的 DeepSeek 计费入口：紧凑的高峰/空闲与已登录账号余额状态条，展开后可查看官方模型价格和完整的 24 小时价格时间轴。

## 显示内容

- 当前高峰/空闲状态、按分钟更新的下次切换倒计时，以及收起状态中的 24 小时北京时间峰谷时间轴。收起态时间轴和展开面板使用同一套时段几何，表示的是日程，不是进度。
- 展开面板中显示当前会话所选模型和当前生效的官方输入（缓存命中/未命中）/输出单价；仅当会话使用官方 DeepSeek 提供方时显示。
- 北京时间的 24 小时价格时间轴：高峰区间、当前位置、周末和中国法定节假日。
- 所有官方模型、两种币种的完整价目表，高亮当前生效时段。
- 每种钱包币种分别展示充值余额、赠金余额、合计和构成条。

状态条保持紧凑，点击可查看详情；它不会替换内置上下文用量环，也不会向模型发送任何内容。

## 数据来源

- **价格**来自官方文档站提供的 Markdown 版本：
  [英文页](https://api-docs.deepseek.com/quick_start/pricing.md)、
  [中文页](https://api-docs.deepseek.com/zh-cn/quick_start/pricing.md)。
  美元和人民币价格分别取官方表，不做汇率换算。
- **计费时段**依据官方脚注计算，统一换算到北京时间，并在每次刷新时校验价目表。官方页不是正式数据 API；如果格式发生变化，本次校验按失败处理，继续显示上次校验的数据。当前时段、时间轴和倒计时由已校验的规则加本机时钟在本地计算；2026–2027 年节假日列表随插件打包，不会随六小时校验重新抓取，超出范围会标记为未覆盖。
- **中国法定节假日**来自国务院办公厅
  [2026 年通知](https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm) 和
  [2027 年通知](https://www.gov.cn/zhengce/zhengceku/202611/content_7085102.htm)。
  日历超出覆盖范围时会明确标注；按官方规则，周末即使在调休上班日也仍按空闲时段计费。
- **余额**通过 DSH 已登录的 DeepSeek 账号服务读取，不额外索取或保存 Open Platform API Key。余额属于账号；会话用的是哪个模型的单价，则属于该会话。
- **账号是可选依赖**：没有账号服务或没有账号读取权限时，计费条仍然显示，只有余额区域会说明不可用。账号状态流会在退出登录或切换凭据时立即清空钱包，不必等下一次轮询。

## 刷新策略

- 价格页在状态条被使用时才校验，最多每六小时请求一次，并携带 `If-None-Match` / `If-Modified-Since`。收到 304 也视为校验成功。校验失败会保留上次有效快照，并从五分钟开始逐步退避到六小时。
- 只有浏览器请求状态时才会启动刷新；没有界面显示时，Host 不会按定时器去请求。
- 窗口可见时，余额在挂载时读取；重新聚焦/恢复可见时，只有距上次读取至少 30 秒才再读一次；另外每五分钟读取一次。窗口隐藏时分钟定时器暂停；余额读取失败也按退避重试。
- 插件加载且账号服务可用期间会跟随账号状态流（即使 dock 没有显示）；退出登录、切换凭据或状态流重连会清空钱包，不会在轮询间隔内继续显示旧账号余额。
- 没有显式选择币种、且账号只有一种钱包币种时，价格会自动使用该币种；用户显式选择后会存入本地并优先于自动默认。
- 校验状态区分“已校验 / 校验中 / 已过期 / 内置快照”。标题旁的校验状态会显示相对时间，精确的本地校验时间在悬停提示和辅助技术文本中；紧凑状态条也会直接标出过期、快照或不可用。
- 倒计时每分钟更新一次，时段切换在本地计算，不产生网络请求。
- 由 Host 而非浏览器抓取官方页。本地路由只读、经过 DSH 认证，不返回任何账号凭据。

## 当前限制

- Open Platform API 只有当前余额，没有历史用量、额度或按 Key 统计的接口，因此不伪造“已用/上限”图形。
- 余额路径要求 DSH 中已登录 DeepSeek 账号；只用 API Key 时能看价格但看不到余额，本期有意不实现 API Key 余额回退。
- 节假日数据覆盖 2026–2027 年；超范围后会显示日历覆盖警告，而不是静默猜测。
- 会话价格摘要和价目表只对官方提供方 `deepseek-account` 和 `deepseek-official` 生效。其他兼容网关仍可参考官方价目表，但不会暗示其计费方式相同。
- 本版本不包含会话级花费估算、告警、余额历史曲线和可配置预算。

## 隐私与开销

插件不注册模型工具、不添加系统提示词、不写入会话事件。外部流量仅限 Host 请求两个官方价格页，以及 DSH 自己的账号服务读取余额；插件不保存任何 API Key、凭据或账号令牌。
