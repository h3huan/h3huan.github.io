'use strict'
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)]
const topbar = $('#top'),
  main = $('#main'),
  menu = $('#menu'),
  layer = $('#layer')
const graphic = {
  bag: 'shopping-bag',
  people: 'users',
  coin: 'badge-cent',
  kpi: 'hash',
  line: 'chart-line',
  area: 'chart-area',
  bar: 'chart-column',
  hbar: 'chart-bar',
  donut: 'chart-pie',
  pie: 'pie-chart',
  stack: 'chart-column-stacked',
  scatter: 'chart-scatter',
  funnel: 'funnel',
  table: 'table-2',
  raw: 'table',
}
function icon(key, size = 17) {
  const k = (graphic[key] || key)
    .split('-')
    .map((s) => s[0].toUpperCase() + s.slice(1))
    .join('')
  const paths = lucide[k] || lucide.Circle
  return `<svg aria-hidden="true" class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${paths
    .map(
      ([t, a]) =>
        `<${t} ${Object.entries(a)
          .map(([k, v]) => `${k}="${v}"`)
          .join(' ')}/>`,
    )
    .join('')}</svg>`
}
const btn = (a, i, t = '', cl = '', title = t) =>
  `<button class="${cl}${!t ? ' square' : ''}" data-do="${esc(a)}" title="${esc(plain(title))}" aria-label="${esc(plain(title))}">${i ? icon(i) : ''}${t}</button>`
const opt = (list, selected) =>
  Object.entries(list)
    .map(
      ([k, v]) =>
        `<option value="${esc(k)}" ${selected === k ? 'selected' : ''}>${esc(v)}</option>`,
    )
    .join('')
const fields = (v, empty, cols = b.cols) =>
  `${empty ? `<option value="">${esc(empty)}</option>` : ''}` +
  cols
    .map(
      (c) =>
        `<option ${c.name === v ? 'selected' : ''} value="${esc(c.name)}">${esc(c.name)}</option>`,
    )
    .join('')
const input = (id, title, value = '', type = 'text') =>
  `<label>${title}<input type="${type}" id="${id}" value="${esc(value)}"></label>`
const sel = (id, title, opts) =>
  `<label>${title}<select id="${id}">${opts}</select></label>`
