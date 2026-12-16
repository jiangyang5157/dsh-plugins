import type {
  BillingSchedule,
  Currency,
  ModelPrices,
  Period,
  PeriodPrices,
  PriceKind,
  PriceSet,
  PricingModel,
} from '../shared/types.ts'

export interface ParsedPage {
  currency: Currency
  models: Array<{
    id: string
    version: string | null
    prices: PeriodPrices
  }>
  schedule: BillingSchedule
  aliases: Record<string, string>
}

const SECTION_HEADINGS = [/^##\s+Model Details\s*$/, /^##\s+模型细节\s*$/]
const SEPARATOR_CELL = /^:?-{3,}:?$/

function splitRow(line: string): string[] {
  let text = line.trim()
  if (text.startsWith('|')) text = text.slice(1)
  if (text.endsWith('|')) text = text.slice(0, -1)
  return text.split('|').map(cell => cell.trim().replace(/\\\|/g, '|'))
}

function isSeparatorRow(cells: string[]): boolean {
  return cells.length > 0 && cells.every(cell => SEPARATOR_CELL.test(cell.replace(/\s+/g, '')))
}

function stripMarkup(value: string): string {
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/`/g, '')
    .replace(/\(\d+\)\s*$/g, '')
    .trim()
}

function modelIdFromHeader(cell: string): string | null {
  const match = stripMarkup(cell).match(/\b(deepseek-[a-z0-9.-]+)\b/i)
  return match?.[1]?.toLowerCase() ?? null
}

function findSection(lines: string[]): string[] | null {
  const start = lines.findIndex(line => SECTION_HEADINGS.some(pattern => pattern.test(line.trim())))
  if (start === -1) return null
  let end = lines.length
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^##\s+/.test(lines[index] ?? '')) {
      end = index
      break
    }
  }
  return lines.slice(start + 1, end)
}

function parsePrice(raw: string): number {
  const cleaned = stripMarkup(raw)
    .replace(/[$¥￥,]/g, '')
    .replace(/元/g, '')
    .replace(/USD|CNY/gi, '')
    .trim()
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned)) {
    throw new Error(`Unparseable price: ${JSON.stringify(raw)}`)
  }
  const value = Number(cleaned)
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Unparseable price: ${JSON.stringify(raw)}`)
  }
  return value
}

function periodOf(cells: string[]): Period | null {
  for (const cell of cells) {
    const lower = cell.toLowerCase()
    if (lower.includes('off-peak') || lower.includes('off peak') || lower.includes('空闲时段')) return 'offPeak'
  }
  for (const cell of cells) {
    const lower = cell.toLowerCase()
    if (lower.includes('peak') || lower.includes('高峰时段')) return 'peak'
  }
  return null
}

function kindOf(cells: string[]): PriceKind | null {
  const joined = cells.join(' ').toLowerCase()
  if (joined.includes('未命中') || joined.includes('cache miss')) return 'cacheMiss'
  if (joined.includes('缓存命中') || joined.includes('cache hit')) return 'cacheHit'
  if (joined.includes('输出') || joined.includes('output')) return 'output'
  return null
}

function blankPriceSet(): PriceSet {
  return { cacheHit: Number.NaN, cacheMiss: Number.NaN, output: Number.NaN }
}

function parseModelTable(
  section: string[],
  currency: Currency,
): { models: ParsedPage['models'] } {
  const rows = section
    .filter(line => line.trim().startsWith('|') && line.trim().endsWith('|'))
    .map(splitRow)
    .filter(cells => !isSeparatorRow(cells))

  let headerIndex = -1
  let modelColumns: Array<{ index: number; id: string }> = []
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex] ?? []
    const found: Array<{ index: number; id: string }> = []
    for (let columnIndex = 0; columnIndex < row.length; columnIndex += 1) {
      const id = modelIdFromHeader(row[columnIndex] ?? '')
      if (id !== null) found.push({ index: columnIndex, id })
    }
    if (found.length > 0) {
      headerIndex = rowIndex
      modelColumns = found
      break
    }
  }
  if (headerIndex === -1 || modelColumns.length === 0) {
    throw new Error('Model table header with DeepSeek model ids was not found')
  }

  const versions = new Map<string, string | null>()
  const prices = new Map<string, Partial<Record<Period, PriceSet>>>()
  for (const column of modelColumns) {
    prices.set(column.id, {})
  }

  for (let rowIndex = headerIndex + 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex] ?? []
    const first = stripMarkup(row[0] ?? '')
    if (/^(model version|模型版本)$/i.test(first)) {
      for (const column of modelColumns) {
        versions.set(column.id, stripMarkup(row[column.index] ?? '') || null)
      }
      continue
    }

    const period = periodOf(row)
    const kind = kindOf(row)
    if (period === null || kind === null) continue

    for (const column of modelColumns) {
      const raw = row[column.index]
      if (raw === undefined) {
        throw new Error(`Missing ${kind}/${period} price for ${column.id}`)
      }
      const modelPrices = prices.get(column.id) ?? {}
      const set = modelPrices[period] ?? blankPriceSet()
      set[kind] = parsePrice(raw)
      modelPrices[period] = set
      prices.set(column.id, modelPrices)
    }
  }

  const models = modelColumns.map(column => {
    const modelPrices = prices.get(column.id)
    const offPeak = modelPrices?.offPeak
    const peak = modelPrices?.peak
    if (
      offPeak === undefined ||
      peak === undefined ||
      !Number.isFinite(offPeak.cacheHit) ||
      !Number.isFinite(offPeak.cacheMiss) ||
      !Number.isFinite(offPeak.output) ||
      !Number.isFinite(peak.cacheHit) ||
      !Number.isFinite(peak.cacheMiss) ||
      !Number.isFinite(peak.output)
    ) {
      throw new Error(`Incomplete price table for ${column.id} (${currency})`)
    }
    return {
      id: column.id,
      version: versions.get(column.id) ?? null,
      prices: { offPeak, peak },
    }
  })

  return { models }
}

