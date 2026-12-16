# DeepSeek billing · DeepSeek 计费

See whether DeepSeek is in peak or off-peak pricing, when the next switch happens, and your signed-in account balance — in one compact row below the composer.

**Package:** [`@jiangyang5157/dsh-deepseek-billing`](https://www.npmjs.com/package/@jiangyang5157/dsh-deepseek-billing)

**Supported:** DeepSeek Harness `0.3.0-rc.2` and other `0.3.x` releases.

**Install:** [English](#english) · [中文](#中文)

## Preview

Interface previews of the collapsed and expanded states:

**English**

![DeepSeek billing in English: the collapsed row below the composer and the expanded panel with prices and wallet balances](docs/preview.en.webp)

**中文**

![DeepSeek 计费中文界面：输入框下方的收起状态计费条，以及展开后的价格与钱包余额面板](docs/preview.zh.webp)

## Install

### English

**Option A — install from Discover**
1. Open **Plugins**. If there is no **Discover** tab, open **Experimental plugins** and enable **Custom plugin indexes**.
2. In **Discover**, choose **Add index source**, and paste:
   ```text
   https://jiangyang5157.github.io/dsh-plugins/index.json
   ```
3. Search for `DeepSeek billing` (or `billing`) and choose **Install**.
4. On the install screen, keep **Registry / Install source** on **npm official** or the default. If you choose a custom address, it must be an npm registry (for example `https://registry.npmjs.org/`), never the index URL above.
5. After installation, sign in at **Settings → Account** if you want the balance. The billing row itself works without an account.

**Option B — install by package name**
1. Open **Plugins → Add plugin**.
2. Enter:
   ```text
   @jiangyang5157/dsh-deepseek-billing
   ```
3. Keep the install source on **npm official** or the default, and confirm.

If you previously installed a local `link:` copy of the same package, uninstall it before installing the registry version. If the install dialog says **"No such plugin was found"** while a custom source is shown, change the install source to **npm official** and retry.

### 中文

**方式 A — 从“发现”安装**
1. 打开 **插件（Plugins）**。如果没有 **发现（Discover）** 标签，在 **实验性插件（Experimental plugins）** 中开启 **自定义插件索引（Custom plugin indexes）**。
2. 在 **发现** 中点击 **添加索引源（Add index source）**，填入：
   ```text
   https://jiangyang5157.github.io/dsh-plugins/index.json
   ```
3. 搜索 `DeepSeek 计费` 或 `billing`，点击 **安装**。
4. 安装界面里的 **安装源（Registry）** 请保持 **npm 官方源**（或默认/镜像源）。如果选择“自定义地址”，只能填 npm registry（例如 `https://registry.npmjs.org/`），不能填上面的索引 URL。
5. 安装后如果希望显示余额，请在 **设置 → 账号** 登录 DeepSeek 账号。不登录也能显示峰谷时段和官方价格。

**方式 B — 按包名安装**
1. 打开 **插件 → 添加插件**。
2. 输入：
   ```text
   @jiangyang5157/dsh-deepseek-billing
   ```
3. 安装源保持 **npm 官方源**（或默认/镜像源），确认安装。

如果之前用本地 `link:` 安装过同一个包，请先在插件页卸载，再安装 npm 版本。如果安装界面显示 **“未找到相关插件”**，并且安装源是一个自定义地址，请把它改为 **npm 官方源** 后重试。

## What you get / 显示内容

**English**
- **At a glance:** the current peak/off-peak state (with the official half-price badge when applicable), the countdown to the next switch, and your wallet balances. The compact strip is the 24-hour Beijing-time peak schedule, not a progress bar.
- **On click:** this session's provider/model and official-route status, official cache-hit and cache-miss input prices plus output prices, topped-up versus granted wallet balances, and the full 24-hour price horizon with weekends and Chinese public holidays.
- **Currencies:** official USD and CNY tables are kept separately; no exchange-rate conversion. The balance lists every returned wallet currency. When the account has a single wallet currency, the price table selects it automatically; an explicit price-currency choice is remembered.
- **Freshness:** prices and the peak schedule are revalidated at most every 6 hours; the balance refreshes every 5 minutes while the DSH window is visible. Stale data is labeled.

**中文**
- **收起状态：** 当前高峰/空闲时段（适用时带官方半价标记）、距下次切换的倒计时和各钱包币种余额；紧凑时间条表示北京时间 24 小时峰谷日程，不是进度条。
- **点击展开：** 当前会话的提供方/模型和官方计费状态、官方缓存命中/未命中输入价与输出价、充值/赠金余额构成，以及包含周末和中国法定节假日的完整 24 小时峰谷时间轴。
- **币种：** 官方美元和人民币价格分开保存，不做汇率换算；余额会列出所有返回的钱包币种，账号只有一种钱包币种时价格表自动采用，手动选择会记住。
- **刷新：** 价格和峰谷规则最多每 6 小时校验一次；DSH 窗口可见时余额每 5 分钟刷新。过期数据会明确标注。

## Requirements and limits / 限制

- For the balance, sign in to DeepSeek under **Settings → Account**. API-key-only setups show prices but no balance.
- Session-specific pricing applies only to the official providers `deepseek-account` and `deepseek-official`; other gateways can still show the reference table.
- The Open Platform API exposes a current balance but no usage history or quota. This plugin does not invent a spent/limit gauge or a session-spend estimate.
- The bundled Chinese public-holiday calendar covers 2026–2027; dates outside that range show a coverage warning.
- 余额需要在 **设置 → 账号** 登录 DeepSeek。只用 API Key 时可以看价格，但看不到余额。
- 会话级价格只对官方提供方 `deepseek-account` 和 `deepseek-official` 生效；其他网关仍可参考官方价目表。
- Open Platform API 只有当前余额，没有历史用量或额度；插件不会伪造“已用/上限”或会话花费估算。
- 内置中国法定节假日数据覆盖 2026–2027 年；超出范围会显示覆盖警告。

## Privacy / 隐私

The plugin adds no model tools, system-prompt text, or session events. Network traffic is limited to the official pricing pages and DSH's own signed-in account service. It stores no API key, credential, or account token.

插件不注册模型工具、不添加系统提示词、不写入会话事件。外部流量仅限官方价格页和 DSH 自身的账号服务；不会保存 API Key、凭据或账号令牌。

## More

- [Technical reference: behavior, data sources, refresh strategy](docs/REFERENCE.md) — English and 中文
- [Development notes](docs/DEVELOPMENT.md)
