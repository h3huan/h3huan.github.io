'use strict'
const palette = [
  '#159DB5',
  '#475EC3',
  '#36B49A',
  '#F7AD51',
  '#A787F6',
  '#E87596',
  '#4CC6DA',
  '#7D91AD',
]
const types = {
  kpi: biText('指标卡'),
  line: biText('折线图'),
  area: biText('面积图'),
  bar: biText('柱状图'),
  hbar: biText('条形图'),
  donut: biText('环形图'),
  pie: biText('饼图'),
  stack: biText('堆叠柱图'),
  scatter: biText('散点图'),
  funnel: biText('漏斗图'),
  table: biText('汇总表'),
  raw: biText('明细表'),
}
const aggs = {
  sum: biText('求和'),
  avg: biText('平均值'),
  count: biText('行数'),
  unique: biText('去重计数'),
  min: biText('最小值'),
  max: biText('最大值'),
}
const grains = {
  minute: biText('分钟'),
  hour: biText('小时'),
  day: biText('日'),
  week: biText('周'),
  month: biText('月'),
  quarter: biText('季度'),
  year: biText('年'),
}
const timeAxisCharts = ['bar', 'stack', 'hbar', 'line', 'area']
const timeUnitMs = { minute: 60000, hour: 3600000, day: 86400000 }
const timeAxisMaxPeriods = 2000
function hasTimeAxis(c) {
  return (
    c.timeAxis === true &&
    timeAxisCharts.includes(c.type) &&
    Object.hasOwn(grains, c.grain)
  )
}
const numFmt = new Intl.NumberFormat(biLocale, { maximumFractionDigits: 2 })
const percentFmt = new Intl.NumberFormat(biLocale, {
  style: 'percent',
  maximumFractionDigits: 2,
})
const compactFmt = new Intl.NumberFormat(biLocale, {
  notation: 'compact',
  maximumFractionDigits: 2,
})
function esc(v) {
  return String(v ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
}
function uid() {
  return Math.random().toString(36).slice(2, 12)
}
// Column types are inferred from the original values. Never coerce an identifier
// to a JS Number in order to decide if it is an identifier.
const MISSING =
  /^(?:[-‐‑‒–—―−~…/\\]+|n\/?a|null|none|nan|无|暂无|未设置|不适用|空|#(?:n\/a|div\/0!|value!|ref!|null!|num!))?$/i
const MEASURE =
  /(?:\((?:元|万元|人民币|%|￥|¥|rmb|cny|美元|美金|分)\)|(?:金额|收入|支出|销售额|成交额|交易额|营业额|实收|应收|实付|应付|退款额|货款|调整额|结算额|服务费|费用|佣金|成本|利润|单价|客单价|价格|折扣额|补贴|运费|配送费|打包费|推广费|营销费|费率|税率|比例|占比|抽成率|扣点|金额合计|数量|单量|销量|订单数|件数|金额小计)(?:[-_·].+)?$|(?:^|_)(?:amount|price|revenue|rate|cost|fee|commission|profit|total|quantity|qty|sales)$)/i
const ID_NAME =
  /(?:编号|编码|号码|单号|流水号|凭证号|票号|卡号|账号|帐号|手机号?|电话|邮编|条码|条形码|身份证|统一社会信用代码|货号|序列号|物流号|运单号|(?:^|[^a-z]|order|merchant|shop|user|customer|product|item|sku|transaction|store|client)id|^sku|^imei|(?:^|_)(?:code|phone|mobile|zipcode|order_no|serial))$/i
function stringValue(v) {
  if (v == null) return ''
  return String(v)
    .trim()
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/^'(?=[+\-.\d¥￥$])/, '')
    .replace(/^="([+\-.\d,%]+)"$/, '$1')
    .trim()
}
function cleanNumber(v) {
  return stringValue(v)
    .normalize('NFKC')
    .replace(/[−﹣]/g, '-')
    .replace(/\s+/g, '')
}
function columnHint(name) {
  const h = cleanNumber(name)
    .replace(/_\d+$/, '')
    .replace(/[：:]+$/, '')
  const measure = MEASURE.test(h)
  return { measure, id: !measure && ID_NAME.test(h) }
}
function numeric(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN
  if (typeof v !== 'string') return NaN
  let s = cleanNumber(v)
  if (MISSING.test(s)) return NaN
  s = s
    .replace(/^(?:人民币|CNY|RMB|USD|[¥$€£])/i, '')
    .replace(/(?:人民币|CNY|RMB|USD|元|圆|[¥$€£])$/i, '')
  const accounting = s.startsWith('(') && s.endsWith(')')
  if (accounting) s = s.slice(1, -1)
  s = s
    .replace(/^([+-]?)(?:人民币|CNY|RMB|USD|[¥$€£])/i, '$1')
    .replace(/元$/, '')
  const pct = s.endsWith('%')
  if (pct) s = s.slice(0, -1)
  if (
    !/^[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(
      s,
    )
  )
    return NaN
  const n = Number(s.replaceAll(',', ''))
  if (!Number.isFinite(n)) return NaN
  return (accounting ? -Math.abs(n) : n) / (pct ? 100 : 1)
}
function expandInteger(s) {
  // Expand an exact integer written in scientific notation using the digits
  // from the file, even when the value is beyond Number.MAX_SAFE_INTEGER.
  const m = /^([+-]?)(\d+)(?:\.(\d+))?[eE]\+?(\d+)$/.exec(s)
  if (!m || Number(m[4]) > 300) return s
  const fraction = m[3] || '',
    zeros = Number(m[4]) - fraction.length
  if (zeros < 0 && !/^0*$/.test(fraction.slice(Number(m[4])))) return s
  return (
    m[1] +
    (
      m[2] +
      fraction.slice(0, Number(m[4])) +
      '0'.repeat(Math.max(0, zeros))
    ).replace(/^0+(?=\d)/, '')
  )
}
const TEXT_INTEGER_DIGITS = 8
function textDigits(s, measure) {
  const digits = expandInteger(s).replace(/^[+-]/, '').replace(/\.0+$/, '')
  if (!/^\d+$/.test(digits)) return false
  if (digits.length >= 16) return true
  if (measure) return false
  return digits.length >= TEXT_INTEGER_DIGITS || /^0\d+$/.test(digits)
}
function infer(rows) {
  return Object.keys(rows[0] || {}).map((name) => {
    const hint = columnHint(name)
    if (hint.id) return { name, type: 'string' }
    let numbers = 0,
      dates = 0,
      other = 0,
      ids = false,
      percent = false
    for (const row of rows) {
      const value = row[name]
      if (value == null || value === '') continue
      if (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        Math.abs(value) < 10 ** (TEXT_INTEGER_DIGITS - 1)
      ) {
        numbers++
        continue
      }
      const s = typeof value === 'number' ? String(value) : cleanNumber(value)
      if (MISSING.test(s)) continue
      if (textDigits(s, hint.measure)) {
        ids = true
        break
      }
      if (typeof value === 'string' && dateStr(value)) {
        dates++
        continue
      }
      if (
        /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)%?$/.test(s) ||
        Number.isFinite(numeric(value))
      ) {
        numbers++
        if (s.endsWith('%')) percent = true
      } else other++
    }
    let type = 'string'
    if (!ids) {
      if (dates && !numbers && !other) type = 'date'
      else if (!dates && (hint.measure || (numbers && !other))) type = 'number'
    }
    const info = { name, type }
    if (type === 'number') {
      if (other) info.ignored = other
      if (percent || /(?:费率|占比|[（(][％%][）)])/.test(name))
        info.percent = true
    }
    return info
  })
}
function columnValue(v, type) {
  if (v == null) return null
  if (type === 'number') {
    const n = numeric(v)
    return Number.isFinite(n) ? n : null
  }
  return String(v)
}
function normalizeIdentifiers(rows, cols) {
  const text = cols.filter((c) => c.type === 'string').map((c) => c.name)
  for (const r of rows)
    for (const k of text) {
      if (r[k] == null) continue
      const s = stringValue(r[k])
      if (/^[+-]?\d+(?:\.\d+)?(?:e\+?\d+)?$/i.test(s)) r[k] = expandInteger(s)
    }
  return rows
}
function iso(d) {
  return new Date(d).toISOString().slice(0, 10)
}
function dateStr(v) {
  let m = String(v ?? '')
    .trim()
    .match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?(?:[T ].*)?$/)
  if (!m) return ''
  let d = Date.UTC(+m[1], +m[2] - 1, +m[3]),
    dt = new Date(d)
  return dt.getUTCMonth() === +m[2] - 1 && dt.getUTCDate() === +m[3]
    ? iso(d)
    : ''
}
function calendarTime(value) {
  const day = dateStr(value)
  if (!day) return NaN
  const text = String(value).trim()
  const clock = text.match(
    /[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(?:\s*(?:Z|[+-]\d{2}:?\d{2}))?$/i,
  )
  if (!clock) return /[T ]/.test(text) ? NaN : Date.parse(day)
  const hour = Number(clock[1])
  const minute = Number(clock[2])
  const second = Number(clock[3] || 0)
  if (hour > 23 || minute > 59 || second > 59) return NaN
  // Use the clock as written in the table so grouping agrees with date filters.
  const fraction = Number((clock[4] || '').padEnd(3, '0').slice(0, 3))
  return (
    Date.parse(day) +
    hour * timeUnitMs.hour +
    minute * timeUnitMs.minute +
    second * 1000 +
    fraction
  )
}
function metric(rows, c, empty = 0) {
  if (c.agg === 'count') return rows.length || empty
  if (c.agg === 'unique')
    return (
      new Set(rows.map((r) => r[c.y]).filter((v) => v != null && v !== ''))
        .size || empty
    )
  let s = 0,
    n = 0,
    max = -Infinity,
    min = Infinity
  for (const r of rows) {
    const v = numeric(r[c.y])
    if (Number.isFinite(v)) {
      s += v
      n++
      max = Math.max(v, max)
      min = Math.min(v, min)
    }
  }
  if (!n) return empty
  return c.agg === 'avg'
    ? s / n
    : c.agg === 'max'
      ? max
      : c.agg === 'min'
        ? min
        : s
}
function fmt(v, style = 'number') {
  if (style === 'percent') return percentFmt.format(v)
  return (style === 'money' ? '¥' : '') + numFmt.format(v)
}
function compact(v) {
  return Math.abs(v) >= 10000 ? compactFmt.format(v) : numFmt.format(v)
}
function timePeriodStart(value, grain) {
  const unit = timeUnitMs[grain]
  if (unit) return Math.floor(value / unit) * unit
  const date = new Date(value)
  if (grain === 'week') {
    const day = Math.floor(value / timeUnitMs.day) * timeUnitMs.day
    return day - ((date.getUTCDay() + 6) % 7) * timeUnitMs.day
  }
  const month = date.getUTCMonth()
  const firstMonth =
    grain === 'year' ? 0 : grain === 'quarter' ? month - (month % 3) : month
  return Date.UTC(date.getUTCFullYear(), firstMonth, 1)
}
function nextTimePeriod(value, grain) {
  if (timeUnitMs[grain]) return value + timeUnitMs[grain]
  if (grain === 'week') return value + 7 * timeUnitMs.day
  const date = new Date(value)
  const step = grain === 'year' ? 12 : grain === 'quarter' ? 3 : 1
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + step, 1)
}
function timePeriodLabel(value, grain) {
  const date = new Date(value)
  const day = iso(value)
  if (grain === 'minute' || grain === 'hour')
    return day + ' ' + date.toISOString().slice(11, 16)
  if (grain === 'quarter')
    return day.slice(0, 4) + ' Q' + (Math.floor(date.getUTCMonth() / 3) + 1)
  if (grain === 'month') return day.slice(0, 7)
  if (grain === 'year') return day.slice(0, 4)
  return day
}
function groupKey(v, grain) {
  if (Object.hasOwn(grains, grain)) {
    const value =
      grain === 'hour' || grain === 'minute'
        ? calendarTime(v)
        : Date.parse(dateStr(v))
    if (Number.isFinite(value))
      return timePeriodLabel(timePeriodStart(value, grain), grain)
  }
  return String(v ?? '') || '(空)'
}
function summarizeTime(rows, c, axisRange) {
  const grain = c.grain
  const starts = [dateStr(c.axisStart), axisRange?.start]
    .filter(Boolean)
    .map(Date.parse)
  const ends = [dateStr(c.axisEnd), axisRange?.end]
    .filter(Boolean)
    .map(Date.parse)
  const lower = Math.max(-Infinity, ...starts)
  const upper = Math.min(Infinity, ...ends) + timeUnitMs.day
  if (lower >= upper)
    return {
      groups: [],
      rows: [],
      error: biText('时间轴范围没有交集，请调整起止日期。'),
    }
  const buckets = new Map()
  const matched = []
  let first = Infinity
  let last = -Infinity
  for (const row of rows) {
    const time = calendarTime(row[c.x])
    if (!Number.isFinite(time) || time < lower || time >= upper) continue
    const bucket = timePeriodStart(time, grain)
    if (!buckets.has(bucket)) buckets.set(bucket, [])
    buckets.get(bucket).push(row)
    matched.push(row)
    first = Math.min(first, bucket)
    last = Math.max(last, bucket)
  }
  const start = Number.isFinite(lower) ? timePeriodStart(lower, grain) : first
  const end = Number.isFinite(upper) ? timePeriodStart(upper - 1, grain) : last
  const groups = []
  if (!Number.isFinite(start) || !Number.isFinite(end))
    return { groups, rows: matched }
  for (let time = start; time <= end; time = nextTimePeriod(time, grain)) {
    if (groups.length === timeAxisMaxPeriods) {
      return {
        groups: [],
        rows: [],
        error: biText(
          '时间轴超过 2,000 个时段。请缩短日期范围或选择更大的时间单位。',
        ),
      }
    }
    const items = buckets.get(time) || []
    groups.push({
      name: timePeriodLabel(time, grain),
      value: metric(items, c, null),
      items,
    })
  }
  return { groups, rows: matched }
}
function summarize(rows, c, empty = 0) {
  const m = new Map()
  for (const r of rows) {
    const k = groupKey(r[c.x], c.grain)
    if (!m.has(k)) m.set(k, [])
    m.get(k).push(r)
  }
  const a = Array.from(m, ([name, items]) => ({
    name,
    value: metric(items, c, empty),
    items,
  }))
  if (c.sort === 'desc') a.sort((a, b) => b.value - a.value)
  if (c.sort === 'asc') a.sort((a, b) => a.value - b.value)
  if (c.sort === 'x')
    a.sort((a, b) => a.name.localeCompare(b.name, biLocale, { numeric: true }))
  return a.slice(0, c.limit || 1000)
}
function scope(b) {
  const base = b.rows.filter((r) =>
    Object.entries(b.filters).every(
      ([k, v]) => (String(r[k] ?? '') || '(空)') === v,
    ),
  )
  if (!b.date || !b.start || !b.end) return { rows: base, prev: [], span: 0 }
  const span = Date.parse(b.end) - Date.parse(b.start) + 86400000
  const prevStart = iso(Date.parse(b.start) - span)
  const rows = [],
    prev = []
  for (const r of base) {
    const d = dateStr(r[b.date])
    if (!d) continue
    if (d >= b.start && d <= b.end) rows.push(r)
    else if (d >= prevStart && d < b.start) prev.push(r)
  }
  return { rows, prev, span }
}
function range(rows, k) {
  let a = '',
    z = ''
  if (k)
    for (let r of rows) {
      let d = dateStr(r[k])
      if (d) {
        if (!a || a > d) a = d
        if (d > z) z = d
      }
    }
  return [a, z]
}
function config(type, x, y, title, extras = {}) {
  return {
    id: uid(),
    title,
    type,
    x,
    y,
    agg: y ? 'sum' : 'count',
    format: 'number',
    color: palette[0],
    width: type === 'kpi' ? 3 : 6,
    sort: 'desc',
    limit: 10,
    grain: '',
    timeAxis: false,
    axisStart: '',
    axisEnd: '',
    series: '',
    compare: false,
    columns: [],
    ...extras,
  }
}
