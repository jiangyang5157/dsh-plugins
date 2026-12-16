export const LOCALE_NS = 'deepseekBilling'

const en = {
  'panel.title': 'DeepSeek billing',
  'panel.eyebrow': 'Official prices',
  'panel.open': 'Show DeepSeek billing details',
  'panel.close': 'Hide DeepSeek billing details',
  'panel.closeButton': 'Close billing details',
  'panel.refresh': 'Refresh prices and balance',
  'provider.account': 'DeepSeek account',
  'provider.official': 'DeepSeek API key',
  'period.peak': 'Peak',
  'period.offPeak': 'Off-peak',
  'period.peakShort': 'Peak',
  'period.offPeakShort': 'Off-peak',
  'period.switchToPeak': 'Peak in',
  'period.switchToOffPeak': 'Off-peak in',
  'period.halfPrice': 'Half price',
  'period.rule': 'Peak: Mon–Fri, {windows} Beijing time; Chinese public holidays excluded. All other hours are off-peak.',
  'period.today': 'Today · Beijing time',
  'period.uncoveredHint': 'The holiday calendar covers through 2027. Today’s holiday status is not verified.',
  'day.weekend': 'Weekend',
  'day.holiday': 'Public holiday',
  'day.weekday': 'Weekday',
  'day.uncovered': 'Calendar not covered',
  'day.weekendHint': 'Off-peak rates apply all day.',
  'day.holidayHint': 'Off-peak rates apply all day.',
  'duration.days': '{days}d',
  'duration.daysHours': '{days}d {hours}h',
  'duration.hours': '{hours}h',
  'duration.hoursMinutes': '{hours}h {minutes}m',
  'duration.minutes': '{minutes}m',
  'duration.lessThanMinute': '<1m',
  'duration.expired': 'any moment',
  'session.title': 'This session',
  'session.none': 'No model selected',
  'session.official': 'Official billing',
  'session.unofficialChip': 'Non-official route',
  'session.unofficial': 'This provider is not an official DeepSeek billing route; official prices may not apply.',
  'session.unpriced': 'The official price list has no entry for this model.',
  'session.alias': 'Selected as {selected}; billed as {billed}.',
  'session.currentTag': 'This session',
  'session.providerLabel': 'Provider',
  'session.modelLabel': 'Model',
  'price.title': 'Official model prices',
  'price.unit': 'Per 1M tokens',
  'price.model': 'Model',
  'price.period': 'Period',
  'price.cacheHit': 'Input (cache hit)',
  'price.cacheMiss': 'Input (cache miss)',
  'price.output': 'Output',
  'price.noData': 'No official prices are available yet.',
  'price.notListed': 'No official price',
  'price.currencyAria': 'Price currency',
  'price.tableCaption': 'Official model prices per 1M tokens in {currency}',
  'price.currentPeriod': 'Current period',
  'fresh.live': 'Verified',
  'fresh.updating': 'Updating…',
  'fresh.bundled': 'Built-in snapshot',
  'fresh.stale': 'Stale',
  'fresh.error': 'Unavailable',
  'fresh.at': 'at {time} (local)',
  'fresh.never': 'Not checked since DSH started',
  'fresh.staleShort': 'Stale',
  'fresh.bundledShort': 'Snapshot',
  'fresh.errorShort': 'Unavailable',
  'fresh.sourceLink': 'Official source',
  'fresh.cadence': 'Prices and peak rules are rechecked every {priceHours} hours; balance refreshes every {balanceMinutes} minutes while the DSH window is visible.',
  'error.fetch': 'Could not reach the pricing service. Showing the last available prices.',
  'error.fetchNoData': 'Could not reach the pricing service.',
  'error.http': 'The official pricing page returned an error. Showing the last available prices.',
  'error.network': 'Could not reach the official pricing page. Showing the last available prices.',
  'error.parse': 'The official pricing page format changed. Showing the last available prices.',
  'error.format': 'The official pricing page could not be understood. Showing the last available prices.',
  'error.billingPill': 'Billing unavailable',
  'balance.title': 'Account balance',
  'balance.titleShort': 'Balance',
  'balance.disabled': 'Account balance is not available in this profile or view.',
  'balance.loading': 'Reading balance…',
  'balance.ready': 'Balance loaded',
  'balance.signedOut': 'Sign in to DeepSeek in Settings → Account to see your balance.',
  'balance.empty': 'No balance is recorded for this account.',
  'balance.unavailable': 'Balance is temporarily unavailable.',
  'balance.stale': 'Refresh failed; showing the last balance.',
  'balance.updatedAt': 'Updated {time} (local)',
  'balance.toppedUp': 'Topped up',
  'balance.granted': 'Granted',
  'balance.compositionAria': '{currency}: {total} total; {toppedUp} topped up, {granted} granted.',
  'chart.horizonAria': 'Billing periods today, Beijing time: {segments}.',
  'chart.segment': '{period} {from}–{to}',
  'chart.allDayOffPeak': 'Off-peak all day.',
} as const

export type MessageKey = keyof typeof en