function scheduleFootnote(lines: string[]): string | null {
  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed.startsWith('|')) continue
    if (/Peak hours are/i.test(trimmed) || /为高峰时段/.test(trimmed)) return trimmed
  }
  return null
}

function parseSchedule(lines: string[]): BillingSchedule {
  const footnote = scheduleFootnote(lines)
  if (footnote === null) {
    throw new Error('Peak-hours footnote was not found')
  }

  let weekdays: number[]
  if (/Monday\s+(?:through|to|[-–—])\s+Friday/i.test(footnote)) {
    weekdays = [1, 2, 3, 4, 5]
  } else if (/周一至周五|星期一至星期五/.test(footnote)) {
    weekdays = [1, 2, 3, 4, 5]
  } else {
    throw new Error('Weekday range in the peak-hours footnote was not recognized')
  }

  const beijing = /北京时间|Beijing\s+time/i.test(footnote)
  const utcOffset8 = /\bUTC\s*\+\s*0?8(?::?0{2})?\b/i.test(footnote)
  const bareUtc = /\bUTC\b(?!\s*[+-])/i.test(footnote)
  if ((beijing || utcOffset8) && bareUtc) {
    throw new Error('Timezone declarations in the peak-hours footnote are mixed')
  }
  const utc = bareUtc
  if (!utc && !beijing && !utcOffset8) {
    throw new Error('Timezone in the peak-hours footnote was not recognized')
  }

  const windows: Array<[number, number]> = []
  const pattern = /(\d{1,2}):(\d{2})\s*[-–—]\s*(\d{1,2}):(\d{2})/g
  for (const match of footnote.matchAll(pattern)) {
    const startHour = Number(match[1])
    const startMinute = Number(match[2])
    const endHour = Number(match[3])
    const endMinute = Number(match[4])
    if (
      !Number.isInteger(startHour) ||
      !Number.isInteger(startMinute) ||
      !Number.isInteger(endHour) ||
      !Number.isInteger(endMinute) ||
      startHour > 23 ||
      endHour > 24 ||
      startMinute > 59 ||
      endMinute > 59
    ) {
      throw new Error(`Invalid peak window in footnote: ${match[0]}`)
    }
    let start = startHour * 60 + startMinute
    let end = endHour * 60 + endMinute
    if (utc) {
      start += 8 * 60
      end += 8 * 60
    }
    if (start < 0 || end > 24 * 60 || start >= end) {
      throw new Error(`Peak window does not fit an Asia/Shanghai day: ${match[0]}`)
    }
    windows.push([start, end])
  }
  if (windows.length === 0) {
    throw new Error('No peak windows were found in the footnote')
  }

  windows.sort((left, right) => left[0] - right[0])
  for (let index = 1; index < windows.length; index += 1) {
    if ((windows[index]?.[0] ?? 0) < (windows[index - 1]?.[1] ?? 0)) {
      throw new Error('Peak windows overlap')
    }
  }
  return { timezone: 'Asia/Shanghai', weekdays, windows }
}

function parseAliases(lines: string[], modelIds: Set<string>): Record<string, string> {
  const aliases: Record<string, string> = {}
  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed.startsWith('|')) continue
    if (!/legacy names|旧模型名/i.test(trimmed)) continue
    const tokens = [...trimmed.matchAll(/`([a-z0-9][a-z0-9.-]*)`/gi)].map(match => match[1]?.toLowerCase() ?? '')
    const canonical = tokens.find(token => modelIds.has(token))
    if (canonical === undefined) continue
    for (const token of tokens) {
      if (token !== canonical && token.startsWith('deepseek-') && !modelIds.has(token)) {
        aliases[token] = canonical
      }
    }
  }
  return aliases
}

/**
 * Parse one localized official Models & Pricing page. The page is an
 * undocumented Markdown rendition of the documentation site, so every missing
 * piece is a hard failure: the caller retains its last verified snapshot.
 */
export function parsePricingMarkdown(markdown: string, currency: Currency): ParsedPage {
  const normalized = markdown.replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')
  const section = findSection(lines)
  if (section === null) {
    throw new Error('Models & Pricing section was not found')
  }
  const { models } = parseModelTable(section, currency)
  const schedule = parseSchedule(lines)
  const aliases = parseAliases(lines, new Set(models.map(model => model.id)))
  return { currency, models, schedule, aliases }
}

export function mergeModels(pages: Partial<Record<Currency, ParsedPage | null>>): PricingModel[] {
  const order: string[] = []
  const versions = new Map<string, string | null>()
  const prices = new Map<string, ModelPrices>()

  for (const currency of ['USD', 'CNY'] as const) {
    const page = pages[currency]
    if (page === null || page === undefined) continue
    for (const model of page.models) {
      if (!order.includes(model.id)) order.push(model.id)
      if (!versions.has(model.id)) versions.set(model.id, model.version)
      const existing = prices.get(model.id) ?? {}
      existing[currency] = {
        offPeak: model.prices.offPeak,
        peak: model.prices.peak,
      }
      prices.set(model.id, existing)
    }
  }

  return order.map(id => ({
    id,
    version: versions.get(id) ?? null,
    prices: prices.get(id) ?? {},
  }))
}

export function mergeAliases(pages: Partial<Record<Currency, ParsedPage | null>>): Record<string, string> {
  return {
    ...(pages.USD?.aliases ?? {}),
    ...(pages.CNY?.aliases ?? {}),
  }
}
