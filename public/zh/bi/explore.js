function changeType(t) {
  const y = b.cols.find((c) => c.type === 'number')?.name || ''
  if (t === 'scatter' && b.cols.filter((c) => c.type === 'number').length < 2)
    return toast(biText('散点图需要至少两列数值'))
  draft.type = t
  draft.series = ''
  draft.compare = false
  draft.icon = ''
  draft.extra = []
  draft.columns = []
  draft.grain = ''
  if (t === 'kpi') {
    draft.width = 3
    draft.x = b.date
    draft.grain = ''
  } else {
    if (draft.width === 3) draft.width = 6
    if (t === 'scatter') {
      draft.x = y
      draft.y = b.cols.filter((c) => c.type === 'number')[1].name
    } else if (['line', 'area'].includes(t) && b.date) {
      draft.x = b.date
      draft.sort = 'x'
      draft.grain = 'day'
      draft.limit = 365
    } else {
      draft.x = primaryDim(b)
      draft.grain = ''
      draft.limit = 10
      draft.sort = 'desc'
    }
    if (t === 'raw') {
      draft.width = 12
      draft.columns = b.cols.map((c) => c.name)
    }
    if (t === 'stack')
      draft.series =
        b.cols.find((c) => c.type === 'string' && c.name !== draft.x)?.name ||
        ''
  }
  setTimeAxisField()
  if (!sourceChart) {
    draft.title =
      (t === 'raw' ? '' : draft.y || biText('记录数')) + ' · ' + types[t]
    $('#chartTitle').value = draft.title
  }
  bindings()
}
function setTimeAxisField() {
  draft.timeAxis =
    timeAxisCharts.includes(draft.type) &&
    b.cols.some((column) => column.name === draft.x && column.type === 'date')
  draft.grain = draft.timeAxis ? 'day' : ''
  draft.axisStart = ''
  draft.axisEnd = ''
}
function bindings() {
  const c = draft,
    t = c.type,
    numCols = b.cols.filter((x) => x.type === 'number'),
    dateCols = b.cols.filter((x) => x.type === 'date')
  const series = ['stack', 'line', 'area', 'bar'].includes(t),
    time = b.cols.find((k) => k.name === c.x)?.type === 'date'
  const canUseTimeAxis = time && timeAxisCharts.includes(t)
  const continuous = canUseTimeAxis && hasTimeAxis(c)
  $$('.typegrid button').forEach((el) =>
    el.classList.toggle('chosen', el.dataset.do === 'type:' + t),
  )
  let html = ''
  if (t === 'raw')
    html = `<label>${esc(biText('展示列'))}</label><div class="checks">${b.cols.map((k, i) => `<label><input type="checkbox" value="${i}" ${c.columns.includes(k.name) ? 'checked' : ''}>${esc(k.name)}</label>`).join('')}</div>`
  else if (t === 'scatter')
    html = `<div class="pair">${sel('x', biText('X 轴'), fields(c.x, null, numCols))}${sel('y', biText('Y 轴'), fields(c.y, null, numCols))}</div>`
  else {
    html = `<div class="pair">${t === 'kpi' ? sel('x', biText('趋势时间列'), fields(c.x, biText('不展示'), dateCols)) : sel('x', biText('维度 / X 轴'), fields(c.x))}
  ${sel('agg', biText('聚合方式'), opt(numCols.length ? aggs : { count: aggs.count, unique: aggs.unique }, c.agg))}</div><div class="pair">
  ${c.agg === 'count' ? '' : sel('y', biText('指标 / Y 轴'), fields(c.y, null, c.agg === 'unique' ? b.cols : numCols))}
  ${sel('format', biText('数值格式'), opt({ number: biText('数值'), money: biText('人民币 ¥'), percent: biText('百分比') }, c.format))}</div>`
    if (canUseTimeAxis) {
      const modes = {
        records: biText('按有记录的时段'),
        calendar: biText('连续时间轴'),
      }
      const units = continuous ? grains : { '': biText('原值'), ...grains }
      html += `<div class="pair">${sel('timeMode', biText('时间轴'), opt(modes, continuous ? 'calendar' : 'records'))}${sel('grain', biText('时间单位'), opt(units, c.grain))}</div>`
      if (continuous) {
        html += `<div class="pair">${input('axisStart', biText('时间轴起始日'), c.axisStart || '', 'date')}${input('axisEnd', biText('时间轴结束日'), c.axisEnd || '', 'date')}</div><p class="note">${esc(biText('留空时按日期筛选或数据范围生成。没有记录的时段会留空。'))}</p>`
      }
    }
    if (t !== 'kpi' && !continuous)
      html += `<div class="pair">${sel('sort', biText('排序'), opt({ desc: biText('指标降序'), asc: biText('指标升序'), x: biText('维度升序'), none: biText('原始顺序') }, c.sort))}${input('limit', biText('最多显示项数'), c.limit, 'number')}</div>`
    if (series)
      html += `<div class="pair">${sel(
        'series',
        biText('系列分组'),
        fields(
          c.series,
          biText('不分组'),
          b.cols.filter((k) => k.name !== c.x),
        ),
      )}</div>`
    if (
      series &&
      time &&
      b.date === c.x &&
      !c.series &&
      ['line', 'area'].includes(t)
    )
      html += `<label class="inline"><input id="compare" type="checkbox" ${c.compare ? 'checked' : ''}>${esc(biText('对比上期'))}</label>`
    if (t === 'table')
      html += `<label>${esc(biText('附加指标'))}</label><div class="checks">${[
        ...numCols.map((a) => a.name),
        '',
      ]
        .filter((n) => n !== c.y)
        .map(
          (n) =>
            `<label><input type="checkbox" data-extra="${esc(n)}" ${c.extra?.some((e) => e.y === n) ? 'checked' : ''}>${esc(n || biText('行数'))}</label>`,
        )
        .join('')}</div>`
  }
  html += `<div class="pair">${sel('width', biText('卡片宽度'), opt({ 3: '1/4', 4: '1/3', 5: '5/12', 6: '1/2', 7: '7/12', 8: '2/3', 9: '3/4', 12: biText('整行') }, String(c.width)))}
 ${!['table', 'raw'].includes(t) ? `<label>${esc(biText('主色'))}<input type="color" id="color" value="${c.color}"></label>` : ''}</div>`
  $('#binding').innerHTML = html
  $('#binding').onchange = (e) => {
    const id = e.target.id
    const oldX = c.x
    const oldGrain = c.grain
    if (e.target.id === 'y' && $('#format')) {
      const col = b.cols.find((a) => a.name === e.target.value)
      if (col?.percent) $('#format').value = 'percent'
      else if (b.cols.find((a) => a.name === draft.y)?.percent)
        $('#format').value = 'number'
    }
    syncDraft()
    if (id === 'x' && c.x !== oldX) setTimeAxisField()
    if (id === 'timeMode') {
      c.timeAxis = e.target.value === 'calendar'
      if (c.timeAxis && !c.grain) c.grain = 'day'
    }
    if (id === 'grain' && !oldGrain && c.grain) c.timeAxis = true
    if (['x', 'agg', 'series', 'timeMode', 'grain'].includes(id)) bindings()
    else preview()
  }
  syncDraft()
  preview()
}
function syncDraft() {
  const c = draft
  for (let k of [
    'x',
    'y',
    'agg',
    'sort',
    'format',
    'series',
    'grain',
    'axisStart',
    'axisEnd',
    'color',
    'limit',
    'width',
  ]) {
    const el = $('#binding #' + k)
    if (el) c[k] = ['limit', 'width'].includes(k) ? +el.value : el.value
  }
  if (
    !$('#grain') ||
    !b.cols.find((v) => v.name === c.x && v.type === 'date')
  ) {
    c.grain = ''
    c.timeAxis = false
  }
  if (!$('#series') || c.x === c.series) c.series = ''
  c.compare = !!$('#compare')?.checked && !c.series && b.date === c.x
  if (c.agg === 'count' && c.type !== 'scatter') c.y = ''
  if (c.type === 'raw') {
    c.x = ''
    c.y = ''
  }
  if (c.type === 'raw')
    c.columns = $$('.checks input:checked').map((i) => b.cols[+i.value].name)
  if (c.type === 'table')
    c.extra = $$('[data-extra]:checked').map((i) => ({
      title: i.dataset.extra || biText('行数'),
      y: i.dataset.extra,
      agg: i.dataset.extra ? 'sum' : 'count',
    }))
  c.limit = Math.max(1, Math.min(2000, Math.round(c.limit) || 10))
}
function preview() {
  let el = $('#previewPlot')
  disposePlots(el)
  el.className = 'plot ' + draft.type
  el.style.setProperty('--tone', draft.color)
  el.innerHTML = ''
  $('#previewTitle').textContent = draft.title
  const filtered = dateScope(b, draft)
  $('#previewRows').textContent = biText(
    '{0} 行',
    numFmt.format(filtered.rows.length),
  )
  $('#previewTable').innerHTML = sample(filtered.rows.slice(0, 50), b.cols)
  draw(el, draft, filtered)
}

