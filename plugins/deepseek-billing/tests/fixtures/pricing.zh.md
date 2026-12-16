<!-- Excerpt of https://api-docs.deepseek.com/zh-cn/quick_start/pricing.md, captured 2026-12-16. -->

## 模型细节

| 模型 | 模型 | 模型 | deepseek-flash(1) | deepseek-v4-pro |
| --- | --- | --- | --- | --- |
| BASE URL (OpenAI 格式) | BASE URL (OpenAI 格式) | BASE URL (OpenAI 格式) | <https://api.deepseek.com> | <https://api.deepseek.com> |
| 模型版本 | 模型版本 | 模型版本 | DeepSeek-V4.1-Flash-1214 | DeepSeek-V4-Pro-0813 |
| 上下文长度 | 上下文长度 | 上下文长度 | 1M | 1M |
| 输出长度 | 输出长度 | 输出长度 | 最大 384K | 最大 384K |
| 价格(2) | 百万tokens输入 / （缓存命中） | 空闲时段 | 0.02元 | 0.15元 |
| 价格(2) | 百万tokens输入 / （缓存命中） | 高峰时段 | 0.04元 | 0.30元 |
| 价格(2) | 百万tokens输入 / （缓存未命中） | 空闲时段 | 1元 | 4.5元 |
| 价格(2) | 百万tokens输入 / （缓存未命中） | 高峰时段 | 2元 | 9.0元 |
| 价格(2) | 百万tokens输出 | 空闲时段 | 4元 | 13.5元 |
| 价格(2) | 百万tokens输出 | 高峰时段 | 8元 | 27.0元 |

(1) 模型名请使用 `deepseek-flash`。该模型现已升级为 DeepSeek-V4.1-Flash-1214，调用方式保持不变。旧模型名 `deepseek-v4-flash`、`deepseek-v4-flash-vision-exp` 仍可调用，但对应模型已下线，请求由 DeepSeek-V4.1-Flash-1214 模型提供服务，并按 Flash 价格计费。

(2) 空闲时段价格为高峰时段价格的一半。北京时间周一至周五（不含中国法定节假日）9:00 - 12:00、14:00 - 18:00 为高峰时段；其余时段，包括周末及中国法定节假日全天均为空闲时段。