const zh: Record<MessageKey, string> = {
  'panel.title': 'DeepSeek 计费',
  'panel.eyebrow': '官方价格',
  'panel.open': '展开 DeepSeek 计费详情',
  'panel.close': '收起 DeepSeek 计费详情',
  'panel.closeButton': '关闭计费详情',
  'panel.refresh': '刷新价格和余额',
  'provider.account': 'DeepSeek 账号',
  'provider.official': 'DeepSeek API Key',
  'period.peak': '高峰时段',
  'period.offPeak': '空闲时段',
  'period.peakShort': '高峰',
  'period.offPeakShort': '空闲',
  'period.switchToPeak': '距高峰',
  'period.switchToOffPeak': '距空闲',
  'period.halfPrice': '半价',
  'period.rule': '高峰：北京时间周一至周五 {windows}，不含中国法定节假日；其余时段为空闲时段。',
  'period.today': '北京时间 · 今日',
  'period.uncoveredHint': '节假日日历目前覆盖至 2027 年，今日的节假日状态尚未校验。',
  'day.weekend': '周末',
  'day.holiday': '法定节假日',
  'day.weekday': '工作日',
  'day.uncovered': '日历未覆盖',
  'day.weekendHint': '全天按空闲时段计价。',
  'day.holidayHint': '全天按空闲时段计价。',
  'duration.days': '{days}天',
  'duration.daysHours': '{days}天{hours}小时',
  'duration.hours': '{hours}小时',
  'duration.hoursMinutes': '{hours}小时{minutes}分',
  'duration.minutes': '{minutes}分钟',
  'duration.lessThanMinute': '不到1分钟',
  'duration.expired': '即将切换',
  'session.title': '当前会话',
  'session.none': '尚未选择模型',
  'session.official': '官方计费',
  'session.unofficialChip': '非官方接入',
  'session.unofficial': '当前接入不是 DeepSeek 官方计费路由，官方价格可能不适用。',
  'session.unpriced': '官方价目表中没有这个模型。',
  'session.alias': '当前选择 {selected}，按 {billed} 计费。',
  'session.currentTag': '当前会话',
  'session.providerLabel': '提供方',
  'session.modelLabel': '模型',
  'price.title': '官方模型价格',
  'price.unit': '每百万 tokens',
  'price.model': '模型',
  'price.period': '时段',
  'price.cacheHit': '输入（缓存命中）',
  'price.cacheMiss': '输入（缓存未命中）',
  'price.output': '输出',
  'price.noData': '暂无官方价格。',
  'price.notListed': '无官方价格',
  'price.currencyAria': '价格币种',
  'price.tableCaption': '官方模型价格（每百万 tokens，{currency}）',
  'price.currentPeriod': '当前时段',
  'fresh.live': '已校验',
  'fresh.updating': '校验中…',
  'fresh.bundled': '内置快照',
  'fresh.stale': '已过期',
  'fresh.error': '不可用',
  'fresh.at': '于 {time}（本地时间）',
  'fresh.never': '自 DSH 启动以来尚未校验',
  'fresh.staleShort': '已过期',
  'fresh.bundledShort': '快照',
  'fresh.errorShort': '不可用',
  'fresh.sourceLink': '官方来源',
  'fresh.cadence': '价格与峰谷规则每 {priceHours} 小时校验一次；DSH 窗口可见时余额每 {balanceMinutes} 分钟刷新。',
  'error.fetch': '无法连接价格服务，显示上次可用的价格。',
  'error.fetchNoData': '无法连接价格服务。',
  'error.http': '官方价格页返回错误，显示上次可用的价格。',
  'error.network': '无法连接官方价格页，显示上次可用的价格。',
  'error.parse': '官方价格页格式有变化，显示上次可用的价格。',
  'error.format': '无法识别官方价格页，显示上次可用的价格。',
  'error.billingPill': '计费数据不可用',
  'balance.title': '账号余额',
  'balance.titleShort': '余额',
  'balance.disabled': '当前配置或视图无法读取账号余额。',
  'balance.loading': '正在读取余额…',
  'balance.ready': '余额已读取',
  'balance.signedOut': '在 设置 → 账号 登录 DeepSeek 后显示余额。',
  'balance.empty': '该账号暂无余额记录。',
  'balance.unavailable': '余额暂时不可用。',
  'balance.stale': '刷新失败，显示上次读取的余额。',
  'balance.updatedAt': '更新于 {time}（本地时间）',
  'balance.toppedUp': '充值余额',
  'balance.granted': '赠金余额',
  'balance.compositionAria': '{currency} 余额 {total}：充值 {toppedUp}，赠金 {granted}。',
  'chart.horizonAria': '北京时间今日计费时段：{segments}。',
  'chart.segment': '{period} {from}–{to}',
  'chart.allDayOffPeak': '全天空闲。',
}

export const dictionaries = { en, zh }

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (params === undefined) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name]
    return value === undefined ? match : String(value)
  })
}

export interface Translator {
  (key: MessageKey, params?: Record<string, string | number>): string
}

export interface LocaleBinding {
  getSnapshot(): { active: string }
  register(ns: string, dictionaries: Record<string, Record<string, string>>): () => void
  bind(ns: string): (key: string) => string
}

export function createTranslator(locale: LocaleBinding): Translator {
  const bound = locale.bind(LOCALE_NS)
  return (key, params) => {
    let template: string
    try {
      template = bound(key)
    } catch {
      template = key
    }
    if (template === '' || template === key) {
      template = en[key] ?? key
    }
    return interpolate(template, params)
  }
}
