import type { Currency } from './types.ts'

export const PRICE_TTL_MS = 6 * 60 * 60 * 1000
export const PRICE_RETRY_BASE_MS = 5 * 60 * 1000
export const MANUAL_REFRESH_COOLDOWN_MS = 10 * 1000
export const BALANCE_REFRESH_MS = 5 * 60 * 1000
export const BALANCE_RETRY_MS = 60 * 1000
export const COUNTDOWN_TICK_MS = 60 * 1000

export const BILLING_API_PATH = '/dsh-deepseek-billing/api/status'

export const OFFICIAL_PROVIDER_IDS = ['deepseek-account', 'deepseek-official'] as const

export const SOURCE_URLS: Record<Currency, string> = {
  USD: 'https://api-docs.deepseek.com/quick_start/pricing.md',
  CNY: 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing.md',
}

/** Human-facing versions of the official pricing pages. */
export const SOURCE_PAGE_URLS: Record<Currency, string> = {
  USD: 'https://api-docs.deepseek.com/quick_start/pricing/',
  CNY: 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing/',
}

export const SOURCE_LABELS: Record<Currency, string> = {
  USD: 'Models & Pricing (USD)',
  CNY: '模型 & 价格（人民币）',
}

/** Government notices used for the Chinese public-holiday exceptions. */
export const HOLIDAY_SOURCE_LINKS = [
  'https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm',
  'https://www.gov.cn/zhengce/zhengceku/202611/content_7085102.htm',
] as const