let toastTimer
function toast(v) {
  $('#toast').textContent = v
  $('#toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3500)
}
function closeModal() {
  disposePlots(layer)
  layer.innerHTML = ''
  document.body.classList.remove('locked')
}
function modal(title, body, foot = '', cls = '') {
  closeModal()
  document.body.classList.add('locked')
  layer.innerHTML = `<div class="veil"><section role="dialog" aria-modal="true" aria-label="${esc(title)}" class="modal ${cls}"><div class="modalhead"><h2>${esc(title)}</h2>${btn('close', 'x', '', 'bare', biText('关闭'))}</div><div class="modalbody">${body}</div>${foot ? `<div class="modalfoot">${foot}</div>` : ''}</section></div>`
}
function foot(a, t = biText('确定')) {
  return btn('close', '', biText('取消')) + btn(a, '', t, 'primary')
}
function popup(el, content) {
  menu.innerHTML = content
  menu.hidden = false
  let r = el.getBoundingClientRect()
  menu.style.left =
    Math.max(
      10,
      Math.min(
        window.innerWidth - menu.offsetWidth - 10,
        r.left + r.width - menu.offsetWidth,
      ),
    ) + 'px'
  menu.style.top =
    Math.max(
      8,
      Math.min(window.innerHeight - menu.offsetHeight - 8, r.bottom + 7),
    ) + 'px'
}
function sample(rows, cols = infer(rows)) {
  if (!rows.length)
    return `<div class="empty">${esc(biText('没有匹配的数据'))}</div>`
  return `<div class="gridScroll"><table><thead><tr>${cols.map((c) => `<th>${esc(c.name)}<small>${{ string: biText('文本'), number: biText('数值'), date: biText('日期') }[c.type]}</small></th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${cols.map((c) => `<td>${esc(row[c.name])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}

function plain(s) {
  return String(s)
    .replace(/<[^>]+>/g, '')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
}
let model = {
  id: 'catalog',
  tables: [],
  data: [],
  charts: [],
  boards: [],
  db: [],
  queries: [],
}
const pages = {
  boards: biText('看板'),
  charts: biText('图表'),
  data: biText('数据集'),
  db: biText('数据库连接'),
  queries: biText('已保存的查询'),
  sql: 'SQL Lab',
}
const localDB = {
  id: 'local',
  name: biText('本地数据库'),
  dialect: 'SQLite',
  schema: 'main',
  upload: true,
}
const connections = () => [localDB, ...model.db],
  dbBy = (id) => connections().find((x) => x.id === id)
const dsBy = (id) => model.data.find((x) => x.id === id),
  chartBy = (id) => model.charts.find((x) => x.id === id)
const tableBy = (id) => model.tables.find((x) => x.id === id)
const dataset = (d) => ({
  ...d,
  rows: d.table ? tableBy(d.table)?.rows || [] : d.rows || [],
  filters: {},
  date: '',
  start: '',
  end: '',
})
const choose = (arr, id, none = '') =>
  (none ? `<option value="">${esc(none)}</option>` : '') +
  arr
    .map(
      (a) =>
        `<option value="${esc(a.id)}" ${id === a.id ? 'selected' : ''}>${esc(a.name || a.title)}</option>`,
    )
    .join('')
const textTime = (t) =>
  t
    ? new Date(t).toLocaleString(biLocale, {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'
const byTime = (a, b) => (b.updated || 0) - (a.updated || 0)
const pencil = (id) =>
  btn('rename:' + id, 'pencil', '', 'bare', biText('重命名'))
const trash = (id) => btn('delete:' + id, 'trash-2', '', 'bare', biText('删除'))
const fieldName = {
  string: biText('文本'),
  date: biText('日期'),
  number: biText('数值'),
}
let b,
  sc,
  draft,
  importing,
  template,
  editIndex,
  view = 'boards',
  query = '',
  listType = '',
  sortKey = 'updated',
  ascending = false,
  onlyStar = false,
  selected = '',
  labResult,
  sqlText = '',
  lastDb = 'local',
  current,
  editing = false,
  drag,
  sourceChart,
  dirty = false
let tokens = new Map(),
  pendingAction,
  storageOK = true
const modified = (o) => Object.assign(o, { updated: Date.now() })
async function persist(message) {
  try {
    await storage('put', model)
    storageOK = true
    if (message) toast(message)
  } catch {
    storageOK = false
    toast(biText('保存失败，当前更改仅在本页有效，请检查浏览器存储空间'))
  }
}
function header(active) {
  topbar.innerHTML = `<div class="navwrap"><button class="brand bare" data-do="go:boards" aria-label="${esc(biText('petitBI 看板'))}"><span>petit<strong>BI</strong></span></button><nav>${['boards', 'charts', 'data'].map((k) => btn('go:' + k, '', pages[k], k === active ? 'current' : '')).join('')}${btn('sqlMenu', '', 'SQL ' + icon('chevron-down', 14), ['sql', 'queries'].includes(active) ? 'current' : '', biText('SQL 菜单'))}</nav><div class="right">${biLanguageSelector()}${btn('newMenu', 'plus', icon('chevron-down', 14), 'quick', biText('新建'))}${btn('help', 'circle-help', '', 'bare', biText('帮助'))}<span class="vline"></span>${btn('settings', 'settings', biText('设置') + ' ' + icon('chevron-down', 14), 'bare settings', biText('设置'))}</div></div>`
}
function resetPage(active) {
  disposePlots(main)
  closeModal()
  menu.hidden = true
  header(active)
  main.className = ''
  window.scrollTo(0, 0)
  document.title = (pages[active] || biText('工作区')) + ' · petitBI'
}
function go(key) {
  view = key
  query = ''
  listType = ''
  onlyStar = false
  sortKey = 'updated'
  ascending = false
  editing = false
  resetPage(key)
  if (key === 'sql') return lab()
  const additional = {
    data:
      btn('upload', 'upload', biText('上传文件')) +
      btn('join', 'git-merge', biText('关联表')),
    charts: btn('template', 'file-input', biText('导入图表')),
    db: btn('upload', 'upload', biText('上传文件到数据库')),
    boards: '',
    queries: '',
  }
  const help = {
    boards: biText('搜索看板名称'),
    charts: biText('搜索图表名称'),
    data: biText('搜索数据集名称'),
    db: biText('搜索数据库名称'),
    queries: biText('搜索查询名称'),
  }
  let filters =
    key === 'charts'
      ? types
      : key === 'data'
        ? {
            physical: biText('物理表'),
            virtual: biText('虚拟数据集'),
            joined: biText('关联表'),
          }
        : key === 'boards'
          ? { draft: biText('草稿'), published: biText('已发布') }
          : null
  main.innerHTML = `<div class="listTitle"><h1>${pages[key]}</h1><div class="flex">${additional[key]}${btn('new:' + key, 'plus', { boards: biText('新建看板'), charts: biText('新建图表'), data: biText('新建数据集'), queries: biText('新建查询'), db: biText('连接数据库') }[key], 'primary')}</div></div>
 <section class="listing"><div class="filters"><div class="searchbox">${icon('search', 17)}<input id="q" placeholder="${help[key]}" autocomplete="off"></div>${filters ? `<select id="kind">${opt({ '': key === 'boards' ? biText('全部状态') : biText('全部类型'), ...filters })}</select>` : ''}${['charts', 'boards'].includes(key) ? btn('starred', 'star', biText('收藏'), 'bare') : ''}<span class="totals" id="total"></span>${btn('refreshList', 'refresh-cw', '', 'bare', biText('刷新列表'))}</div><div id="list"></div></section>`
  $('#q').oninput = (e) => {
    query = e.target.value
    list()
  }
  if ($('#kind'))
    $('#kind').onchange = (e) => {
      listType = e.target.value
      list()
    }
  list()
}
function list() {
  let all = view === 'db' ? connections() : model[view],
    rows = all
      .filter(
        (x) =>
          (!query ||
            (x.name || x.title).toLowerCase().includes(query.toLowerCase())) &&
          (!listType || x.type === listType) &&
          (!onlyStar || x.star),
      )
      .sort(
        (a, b) =>
          (sortKey === 'name'
            ? (b.name || b.title).localeCompare(a.name || a.title, biLocale)
            : byTime(a, b)) * (ascending ? -1 : 1),
      )
  $('#total').textContent = biText('共 {0} 项', rows.length)
  const defs = {
    boards: [biText('看板名称'), biText('状态'), biText('图表数')],
    charts: [
      biText('图表名称'),
      biText('可视化类型'),
      biText('数据集'),
      biText('所在看板'),
    ],
    data: [
      biText('数据集名称'),
      biText('类型'),
      biText('数据库'),
      'Schema',
      biText('行数'),
    ],
    db: [biText('数据库名称'), biText('类型'), biText('允许上传')],
    queries: [biText('查询名称'), biText('数据库')],
  }
  const [name, ...cols] = defs[view]
  const star = ['boards', 'charts'].includes(view)
  const header = (t, k) =>
    `<th>${btn('sort:' + k, '', t + icon(sortKey === k ? (ascending ? 'arrow-up' : 'arrow-down') : 'chevrons-up-down', 14), 'bare', t)}</th>`
  const table = `<div class="gridScroll"><table class="objects"><thead><tr>${star ? '<th></th>' : ''}${header(name, 'name')}${cols.map((t) => `<th>${t}</th>`).join('')}<th>${esc(biText('所有者'))}</th>${header(biText('最后修改'), 'updated')}<th>${esc(biText('操作'))}</th></tr></thead><tbody>${rows
    .map((x) => {
      let id = x.id,
        db = dbBy(x.db),
        actions = '',
        cells = []
      if (view === 'boards') {
        cells = [
          `<span class="tag ${x.type === 'published' ? 'green' : ''}">${x.type === 'published' ? biText('已发布') : biText('草稿')}</span>`,
          x.items.length,
        ]
        actions = btn(
          'editBoard:' + id,
          'pencil',
          '',
          'bare',
          biText('编辑看板'),
        )
      }
      if (view === 'charts') {
        cells = [
          icon(x.type) + ' ' + types[x.type],
          esc(dsBy(x.ds)?.name),
          esc(
            model.boards
              .filter((m) => m.items.some((a) => a.id === id))
              .map((m) => m.name)
              .join('、') || '—',
          ),
        ]
        actions =
          btn(
            'exportChart:' + id,
            'download',
            '',
            'bare',
            biText('导出图表模板'),
          ) + btn('editChart:' + id, 'pencil', '', 'bare', biText('编辑图表'))
      }
      if (view === 'data') {
        cells = [
          {
            physical: biText('物理表'),
            virtual: biText('虚拟数据集'),
            joined: biText('关联表'),
          }[x.type],
          esc(db?.name),
          esc(x.schema),
          numFmt.format(dataset(x).rows.length),
        ]
        actions =
          btn('fromDS:' + id, 'chart-column', '', 'bare', biText('新建图表')) +
          (incrementalTable(x)
            ? btn('incremental:' + id, 'upload', '', 'bare', biText('增量上传'))
            : '') +
          (x.sql
            ? btn(
                'refreshData:' + id,
                'refresh-cw',
                '',
                'bare',
                biText('刷新数据'),
              )
            : '') +
          pencil(id)
      }
      if (view === 'db') {
        cells = [esc(x.dialect), x.upload ? biText('允许') : biText('关闭')]
        actions =
          id === 'local'
            ? btn('upload', 'upload', '', 'bare', biText('上传文件'))
            : btn('connect:' + id, 'pencil', '', 'bare', biText('编辑连接'))
      }
      if (view === 'queries') {
        cells = [esc(db?.name)]
        actions = pencil(id)
      }
      return `<tr>${star ? `<td>${btn('star:' + id, 'star', '', 'bare ' + (x.star ? 'gold' : ''), biText('切换收藏'))}</td>` : ''}<td>${btn('open:' + id, '', esc(x.name || x.title), 'bare link')}</td>${cells.map((v) => `<td>${v}</td>`).join('')}<td><span class="who">${esc(biText('我'))}</span></td><td>${textTime(x.updated)}</td><td><div class="rowActions">${actions}${id === 'local' ? '' : trash(id)}</div></td></tr>`
    })
    .join('')}</tbody></table></div>`
  const blanks = {
    boards: [
      biText('还没有看板'),
      biText('新建空白看板，从图表库拖入已保存的图表。'),
      biText('新建看板'),
    ],
    charts: [
      biText('还没有图表'),
      biText('选择数据集和图表类型，在探索页配置维度与指标。'),
      biText('新建图表'),
    ],
    data: [
      biText('还没有数据集'),
      biText('从数据库选择一张表，或先上传 Excel、CSV 文件。'),
      biText('上传文件'),
    ],
    queries: [
      biText('还没有保存的查询'),
      biText('在 SQL Lab 中编写并保存查询。'),
      biText('打开 SQL Lab'),
    ],
  }
  const [heading, hint, action] = blanks[view] || []
  $('#list').innerHTML =
    table +
    (rows.length
      ? ''
      : all.length
        ? `<div class="empty">${esc(biText('没有匹配的结果'))}</div>`
        : `<div class="first">${emptyGraphic()}<h2>${heading}</h2><p>${hint}</p>${btn(view === 'data' ? 'upload' : 'new:' + view, view === 'data' ? 'upload' : 'plus', action, 'primary')}</div>`)
}
function emptyGraphic() {
  return `<svg width="192" height="132" viewBox="0 0 192 132" fill="none" aria-hidden="true"><ellipse cx="97" cy="115" rx="79" ry="9" fill="#eaf4f8"/><path d="M22 38h-9m4-4v9m151 40h13m-7-6v13M157 14v8m-4-4h8" stroke="#68c9d9" stroke-width="2.4" stroke-linecap="round"/><circle cx="105" cy="63" r="59" fill="#e2f6fa"/><rect x="29" y="23" width="136" height="89" rx="7" fill="white" stroke="#90bcca" stroke-width="2"/><path d="M30 36h134" stroke="#b3cfda" stroke-width="2"/><path d="M38 30h1m5 0h1m5 0h1" stroke="#7dafc2" stroke-width="3" stroke-linecap="round"/><rect x="39" y="44" width="66" height="58" rx="4" fill="#edf6fa"/><path d="M46 89 59 73l11 5 14-18 14 5v30H46Z" fill="#b1e8ee"/><path d="M46 89 59 73l11 5 14-18 14 5" stroke="#09a5ba" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="134" cy="60" r="13" stroke="#ace7ee" stroke-width="8"/><path d="M134 47a13 13 0 0 1 11 20" stroke="#1998b5" stroke-width="8"/><path d="M117 86h35m-35 10h23" stroke="#c5dae3" stroke-width="5" stroke-linecap="round"/></svg>`
}
function confirmAction(title, description, act, label = biText('确认删除')) {
  pendingAction = act
  modal(title, `<p>${esc(description)}</p>`, foot('confirmed', label))
}
function destroy(id) {
  const obj = model[view].find((v) => v.id === id)
  if (view === 'data' && model.charts.some((c) => c.ds === id))
    return toast(biText('该数据集正在被图表使用，请先更换数据源或移除关联图表'))
  if (
    view === 'db' &&
    model.data.concat(model.queries).some((x) => x.db === id)
  )
    return toast(biText('该连接仍有关联的数据集或查询'))
  const detail = {
    boards: biText('已保存的图表将保留。'),
    charts: biText('将从所有看板中移除此图表。'),
    data: biText('原始物理表将保留。'),
    queries: '',
    db: biText('远程数据不会被删除。'),
  }
  confirmAction(
    biText('删除'),
    [biText('确定删除「{0}」？', obj.name || obj.title), detail[view]]
      .filter(Boolean)
      .join(' '),
    () => {
      if (view === 'charts')
        model.boards.forEach(
          (a) => (a.items = a.items.filter((i) => i.id !== id)),
        )
      model[view] = model[view].filter((v) => v.id !== id)
      persist(biText('已删除'))
      go(view)
    },
  )
}
// Only local physical datasets own the SQLite table they reference by ID.
// Remote connections, virtual datasets and joined snapshots have independent labels.
function localPhysical(d) {
  return d?.db === 'local' && d.type === 'physical' && !!d.table
}
function tableKey(name) {
  return name.toLowerCase()
}
function validLocalName(name) {
  return !!name.trim() && !/^sqlite_/i.test(name) && !/\0/.test(name)
}
function quotedTable(name) {
  return '"' + name.replaceAll('"', '""') + '"'
}
function rewriteLocalSQL(sql, changes) {
  if (!sql || !changes.size) return sql
  // Keep original offsets for comments, strings, whitespace, and column names.
  const pattern =
    /--[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)|'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\[[^\]]*\]|[\w$\u0080-\uffff]+|[^\s]/g
  const ts = [],
    pairs = new Map(),
    opens = []
  for (const m of sql.matchAll(pattern)) {
    const raw = m[0]
    if (raw.startsWith('--') || raw.startsWith('/*')) continue
    const q = raw[0],
      isQuoted = '"`['.includes(q),
      isWord = /^[\w$\u0080-\uffff]/.test(raw)
    const text = isQuoted ? raw.slice(1, -1).replaceAll(q + q, q) : raw
    const t = {
      raw,
      start: m.index,
      key: isQuoted || isWord ? tableKey(text) : null,
      word: isWord ? text.toUpperCase() : '',
      depth: opens.length,
    }
    if (raw === '(') opens.push(ts.length)
    if (raw === ')' && opens.length) {
      const o = opens.pop()
      pairs.set(o, ts.length)
      t.depth = opens.length
    }
    ts.push(t)
  }
  const replaced = new Map()
  const keywords = new Set(
    'ON USING WHERE ORDER LIMIT GROUP HAVING UNION INTERSECT EXCEPT WINDOW RETURNING JOIN LEFT RIGHT OUTER FULL INNER CROSS NATURAL INDEXED NOT OFFSET AS'.split(
      ' ',
    ),
  )
  function scan(start, end, ctes, parentRefs) {
    const visible = new Set(ctes),
      refs = new Map(parentRefs),
      nested = [],
      aliases = new Set(),
      qualifiers = []
    // A CTE shadows the physical table inside this scope. main.table is still explicit.
    if (ts[start]?.word === 'WITH') {
      let p = start + 1
      if (ts[p]?.word === 'RECURSIVE') p++
      while (p < end && ts[p]?.key != null) {
        const key = ts[p++].key
        if (ts[p]?.raw === '(') p = (pairs.get(p) ?? end) + 1
        if (ts[p++]?.word !== 'AS') break
        if (ts[p]?.word === 'NOT') p++
        if (ts[p]?.word === 'MATERIALIZED') p++
        if (ts[p]?.raw !== '(' || !pairs.has(p)) break
        visible.add(key)
        refs.delete(key)
        p = pairs.get(p) + 1
        if (ts[p]?.raw !== ',') break
        p++
      }
    }
    let inFrom = false,
      expectTable = false
    for (let i = start; i < end; i++) {
      const t = ts[i]
      if (t.raw === '(' && pairs.has(i)) {
        const close = pairs.get(i)
        nested.push([i + 1, close])
        i = close
        if (expectTable) expectTable = false
        continue
      }
      if (
        [
          'WHERE',
          'GROUP',
          'HAVING',
          'ORDER',
          'LIMIT',
          'UNION',
          'INTERSECT',
          'EXCEPT',
          'WINDOW',
          'RETURNING',
        ].includes(t.word)
      )
        inFrom = false
      if (t.word === 'FROM' || t.word === 'JOIN' || (t.raw === ',' && inFrom)) {
        inFrom = true
        expectTable = true
        continue
      }
      if (expectTable) {
        expectTable = false
        let schema = null,
          kind = t
        if (ts[i + 1]?.raw === '.' && ts[i + 2]?.key != null) {
          schema = t.key
          kind = ts[i + 2]
          i += 2
        }
        const key = kind.key
        if (key == null || ts[i + 1]?.raw === '(') continue
        const next = ts[i + 1],
          alias =
            next?.word === 'AS'
              ? ts[i + 2]
              : next?.key != null && !keywords.has(next.word)
                ? next
                : null
        if (alias?.key != null) aliases.add(alias.key)
        if (
          (schema === 'main' || (schema === null && !visible.has(key))) &&
          changes.has(key)
        ) {
          const replacement = quotedTable(changes.get(key))
          replaced.set(kind, replacement)
          if (!alias) refs.set(key, replacement)
        }
        continue
      }
      if (t.key != null && ts[i + 1]?.raw === '.' && ts[i + 3]?.raw !== '.')
        qualifiers.push(t)
    }
    for (const key of aliases) refs.delete(key)
    for (const t of qualifiers)
      if (refs.has(t.key)) replaced.set(t, refs.get(t.key))
    for (const [a, z] of nested) scan(a, z, visible, refs)
  }
  scan(0, ts.length, new Set(), new Map())
  if (!replaced.size) return sql
  const parts = []
  let pos = 0
  for (const t of ts)
    if (replaced.has(t)) {
      parts.push(sql.slice(pos, t.start), replaced.get(t))
      pos = t.start + t.raw.length
    }
  return parts.join('') + sql.slice(pos)
}
function applyLocalNames(plan) {
  const changes = new Map()
  for (const [t, name] of plan)
    if (t.name !== name) changes.set(tableKey(t.name), name)
  if (!changes.size) return
  const edits = []
  for (const item of [...model.queries, ...model.data]) {
    if (item.db !== 'local' || !item.sql) continue
    const sql = rewriteLocalSQL(item.sql, changes)
    if (sql !== item.sql) edits.push([item, sql])
  }
  const draftSQL =
    lastDb === 'local' ? rewriteLocalSQL(sqlText, changes) : sqlText
  for (const [t, name] of plan) {
    if (t.name === name) continue
    t.name = name
    for (const ds of model.data)
      if (localPhysical(ds) && ds.table === t.id) ds.name = name
  }
  for (const [item, sql] of edits) item.sql = sql
  sqlText = draftSQL
  if (labResult?.db === 'local') labResult = null
}
function renameObject(kind, id, value) {
  const obj = model[kind].find((o) => o.id === id),
    name = value.trim()
  if (!obj) throw Error(biText('记录不存在，请刷新列表'))
  if (!name) throw Error(biText('请填写名称'))
  if (kind === 'data' && localPhysical(obj)) {
    const t = tableBy(obj.table)
    if (!t) throw Error(biText('找不到该数据集关联的本地表'))
    if (!validLocalName(name))
      throw Error(biText('表名不能包含空字符或以 sqlite_ 开头'))
    if (
      model.tables.some(
        (x) => x.id !== t.id && tableKey(x.name) === tableKey(name),
      )
    )
      throw Error(biText('本地数据库已有同名表，请更换名称'))
    applyLocalNames(new Map([[t, name]]))
  }
  obj.name = name
  modified(obj)
}
function reconcileLocalNames() {
  // Read legacy dataset labels by immutable table ID, and resolve all names
  // in one pass so renames such as A -> B and B -> A cannot cascade.
  const plan = new Map(),
    duplicates = new Set()
  for (const d of model.data) {
    if (!localPhysical(d)) continue
    const t = tableBy(d.table)
    if (!t || d.name === t.name) continue
    const name = d.name.trim()
    if (!validLocalName(name) || (plan.has(t) && plan.get(t) !== name))
      duplicates.add(t)
    else plan.set(t, name)
  }
  for (const t of duplicates) plan.delete(t)
  let retry = true
  while (retry && plan.size) {
    retry = false
    const byName = new Map()
    for (const t of model.tables) {
      const key = tableKey(plan.get(t) || t.name)
      if (byName.has(key)) {
        for (const other of [t, byName.get(key)])
          if (plan.delete(other)) {
            duplicates.add(other)
            retry = true
          }
      } else byName.set(key, t)
    }
  }
  applyLocalNames(plan)
  return { count: plan.size, conflicts: duplicates.size }
}
async function loadCatalog() {
  const saved = (await storage('getAll')).find((x) => x.id === 'catalog')
  if (!saved) return
  model = saved
  const result = reconcileLocalNames()
  if (result.count) await persist(biText('本地表名已同步'))
  if (result.conflicts)
    toast(
      biText('有重名或无效的本地表名，已保留原表。请在数据集中设置唯一名称。'),
    )
  refreshColumnTypes()
}