function newChart(ds) {
  selected = ds || model.data[0]?.id
  if (!selected)
    return modal(
      biText('新建图表'),
      `<p>${esc(biText('需要先创建数据集，再选择可视化类型。'))}</p>`,
      btn('upload', 'upload', biText('上传文件')) +
        btn('new:data', 'plus', biText('新建数据集'), 'primary'),
    )
  modal(
    biText('新建图表'),
    sel('chartDS', biText('选择数据集'), choose(model.data, selected)) +
      `<h3>${esc(biText('选择可视化类型'))}</h3><div class="typegrid picker">${Object.entries(
        types,
      )
        .map(([k, t]) =>
          btn('pickType:' + k, k, t, k === 'table' ? 'chosen' : ''),
        )
        .join('')}</div>`,
    foot('explore', biText('创建图表')),
    'wide',
  )
}
function primaryDim(data) {
  const strings = data.cols.filter((c) => c.type === 'string')
  return (
    strings.find(
      (c) =>
        !/(编号|编码|单号|ID$)/i.test(c.name) &&
        new Set(data.rows.slice(0, 200).map((r) => r[c.name])).size < 60,
    )?.name ||
    strings[0]?.name ||
    data.date ||
    data.cols[0].name
  )
}
function explore(ds, type, original) {
  b = dataset(dsBy(ds))
  b.date = b.cols.find((c) => c.type === 'date')?.name || ''
  sc = scope(b)
  sourceChart = original?.id
  editIndex = original ? 1 : -1
  let num = b.cols.find((c) => c.type === 'number')?.name || ''
  draft = original
    ? structuredClone(original)
    : config(
        type,
        primaryDim(b),
        num,
        (num || biText('记录数')) + ' · ' + types[type],
        {
          format: b.cols.find((c) => c.name === num)?.percent
            ? 'percent'
            : 'number',
        },
      )
  if (
    type === 'scatter' &&
    b.cols.filter((c) => c.type === 'number').length < 2
  )
    return toast(biText('散点图需要至少两列数值'))
  resetPage('charts')
  view = 'explore'
  main.innerHTML = `<div class="listTitle"><div class="nameInput">${btn('go:charts', 'chevron-left', '', 'bare', biText('返回图表'))}<input id="chartTitle" aria-label="${esc(biText('图表名称'))}" placeholder="${esc(biText('输入图表名称'))}" value="${esc(draft.title)}"></div><div class="flex">${btn('go:charts', '', biText('取消'))}${btn('saveAs', 'save', biText('保存'), 'primary')}</div></div>
 <div class="explore"><aside><h3>${esc(biText('数据集'))}</h3>${sel('switchDS', '', choose(model.data, ds))}<hr><h3>${esc(biText('列'))} <small>${b.cols.length}</small></h3><div class="fields">${b.cols.map((f, i) => `<button data-do="useColumn:${i}" draggable="true" data-field="${i}" title="${esc(f.name)}">${icon(f.type === 'number' ? 'hash' : f.type === 'date' ? 'calendar' : 'type', 15)}${esc(f.name)}</button>`).join('')}</div></aside>
 <section class="panel controls"><h3>${esc(biText('可视化类型'))}</h3>${sel('changeType', '', opt(types, type))}<details open><summary>${esc(biText('查询'))}</summary><div id="binding"></div></details><details><summary>${esc(biText('过滤条件'))}</summary>${sel('filterKey', biText('字段'), fields(draft.filterKey, biText('无')))}${input('filterVal', biText('等于'), draft.filterVal)}<div id="chartDates"></div></details>${btn('updateChart', 'play', biText('更新图表'), 'primary')}</section>
 <section class="panel output"><div class="sheetHead"><h3 id="previewTitle"></h3><span class="note" id="previewRows"></span></div><div id="previewPlot"></div><h3>${esc(biText('数据样本'))}</h3><div id="previewTable"></div></section></div>`
  $('#chartTitle').oninput = (e) => {
    draft.title = e.target.value
    $('#previewTitle').textContent = e.target.value
  }
  $('#switchDS').onchange = (e) => explore(e.target.value, 'table')
  $('#changeType').onchange = (e) => {
    changeType(e.target.value)
    e.target.value = draft.type
  }
  $('#filterKey').onchange = () => {
    $('#filterVal').value = ''
    const key = $('#filterKey').value,
      dated = b.cols.some((c) => c.name === key && c.type === 'date')
    if (dated && draft.dateRange?.date !== key) draft.dateRange = null
    if (!key && draft.filterKey === draft.dateRange?.date)
      draft.dateRange = null
    chartFilterUI()
    filterUpdate()
  }
  $('#filterVal').onchange = filterUpdate
  chartFilterUI()
  $$('.fields button').forEach(
    (el) =>
      (el.ondragstart = (e) =>
        e.dataTransfer.setData('text/plain', el.dataset.field)),
  )
  $('#binding').ondragover = (e) => e.preventDefault()
  $('#binding').ondrop = (e) => {
    e.preventDefault()
    useField(+e.dataTransfer.getData('text/plain'), e.target.id)
  }
  if (!original) changeType(type)
  else bindings()
}
function useField(i, id) {
  const f = b.cols[i]
  if (!f) return
  const k = ['x', 'y', 'series'].includes(id)
    ? id
    : f.type === 'number'
      ? 'y'
      : 'x'
  if (k === 'y' && draft.agg === 'count') {
    draft.agg = 'sum'
    bindings()
  }
  const s = $('#binding #' + k)
  if (!s || ![...s.options].some((o) => o.value === f.name))
    return toast(biText('当前字段不适用，请调整聚合方式或图表类型'))
  s.value = f.name
  s.dispatchEvent(new Event('change', { bubbles: true }))
}
function filterUpdate() {
  draft.filterKey = $('#filterKey').value
  draft.filterVal = $('#filterVal').closest('label').hidden
    ? ''
    : $('#filterVal').value
  syncDraft()
  preview()
}
function filterChart(c, rows) {
  return c.filterKey && c.filterVal
    ? rows.filter((r) => String(r[c.filterKey] ?? '') === c.filterVal)
    : rows
}
function saveAs() {
  filterUpdate()
  if (
    hasTimeAxis(draft) &&
    draft.axisStart &&
    draft.axisEnd &&
    draft.axisStart > draft.axisEnd
  )
    return toast(biText('时间轴结束日应在起始日之后或当天'))
  if (draft.type === 'raw' && !draft.columns.length)
    return toast(biText('至少选择一个展示列'))
  if (draft.type === 'stack' && !draft.series)
    return toast(biText('请选择系列分组'))
  modal(
    biText('保存图表'),
    `${sourceChart ? sel('saveMode', biText('保存方式'), opt({ overwrite: biText('覆盖原图表'), copy: biText('另存为新图表') })) : ''}${input('saveTitle', biText('图表名称'), draft.title)}${sel('attach', biText('添加到看板（可选）'), choose(model.boards, '', biText('不添加到看板')) + `<option value="new">${esc(biText('新建看板'))}</option>`)}<div id="newName"></div>`,
    foot('saveChart', biText('保存')),
  )
  $('#attach').onchange = (e) =>
    ($('#newName').innerHTML =
      e.target.value === 'new' ? input('newBoardName', biText('看板名称')) : '')
}
function saveChart() {
  const name = $('#saveTitle').value.trim(),
    attach = $('#attach').value
  if (!name || (attach === 'new' && !$('#newBoardName').value.trim()))
    return toast(biText('请填写名称'))
  draft.title = name
  draft.ds = b.id
  let orig = chartBy(sourceChart)
  if (orig && $('#saveMode').value === 'overwrite')
    Object.assign(orig, modified(draft))
  else {
    draft.id = uid()
    model.charts.unshift(modified(draft))
  }
  let panel = model.boards.find((x) => x.id === attach)
  if (attach === 'new') {
    panel = blankBoard($('#newBoardName').value.trim())
    model.boards.unshift(modified(panel))
  }
  if (panel && !panel.items.some((k) => k.id === draft.id)) {
    panel.items.push({ id: draft.id, width: draft.width })
    modified(panel)
  }
  persist(biText('图表已保存'))
  if (panel) showBoard(panel.id)
  else go('charts')
}
function mappingModal(charts) {
  if (!model.data.length) return toast(biText('请先创建数据集'))
  const keys = templateKeys(charts)
  template = { charts, keys }
  modal(
    biText('导入图表模板'),
    sel('target', biText('目标数据集'), choose(model.data)) +
      '<div class="pair" id="mapping"></div>',
    foot('map', biText('导入图表')),
  )
  const set = () =>
    ($('#mapping').innerHTML = keys
      .map((k, i) =>
        sel(
          'map' + i,
          esc(k),
          fields(k, biText('请选择对应列'), dsBy($('#target').value).cols),
        ),
      )
      .join(''))
  $('#target').onchange = set
  set()
}
function blankBoard(name = '') {
  return { id: uid(), name, type: 'draft', items: [], filters: {} }
}
function showBoard(id, edit = false) {
  current = structuredClone(
    model.boards.find((t) => t.id === id) || blankBoard(),
  )
  editing = edit
  view = 'dashboard'
  resetPage('boards')
  boardView()
}
function boardData(c) {
  const d = dataset(dsBy(c.ds))
  d.filters = Object.fromEntries(
    Object.entries(current.filters).filter(([k]) =>
      d.cols.some((a) => a.name === k),
    ),
  )
  const chart = {
    ...c,
    filterVal: d.cols.some(
      (column) => column.name === c.filterKey && column.type === 'date',
    )
      ? ''
      : c.filterVal,
    dateRange: current.range,
    axisStart: '',
    axisEnd: '',
  }
  return { chart, scope: dateScope(d, chart) }
}
function boardView() {
  disposePlots(main)
  const o = current,
    filterKeys = Object.keys(o.filters)
  main.innerHTML = `<div class="listTitle dashTitle"><div class="nameInput">${btn('go:boards', 'chevron-left', '', 'bare', biText('返回看板'))}${editing ? `<input id="boardTitle" aria-label="${esc(biText('看板名称'))}" placeholder="${esc(biText('输入看板名称'))}" value="${esc(o.name)}">` : `<h1>${esc(o.name)}</h1><span class="tag">${o.type === 'published' ? biText('已发布') : biText('草稿')}</span>`}</div><div class="flex">${editing ? `<select id="publish" aria-label="${esc(biText('看板状态'))}">${opt({ draft: biText('草稿'), published: biText('已发布') }, o.type)}</select>` + btn('cancelBoard', '', biText('取消')) + btn('saveBoard', 'save', biText('保存'), 'primary') : btn('refreshBoard', 'refresh-cw', '', '', biText('刷新数据')) + (dateColumns(boardSets()).length ? btn('boardDates', 'calendar-days', biText('时间区间'), o.range ? 'tinted' : '') : '') + btn('filter', 'list-filter', biText('筛选')) + btn('boardEdit', 'pencil', biText('编辑看板'), 'primary') + btn('dashMenu', 'ellipsis', '', '', biText('更多操作'))}</div></div>
 <div class="chips">${filterKeys.map((k, i) => btn('clearFilter:' + i, '', esc(k) + ' = ' + esc(biCategory(o.filters[k])) + icon('x', 13), 'chip')).join('')}${o.range ? btn('clearDates', 'calendar', esc(o.range.date + ' · ' + rangeLabel(o.range)) + icon('x', 13), 'chip') : ''}</div>
 <div class="${editing ? 'builder' : ''}"><div class="canvas" id="canvas"><div class="boardGrid ${editing ? 'editing' : ''}">${o.items.map((m, i) => dashCard(chartBy(m.id), m, i)).join('')}</div>
 ${!o.items.length ? `<div class="first blankCanvas">${emptyGraphic()}<h2>${editing ? biText('将图表拖放到这里') : biText('此看板尚未添加图表')}</h2><p>${editing ? biText('也可以点击右侧图表，将它添加到看板。') : biText('进入编辑模式，从图表库中选择图表。')}</p>${editing ? '' : btn('boardEdit', 'pencil', biText('编辑看板'), 'primary')}</div>` : ''}</div>
 ${editing ? `<aside class="sideCharts"><div class="sheetHead"><h3>${esc(biText('图表'))}</h3>${btn('newFromBoard', 'plus', '', 'bare', biText('新建图表'))}</div><input id="findChart" placeholder="${esc(biText('搜索图表'))}"><div id="library"></div></aside>` : ''}</div>`
  o.items.forEach((m, i) => {
    const data = boardData(chartBy(m.id))
    draw($('#plot' + i), data.chart, data.scope, !editing)
  })
  if (editing) {
    $('#boardTitle').oninput = (e) => (current.name = e.target.value)
    $('#publish').onchange = (e) => (current.type = e.target.value)
    $('#findChart').oninput = library
    library()
    $('[data-size]').forEach(
      (el) => (el.onchange = () => resizeCard(+el.dataset.size, el.value)),
    )
    $$('.card').forEach((el) => {
      el.ondragstart = (e) => {
        drag = { i: +el.dataset.index }
        e.dataTransfer.setData('text/plain', el.dataset.index)
      }
      el.ondragover = (e) => {
        e.preventDefault()
        el.classList.add('target')
      }
      el.ondragleave = () => el.classList.remove('target')
    })
    $('#canvas').ondragover = (e) => e.preventDefault()
    $('#canvas').ondrop = (e) => {
      e.preventDefault()
      if (!drag) return
      let k = e.target.closest('.card')?.dataset.index ?? o.items.length
      if (drag.id) insertChart(drag.id, +k)
      else {
        let [m] = o.items.splice(drag.i, 1)
        o.items.splice(+k, 0, m)
        boardView()
      }
      drag = null
    }
  }
}
function library() {
  let s = $('#findChart').value.trim().toLowerCase(),
    arr = model.charts.filter((c) => c.title.toLowerCase().includes(s))
  $('#library').innerHTML =
    arr
      .map((c) => {
        const used = current.items.some((m) => m.id === c.id)
        return `<button data-do="insert:${c.id}" ${used ? 'disabled' : 'draggable="true"'}>${icon(c.type, 20)}<span>${esc(c.title)}<small>${esc(dsBy(c.ds).name)}</small></span>${icon(used ? 'check' : 'plus', 16)}</button>`
      })
      .join('') ||
    `<div class="empty">${s ? biText('没有匹配的图表') : biText('尚未保存图表')}</div>${s ? '' : btn('newFromBoard', 'plus', biText('新建图表'), 'tinted')}`
  $$('#library button[draggable]').forEach(
    (el) =>
      (el.ondragstart = (e) => {
        drag = { id: el.dataset.do.split(':')[1] }
        e.dataTransfer.setData('text/plain', drag.id)
      }),
  )
}
function dashCard(c, m, i) {
  const k = c.type === 'kpi'
  return `<section class="card ${k ? 'kpi' : ''} span${m.width}" style="--w:${m.width};--tone:${c.color}" data-index="${i}" ${editing ? 'draggable="true"' : ''}><div class="cardtop">${editing ? icon('grip-vertical') : ''}
 <h3 title="${esc(c.title)}">${esc(c.title)}</h3>${editing ? `<select data-size="${i}" aria-label="${esc(biText('卡片宽度'))}" >${opt({ 3: '1/4', 4: '1/3', 5: '5/12', 6: '1/2', 7: '7/12', 8: '2/3', 9: '3/4', 12: biText('整行') }, String(m.width))}</select>` + btn('detach:' + i, 'x', '', 'bare', biText('移出看板')) : btn('chartMenu:' + c.id, 'ellipsis', '', 'bare', biText('图表操作'))}</div><div id="plot${i}" class="plot ${c.type}"></div></section>`
}
function resizeCard(i, w) {
  current.items[i].width = +w
  boardView()
}
function insertChart(id, at = current.items.length) {
  if (current.items.some((c) => c.id === id)) return
  current.items.splice(at, 0, { id, width: chartBy(id).width })
  boardView()
}
function saveBoard() {
  if (!current.name.trim()) return toast(biText('请填写看板名称'))
  current.name = current.name.trim()
  let o = model.boards.find((x) => x.id === current.id)
  if (o) Object.assign(o, modified(current))
  else model.boards.unshift(modified(current))
  persist(biText('看板已保存'))
  showBoard(current.id)
}
function crossFilter(k, v) {
  if (editing || !k) return
  if (current.filters[k] === v) delete current.filters[k]
  else current.filters = { ...current.filters, [k]: v }
  boardView()
}

