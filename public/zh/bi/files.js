'use strict'
function openStorage() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('prism-catalog', 1)
    req.onupgradeneeded = () =>
      req.result.createObjectStore('boards', { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function storage(action, value) {
  const db = await openStorage()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
        'boards',
        action === 'getAll' ? 'readonly' : 'readwrite',
      ),
      obj = tx.objectStore('boards')
    const update = action === 'updateCatalog'
    const r = update
      ? obj.get('catalog')
      : action === 'getAll'
        ? obj.getAll()
        : obj[action](value)
    let result, error
    if (update) {
      r.onsuccess = () => {
        try {
          result = value(r.result)
          obj.put(r.result)
        } catch (err) {
          error = err
          tx.abort()
        }
      }
    }
    tx.oncomplete = () => {
      db.close()
      resolve(update ? result : r.result)
    }
    tx.onabort = () => {
      db.close()
      reject(error || tx.error)
    }
  })
}
function readBook(bytes, filename, encoding = 'auto') {
  const opts = {
    cellDates: true,
    cellFormula: false,
    cellHTML: false,
    sheetRows: 100002,
  }
  if (/\.xlsx$/i.test(filename))
    return XLSX.read(bytes, { type: 'array', ...opts, bookFiles: true })
  if (!/\.(csv|tsv)$/i.test(filename))
    throw Error(biText('请选择 XLSX、CSV 或 TSV 文件'))
  let text
  try {
    text = new TextDecoder(encoding === 'auto' ? 'utf-8' : encoding, {
      fatal: true,
    }).decode(bytes)
  } catch {
    text = new TextDecoder('gb18030').decode(bytes)
  }
  return XLSX.read(text, {
    ...opts,
    raw: true,
    type: 'string',
    FS: /\.tsv$/i.test(filename) ? '\t' : undefined,
  })
}
// SheetJS exposes .v as a JS number even for a numeric cell containing a
// 19-digit order number. Recover the original <v> token before making rows.
const protectedSheets = new WeakSet()
function restoreExcelDigits(book, sheet, ws) {
  if (!book.files || protectedSheets.has(ws)) return
  protectedSheets.add(ws)
  let needXML = false
  for (const k in ws) {
    const cell = ws[k]
    if (cell?.t !== 'n') continue
    if (/^0\d+$/.test(cell.w || '') && Number(cell.w) === cell.v) {
      cell.t = 's'
      cell.v = cell.w
    } else if (Number.isInteger(cell.v) && Math.abs(cell.v) >= 1e15)
      needXML = true
  }
  if (!needXML) return
  const xml = (path) => {
    const data = book.files[path]?.content
    if (!data) return ''
    return typeof data === 'string'
      ? data
      : new TextDecoder().decode(new Uint8Array(data))
  }
  const i = book.SheetNames.indexOf(sheet),
    rid = book.Workbook?.Sheets?.[i]?.id
  const getAttr = (tag, key) =>
    new RegExp('\\b' + key + '\\s*=\\s*["\']([^"\']+)["\']', 'i').exec(tag)?.[1]
  const rel = (
    xml('xl/_rels/workbook.xml.rels').match(
      /<(?:\w+:)?Relationship\b[^>]*>/gi,
    ) || []
  ).find((t) => getAttr(t, 'Id') === rid)
  let file = rel ? getAttr(rel, 'Target') : `worksheets/sheet${i + 1}.xml`
  if (!file) return
  file = file.startsWith('/')
    ? file.slice(1)
    : 'xl/' + file.replace(/^\.\//, '')
  const src = xml(file)
  const re = /<(?:\w+:)?c\b([^>]*?)(\/?)>/gi
  let found
  while ((found = re.exec(src))) {
    if (found[2]) continue
    const addr = getAttr(found[1], 'r'),
      cell = ws[addr]
    if (cell?.t !== 'n' || Math.abs(cell.v) < 1e15) continue
    const chunk = src
      .slice(re.lastIndex, re.lastIndex + 4096)
      .split(/<\/(?:\w+:)?c\s*>/i, 1)[0]
    const raw = chunk.match(
      /<(?:\w+:)?v(?:\s[^>]*)?>\s*([+-]?\d+(?:\.\d+)?(?:[Ee][+]?\d+)?)\s*<\/(?:\w+:)?v>/,
    )?.[1]
    if (!raw || Number(raw) !== cell.v) continue
    const digits = expandInteger(raw).replace(/\.0+$/, '')
    if (/^[+-]?\d{16,}$/.test(digits)) {
      cell.t = 's'
      cell.v = digits
      cell.w = digits
    }
  }
}
function sheetBounds(ws) {
  if (!ws || !ws['!ref']) throw Error(biText('该工作表为空'))
  const size = XLSX.utils.decode_range(ws['!fullref'] || ws['!ref'])
  if (
    size.e.c - size.s.c >= 500 ||
    size.e.r >= 100001 ||
    (size.e.r + 1) * (size.e.c + 1) > 2500000
  )
    throw Error(biText('请缩小到 10 万行、500 列和 250 万个单元格以内'))
  return XLSX.utils.decode_range(ws['!ref'])
}
function headerText(v) {
  return String(v ?? '')
    .replace(/[\ufeff\u200b-\u200d]/g, '')
    .trim()
}
function headerProfile(row, index) {
  let populated = 0,
    labels = 0,
    clues = 0,
    values = 0,
    generic = 0
  const names = new Set()
  for (let i = 0; i < row.length; i++) {
    const v = row[i],
      s = headerText(v)
    if (!s || MISSING.test(s)) continue
    populated++
    if (
      typeof v !== 'string' ||
      dateStr(s) ||
      Number.isFinite(numeric(s)) ||
      /^\d{1,2}:\d{2}/.test(s)
    ) {
      values++
      continue
    }
    if (/^(?:列|column|unnamed[:：]?)\s*\d+$/i.test(s)) {
      generic++
      continue
    }
    if (
      /^(?:导出时间|导出日期|查询时间|报表时间|统计范围|统计时间|账单周期|时间范围|门店名称|制表人|门店|说明|备注)\s*[:：]/.test(
        s,
      )
    )
      continue
    const { measure, id } = columnHint(s)
    if (
      measure ||
      id ||
      /(?:日期|时间|名称|类型|状态|门店|商品|渠道|品类|地区|城市|商户|单位|备注|单价|结算价|订单|数量|姓名|时间段|分类|客户|产品|^name|^date|^time|^category|^product|^channel)$/i.test(
        s,
      )
    )
      clues++
    names.add(s)
    labels++
  }
  return {
    index,
    row,
    populated,
    labels,
    clues,
    values,
    generic,
    unique: names.size,
  }
}
function detectHeaderRow(book, sheet) {
  const ws = book.Sheets[sheet],
    bounds = sheetBounds(ws)
  // Use actual worksheet coordinates. Empty rows must count toward row numbers.
  const sampleRange = {
    s: { ...bounds.s },
    e: { c: bounds.e.c, r: Math.min(bounds.e.r, bounds.s.r + 49) },
  }
  const grid = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    range: sampleRange,
    raw: true,
    defval: null,
    blankrows: true,
  })
  const rows = grid
    .map((r, i) => headerProfile(r, i + bounds.s.r + 1))
    .filter((r) => r.populated)
  if (!rows.length) return bounds.s.r + 1
  const first = rows[0]
  if (rows.length === 1) return first.index
  const width = Math.max(...rows.map((r) => r.populated))
  let best = first,
    score = -Infinity
  for (let j = 0; j < rows.length - 1; j++) {
    const row = rows[j],
      n = row.populated
    if (j > 0 && row.values > 0 && row.values >= row.labels && best.labels >= 2)
      break
    if (!row.labels || row.labels / n < 0.55) continue
    const next = rows.slice(j + 1, j + 5)
    const aligned =
      next.reduce(
        (sum, r) =>
          sum +
          r.row.reduce(
            (v, cell, i) =>
              v + (headerText(cell) && headerText(row.row[i]) ? 1 : 0),
            0,
          ),
        0,
      ) /
      (width * next.length)
    const coverage = row.labels / width
    const confidence =
      4 * coverage +
      (2 * row.unique) / width +
      Math.min(2.5, row.clues * 0.8) +
      1.5 * aligned -
      (3 * row.values) / n -
      (1.5 * row.generic) / n
    // Later rows need stronger evidence than an already plausible first header.
    const rating = confidence - 0.12 * j
    if (rating > score) {
      score = rating
      best = row
    }
    if (
      row.values === 0 &&
      row.labels === n &&
      row.unique === n &&
      n >= 2 &&
      n === width &&
      (row.clues > 0 || next[0].values > 0)
    )
      break
  }
  if (best === first) return first.index
  const broader =
    best.labels > first.labels &&
    best.labels >= 2 &&
    (best.labels >= first.labels * 1.2 || best.clues > first.clues)
  const titleLike =
    first.generic > 0 ||
    first.labels === 0 ||
    first.unique < first.labels * 0.7 ||
    (first.populated === 1 && width > 1) ||
    first.labels < width * 0.55
  const richer =
    best.clues >= 2 && best.clues > first.clues && best.labels >= first.labels
  return broader || titleLike || richer ? best.index : first.index
}
function mergedColumnLabels(ws, header, from) {
  const inherited = new Map()
  for (const block of ws['!merges'] || []) {
    if (
      block.s.c !== block.e.c ||
      block.s.r >= header - 1 ||
      block.e.r < header - 1
    )
      continue
    const label = headerText(ws[XLSX.utils.encode_cell(block.s)]?.v)
    if (label) inherited.set(block.s.c - from, label)
  }
  return inherited
}
function sheetRows(book, sheet, header) {
  const ws = book.Sheets[sheet],
    bounds = sheetBounds(ws)
  if (header == null) header = detectHeaderRow(book, sheet)
  if (!Number.isInteger(header) || header < 1 || header > bounds.e.r + 1)
    throw Error(biText('表头所在行超出工作表范围'))
  restoreExcelDigits(book, sheet, ws)
  const grid = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    range: { s: { r: header - 1, c: bounds.s.c }, e: bounds.e },
    defval: null,
    raw: true,
    blankrows: false,
  })
  if (grid.length < 2) throw Error(biText('请检查表头行，表格至少应有一行数据'))
  const used = new Set(),
    inherited = mergedColumnLabels(ws, header, bounds.s.c)
  const keys = Array.from(
    { length: Math.max(...grid.slice(0, 100).map((r) => r.length)) },
    (_, i) => {
      let name = headerText(grid[0][i]) || inherited.get(i) || `列${i + 1}`,
        k = name,
        j = 2
      while (used.has(k)) k = name + '_' + j++
      used.add(k)
      return k
    },
  )
  const rows = grid.slice(1).map((row) =>
    Object.fromEntries(
      keys.map((k, i) => {
        let v = row[i] ?? null
        if (v instanceof Date) {
          const day = iso(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()))
          const clock = [v.getHours(), v.getMinutes(), v.getSeconds()]
          const ms = v.getMilliseconds()
          if (clock.some(Boolean) || ms) {
            const time = clock
              .map((part) => String(part).padStart(2, '0'))
              .join(':')
            v = day + ' ' + time + (ms ? '.' + String(ms).padStart(3, '0') : '')
          } else v = day
        }
        return [k, v]
      }),
    ),
  )
  return normalizeIdentifiers(rows, infer(rows))
}
function joinRows(left, right, a, z) {
  const map = new Map()
  for (let row of right) {
    const v = String(row[z] ?? '').trim()
    if (!v) continue
    if (map.has(v))
      throw Error(biText('右表关联列存在重复值，请选择唯一键，避免重复统计'))
    map.set(v, row)
  }
  const used = new Set(Object.keys(left[0]))
  const cols = Object.keys(right[0])
    .filter((k) => k !== z)
    .map((k) => {
      let name = k
      while (used.has(name)) name = '关联_' + name
      used.add(name)
      return [k, name]
    })
  if (!cols.length) throw Error(biText('右表没有可追加的列'))
  let matches = 0
  const rows = left.map((row) => {
    const other = map.get(String(row[a] ?? '').trim())
    if (other) matches++
    return {
      ...row,
      ...Object.fromEntries(cols.map(([k, n]) => [n, other?.[k] ?? null])),
    }
  })
  if (!matches) throw Error(biText('两个字段没有匹配值，请检查关联列'))
  return { matches, rows }
}
function download(data, name, mime = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: mime }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function csv(rows, name) {
  if (!rows.length) return toast(biText('没有可导出的数据'))
  const cols = Object.keys(rows[0])
  const cell = (v) =>
    '"' +
    (typeof v === 'string' &&
    /^\s*[=+@\-\t\r]/.test(v) &&
    !Number.isFinite(numeric(v))
      ? "'"
      : '') +
    String(v ?? '').replaceAll('"', '""') +
    '"'
  const result = [
    cols.map(cell).join(','),
    ...rows.map((row) => cols.map((k) => cell(row[k])).join(',')),
  ]
  download(
    '\ufeff' + result.join('\r\n'),
    name + '.csv',
    'text/csv;charset=utf-8',
  )
}
function validateTemplate(model) {
  const list = model.charts || [model]
  if (!Array.isArray(list) || !list.length || list.length > 100)
    throw Error(biText('模板需要包含 1 至 100 张图表'))
  return list.map((a) => {
    if (!a || !Object.hasOwn(types, a.type))
      throw Error(biText('未知图表类型，请使用本工具导出的 JSON 模板'))
    const names = (v) => (typeof v === 'string' ? v : '')
    const agg = Object.hasOwn(aggs, a.agg) ? a.agg : a.y ? 'sum' : 'count'
    return config(
      a.type,
      names(a.x),
      names(a.y),
      names(a.title) || types[a.type],
      {
        agg,
        color: /^#[a-f\d]{6}$/i.test(a.color) ? a.color : palette[0],
        width: [3, 4, 5, 6, 7, 8, 9, 12].includes(a.width) ? a.width : 6,
        format: ['money', 'percent'].includes(a.format) ? a.format : 'number',
        grain: Object.hasOwn(grains, a.grain) ? a.grain : '',
        timeAxis: hasTimeAxis(a),
        axisStart: dateStr(a.axisStart),
        axisEnd: dateStr(a.axisEnd),
        sort: ['x', 'asc', 'desc', 'none'].includes(a.sort) ? a.sort : 'desc',
        limit: Math.max(1, Math.min(2000, parseInt(a.limit) || 10)),
        dateRange:
          a.dateRange &&
          names(a.dateRange.date) &&
          dateStr(a.dateRange.start) &&
          dateStr(a.dateRange.end) &&
          dateStr(a.dateRange.start) <= dateStr(a.dateRange.end)
            ? {
                date: a.dateRange.date,
                start: dateStr(a.dateRange.start),
                end: dateStr(a.dateRange.end),
              }
            : null,
        filterKey: names(a.filterKey),
        filterVal: names(a.filterVal),
        series: names(a.series),
        compare: !!a.compare,
        columns: Array.isArray(a.columns) ? a.columns.map(names) : [],
        extra: Array.isArray(a.extra)
          ? a.extra
              .slice(0, 10)
              .filter((e) => e && Object.hasOwn(aggs, e.agg))
              .map((e) => ({
                title: names(e.title),
                agg: e.agg,
                y: names(e.y),
                format: names(e.format),
              }))
          : [],
      },
    )
  })
}
function templateKeys(charts) {
  return [
    ...new Set(
      charts
        .flatMap((c) => [
          c.x,
          c.y,
          c.series,
          c.filterKey,
          c.dateRange?.date,
          ...c.columns,
          ...(c.extra || []).map((a) => a.y),
        ])
        .filter(Boolean),
    ),
  ]
}
function rebind(charts, mapping) {
  return charts.map((c) => ({
    ...c,
    id: uid(),
    dateRange: c.dateRange
      ? { ...c.dateRange, date: mapping.get(c.dateRange.date) }
      : null,
    x: mapping.get(c.x) || '',
    y: mapping.get(c.y) || '',
    filterKey: mapping.get(c.filterKey) || '',
    series: mapping.get(c.series) || '',
    columns: c.columns.map((k) => mapping.get(k)),
    extra: (c.extra || []).map((e) => ({ ...e, y: mapping.get(e.y) || '' })),
  }))
}
