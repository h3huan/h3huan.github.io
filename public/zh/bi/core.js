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
  kpi: '指标卡',
  line: '折线图',
  area: '面积图',
  bar: '柱状图',
  hbar: '条形图',
  donut: '环形图',
  pie: '饼图',
  stack: '堆叠柱图',
  scatter: '散点图',
  funnel: '漏斗图',
  table: '汇总表',
  raw: '明细表',
}
const aggs = {
  sum: '求和',
  avg: '平均值',
  count: '行数',
  unique: '去重计数',
  min: '最小值',
  max: '最大值',
}
const grains = { day: '日', week: '周', month: '月', year: '年' }
const numFmt = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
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
    .match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})(?:日|[T ].*)?$/)
  if (!m) return ''
  let d = Date.UTC(+m[1], +m[2] - 1, +m[3]),
    dt = new Date(d)
  return dt.getUTCMonth() === +m[2] - 1 && dt.getUTCDate() === +m[3]
    ? iso(d)
    : ''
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
  if (style === 'percent') return numFmt.format(v * 100) + '%'
  return (style === 'money' ? '¥' : '') + numFmt.format(v)
}
function compact(v) {
  return Math.abs(v) >= 1e8
    ? numFmt.format(v / 1e8) + '亿'
    : Math.abs(v) >= 10000
      ? numFmt.format(v / 10000) + '万'
      : numFmt.format(v)
}
function groupKey(v, grain) {
  const d = grain && dateStr(v)
  if (!d) return String(v ?? '') || '(空)'
  if (grain === 'month') return d.slice(0, 7)
  if (grain === 'year') return d.slice(0, 4)
  if (grain === 'week')
    return iso(Date.parse(d) - ((new Date(d).getUTCDay() + 6) % 7) * 86400000)
  return d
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
    a.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }))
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
    series: '',
    compare: false,
    columns: [],
    ...extras,
  }
}