const DAY_MS = 86400000
function monthShift(day, by) {
  const d = new Date(day + 'T00:00:00Z')
  return iso(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + by, 1))
}
function dateBounds(sets, key) {
  let min = '',
    max = ''
  for (const d of sets) {
    if (!d.cols.some((c) => c.name === key && c.type === 'date')) continue
    const [a, z] = range(d.rows, key)
    if (a && (!min || a < min)) min = a
    if (z && (!max || z > max)) max = z
  }
  return [min, max]
}
function presetRange(which, min, max) {
  let a = min,
    z = max
  if (which === 'month') a = monthShift(max, 0)
  else if (which === 'last') {
    a = monthShift(max, -1)
    z = iso(Date.parse(monthShift(max, 0)) - DAY_MS)
  } else if (which !== 'all') a = iso(Date.parse(max) - (+which - 1) * DAY_MS)
  a = a < min ? min : a
  z = z > max ? max : z
  return a <= z ? [a, z] : null
}
function dateColumns(sets) {
  const map = new Map()
  for (const d of sets)
    for (const c of d.cols) if (c.type === 'date') map.set(c.name, c)
  return [...map.values()]
}
function boardSets() {
  return [
    ...new Set(current.items.map((m) => chartBy(m.id)?.ds).filter(Boolean)),
  ].map((id) => dataset(dsBy(id)))
}
function rangeLabel(r) {
  return r ? biText('{0} 至 {1}', r.start, r.end) : biText('选择日期区间')
}
function datePicker(sets, initial, key, onSave, lockField = false) {
  const cols = dateColumns(sets)
  if (!cols.length) return toast(biText('没有可用的日期字段'))
  const dlg = document.createElement('dialog')
  dlg.className = 'dateDialog'
  dlg.setAttribute('aria-label', biText('选择日期区间'))
  document.body.append(dlg)
  let col = cols.find((c) => c.name === key)?.name || cols[0].name
  let min, max, start, end, month, single
  function showMonth(day) {
    const first = monthShift(day, 0)
    if (!min || !max) return first
    const left = monthShift(min, 0),
      right = monthShift(max, single ? 0 : -1)
    return first < left ? left : first > right ? right : first
  }
  function reset() {
    ;[min, max] = dateBounds(sets, col)
    single =
      window.matchMedia('(max-width: 670px)').matches ||
      min.slice(0, 7) === max.slice(0, 7)
    dlg.classList.toggle('oneMonth', single)
    const active = initial?.date === col ? initial : null
    start = active?.start || ''
    end = active?.end || ''
    month = showMonth(start || max || iso(Date.now()))
  }
  function calendarGrid(first) {
    const d = new Date(first + 'T00:00:00Z'),
      prefix = (d.getUTCDay() + 6) % 7
    const count = Math.round(
      (Date.parse(monthShift(first, 1)) - Date.parse(first)) / DAY_MS,
    )
    const days = Array.from({ length: count }, (_, n) => {
      const isoDay = iso(Date.parse(first) + n * DAY_MS)
      const boundary = isoDay === start || isoDay === end,
        inside = !!end && isoDay > start && isoDay < end
      return `<button type="button" data-day="${isoDay}" aria-label="${isoDay}" aria-pressed="${boundary || inside}" ${isoDay < min || isoDay > max ? 'disabled' : ''} class="${boundary ? 'edge' : inside ? 'inside' : ''}">${n + 1}</button>`
    }).join('')
    return `<section class="calendarMonth"><h3>${biMonth.format(d)}</h3><div class="dayGrid">${biWeekdays.map((day) => `<span>${day}</span>`).join('')}${'<i></i>'.repeat(prefix)}${days}</div></section>`
  }
  function renderPicker() {
    const quick = [
      ['7', biText('最近 7 天')],
      ['30', biText('最近 30 天')],
      ['month', biText('本月')],
      ['last', biText('上月')],
      ['all', biText('全部日期')],
    ]
    const both = start && end,
      days = both
        ? Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS) + 1
        : 0
    const has = !!(min && max)
    dlg.innerHTML = `<div class="modalhead"><h2>${esc(biText('选择日期区间'))}</h2><button type="button" data-cal="cancel" aria-label="${esc(biText('关闭日期选择器'))}" class="bare square">${icon('x')}</button></div>
   <div class="dateBody">
   <div class="dateField">${lockField ? `<strong>${esc(col)}</strong>` : `<select aria-label="${esc(biText('时间列'))}">${fields(col, '', cols)}</select>`}<span class="note">${has ? biText('数据范围 {0} 至 {1}', min, max) : biText('暂无有效日期')}</span></div>
   <div class="quickDates">${quick.map(([k, t]) => `<button type="button" data-period="${k}" ${has && presetRange(k, min, max) ? '' : 'disabled'}>${t}</button>`).join('')}</div>
   <div class="rangeValue" aria-live="polite"><span class="${!start || end ? 'active' : ''}">${start || biText('开始日期')}</span><b>${esc(biText('至'))}</b><span class="${start && !end ? 'active' : ''}">${end || biText('结束日期')}</span><small>${both ? biText('共 {0} 天', days) : start ? biText('请选择结束日期') : biText('请选择开始日期')}</small></div>
   <div class="dateMonths"><button type="button" data-cal="prev" class="bare square" aria-label="${esc(biText('上一个月'))}" ${month <= min.slice(0, 7) + '-01' ? 'disabled' : ''}>${icon('chevron-left')}</button>${calendarGrid(month)}${single ? '' : calendarGrid(monthShift(month, 1))}<button type="button" class="bare square" data-cal="next" aria-label="${esc(biText('下一个月'))}" ${monthShift(month, single ? 1 : 2) > max ? 'disabled' : ''}>${icon('chevron-right')}</button></div>
   <p class="note">${esc(biText('起止日均计入。快捷日期以数据中最后一天为准。'))}</p></div>
   <div class="modalfoot"><button type="button" data-cal="clear" class="bare link">${esc(biText('清除区间'))}</button><button type="button" data-cal="cancel">${esc(biText('取消'))}</button><button type="button" data-cal="ok" class="primary" ${both ? '' : 'disabled'}>${esc(biText('应用区间'))}</button></div>`
    const select = dlg.querySelector('select')
    if (select)
      select.onchange = () => {
        col = select.value
        reset()
        renderPicker()
      }
  }
  function close() {
    dlg.close()
    dlg.remove()
  }
  dlg.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  dlg.onkeydown = (e) => {
    if (e.key === 'Escape') e.stopPropagation()
  }
  dlg.onclick = (e) => {
    const p = e.target.closest('button')
    if (!p || p.disabled) return
    const { day, cal, period } = p.dataset
    if (cal === 'cancel') {
      close()
      return
    }
    if (cal === 'clear' || cal === 'ok') {
      close()
      onSave(cal === 'ok' ? { date: col, start, end } : null)
      return
    }
    if (day) {
      if (!start || end) {
        start = day
        end = ''
      } else if (day < start) {
        end = start
        start = day
      } else end = day
    }
    if (period) {
      ;[start, end] = presetRange(period, min, max)
      month = showMonth(
        monthShift(
          end,
          !single && start.slice(0, 7) !== end.slice(0, 7) ? -1 : 0,
        ),
      )
    }
    if (cal === 'prev' || cal === 'next')
      month = monthShift(month, cal === 'prev' ? -1 : 1)
    renderPicker()
  }
  reset()
  renderPicker()
  dlg.showModal()
}
function chartFilterUI() {
  const key = $('#filterKey').value,
    dated = b.cols.some((c) => c.name === key && c.type === 'date')
  const filterVal = $('#filterVal')
  // Retain an older saved equality filter until a range explicitly replaces it.
  const legacy = dated && !!filterVal.value
  filterVal.closest('label').hidden = !key || (dated && !legacy)
  const host = $('#chartDates')
  if (!dateColumns([b]).length) {
    host.hidden = true
    return
  }
  host.hidden = false
  const oldDay = legacy ? dateStr(filterVal.value) : ''
  const r =
    draft.dateRange ||
    (oldDay ? { date: key, start: oldDay, end: oldDay } : null)
  host.innerHTML = `<div class="timeFilter"><span>${esc(biText('时间区间'))}${r ? ' · ' + esc(r.date) : ''}</span><button type="button" class="rangeTrigger" aria-label="${esc(biText('选择日期区间'))}">${icon('calendar-days')}${esc(rangeLabel(r))}</button><p class="note">${esc(biText('此区间用于图表编辑预览，看板使用顶部的时间筛选。'))}</p></div>`
  host.querySelector('button').onclick = () =>
    datePicker(
      [b],
      r,
      dated ? key : r?.date || b.date,
      (period) => {
        if (dated) filterVal.value = ''
        draft.dateRange = period
        chartFilterUI()
        filterUpdate()
      },
      dated,
    )
}
function dateScope(d, c) {
  const range = c.dateRange
  const active =
    range &&
    d.cols.some(
      (column) => column.name === range.date && column.type === 'date',
    )
      ? range
      : null
  const result = scope({ ...d, rows: filterChart(c, d.rows), ...active })
  if (active && active.date === c.x && hasTimeAxis(c)) {
    result.axisRange = { start: active.start, end: active.end }
  }
  return result
}
let boardFilterRange = null
function filterModal() {
  const ds = boardSets(),
    cols = [
      ...new Map(ds.flatMap((d) => d.cols).map((c) => [c.name, c])).values(),
    ]
  if (!cols.length) return toast(biText('请先向看板添加图表'))
  const dates = dateColumns(ds),
    others = cols.filter((c) => !dates.some((f) => f.name === c.name))
  boardFilterRange = current.range || null
  modal(
    biText('筛选看板'),
    `${dates.length ? `<div class="timeFilter"><span>${esc(biText('时间区间'))}</span><button id="choosePeriod" class="rangeTrigger" aria-label="${esc(biText('选择日期区间'))}"></button></div>` : ''}
 ${others.length ? `<div class="pair">${sel('fk', biText('字段'), fields('', biText('不限制'), others))}<label>${esc(biText('等于'))}<input id="fv" list="values" placeholder="${esc(biText('选择字段值'))}"><datalist id="values"></datalist></label></div>` : ''}
 <p class="note">${esc(biText('应用于包含同名字段的图表，多个条件同时生效。'))}</p>`,
    btn('clearAll', '', biText('重置'), 'bare link') +
      foot('applyFilter', biText('应用')),
  )
  if ($('#fk'))
    $('#fk').onchange = () => {
      let k = $('#fk').value
      $('#values').innerHTML = [
        ...new Set(
          ds.flatMap((d) => d.rows.map((a) => a[k]).filter((v) => v != null)),
        ),
      ]
        .slice(0, 1000)
        .map((v) => `<option value="${esc(v)}"></option>`)
        .join('')
    }
  if ($('#choosePeriod')) {
    const sync = () =>
      ($('#choosePeriod').innerHTML =
        icon('calendar-days') +
        esc(
          (boardFilterRange ? boardFilterRange.date + ' · ' : '') +
            rangeLabel(boardFilterRange),
        ))
    $('#choosePeriod').onclick = () =>
      datePicker(ds, boardFilterRange, boardFilterRange?.date, (r) => {
        boardFilterRange = r
        sync()
      })
    sync()
  }
}
