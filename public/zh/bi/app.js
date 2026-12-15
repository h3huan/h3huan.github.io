async function act(el) {
  const [a, id] = el.dataset.do.split(':'),
    i = Number(id)
  switch (a) {
    case 'close':
      closeModal()
      break
    case 'go':
      go(id)
      break
    case 'newMenu':
      popup(
        el,
        btn('new:boards', 'layout-dashboard', biText('新建看板')) +
          btn('new:charts', 'chart-column', biText('新建图表')) +
          btn('new:data', 'database', biText('新建数据集')) +
          '<hr>' +
          btn('upload', 'upload', biText('上传文件到数据库')) +
          btn('new:db', 'plug', biText('连接数据库')) +
          btn('go:sql', 'square-terminal', 'SQL Lab'),
      )
      break
    case 'sqlMenu':
      popup(
        el,
        btn('go:sql', 'square-terminal', 'SQL Lab') +
          btn('go:queries', 'bookmark', biText('已保存的查询')),
      )
      break
    case 'settings':
      popup(
        el,
        btn('go:db', 'database', biText('数据库连接')) +
          btn('help', 'circle-help', biText('使用帮助')),
      )
      break
    case 'new':
      if (id === 'boards') showBoard('', true)
      if (id === 'charts') newChart()
      if (id === 'data') newDS()
      if (id === 'db') connect()
      if (id === 'queries') go('sql')
      break
    case 'open':
      if (view === 'boards') showBoard(id)
      else if (view === 'charts')
        explore(chartBy(id).ds, chartBy(id).type, chartBy(id))
      else if (view === 'data') dataModal(id)
      else if (view === 'queries') {
        let q = model.queries.find((x) => x.id === id)
        sqlText = q.sql
        lastDb = q.db
        go('sql')
      } else connect(id)
      break
    case 'star': {
      let o = model[view].find((a) => a.id === id)
      o.star = !o.star
      persist()
      list()
      break
    }
    case 'starred':
      onlyStar = !onlyStar
      el.classList.toggle('gold', onlyStar)
      list()
      break
    case 'sort':
      ascending = sortKey === id ? !ascending : true
      sortKey = id
      list()
      break
    case 'refreshList': {
      if (storageOK) await loadCatalog()
      list()
      break
    }
    case 'rename': {
      selected = id
      const item = model[view].find((x) => x.id === id),
        physical = view === 'data' && localPhysical(item)
      const note = physical
        ? biText(
            '本地表名会同步到 SQL Lab、已保存的查询和引用该表的虚拟数据集。',
          )
        : view === 'data' && item.type === 'physical'
          ? biText('仅更改数据集的显示名称，远程数据库表名保持不变。')
          : ''
      modal(
        physical ? biText('重命名本地表') : biText('重命名'),
        input(
          'rename',
          physical ? biText('数据集和表名') : biText('名称'),
          item.name,
        ) + (note ? '<p class="note">' + note + '</p>' : ''),
        foot('renamed', biText('保存')),
      )
      break
    }
    case 'renamed': {
      renameObject(view, selected, $('#rename').value)
      closeModal()
      list()
      await persist(biText('已保存'))
      break
    }
    case 'delete':
      destroy(id)
      break
    case 'confirmed':
      await pendingAction()
      closeModal()
      break
    case 'upload':
      upload()
      break
    case 'incremental':
      upload(id)
      break
    case 'pick':
      $('#file').click()
      break
    case 'import':
      await importTable()
      break
    case 'applyIncrement':
      await applyIncrement()
      break
    case 'connect':
      connect(id)
      break
    case 'testDB':
    case 'saveDB': {
      const obj = readConnection(),
        token = $('#token').value
      await gateway(
        obj,
        { sql: 'SELECT 1 AS connection_test', limit: 1 },
        token,
      )
      if (a === 'testDB') return toast(biText('连接成功'))
      if (!obj.name) return toast(biText('请输入连接名称'))
      tokens.set(obj.id, token)
      model.db = [modified(obj), ...model.db.filter((x) => x.id !== obj.id)]
      lastDb = obj.id
      persist(biText('已保存连接'))
      go('db')
      break
    }
    case 'registerDS':
      await register()
      break
    case 'join':
      joinModal()
      break
    case 'merge': {
      let left = dataset(dsBy($('#left').value)),
        right = dataset(dsBy($('#right').value)),
        name = $('#joined').value.trim()
      if (!name) return toast(biText('请填写名称'))
      let result = joinRows(
        left.rows,
        right.rows,
        $('#leftKey').value,
        $('#rightKey').value,
      )
      addDataset({
        type: 'joined',
        db: 'local',
        schema: 'main',
        name,
        rows: result.rows,
      })
      persist(biText('已匹配 {0} 行', result.matches))
      go('data')
      break
    }
    case 'refreshData':
      await refreshDataset(dsBy(id))
      persist(biText('数据已刷新'))
      list()
      break
    case 'csvDS':
      csv(b.rows, b.name)
      break
    case 'openSQL':
      lastDb = b.db
      sqlText = b.sql
      go('sql')
      break
    case 'sqlTable':
      sqlText = selectTable(dbBy(lastDb), remoteInfo[i])
      $('#statement').value = sqlText
      $('#statement').dispatchEvent(new Event('input'))
      break
    case 'run':
      await runSQL()
      break
    case 'saveQuery':
    case 'sqlDS':
      if (!sqlText.trim()) return toast(biText('请先输入 SQL'))
      modal(
        a === 'saveQuery' ? biText('保存查询') : biText('保存为虚拟数据集'),
        input(
          'sqlName',
          biText('名称'),
          a === 'saveQuery' ? biText('新查询') : biText('查询结果'),
        ),
        foot(a === 'saveQuery' ? 'saveSQL' : 'saveResult', biText('保存')),
      )
      break
    case 'saveSQL':
    case 'saveResult': {
      const name = $('#sqlName').value.trim()
      if (!name) return toast(biText('请填写名称'))
      if (a === 'saveSQL') {
        model.queries.unshift(
          modified({ id: uid(), name, db: lastDb, sql: sqlText }),
        )
        go('queries')
      } else {
        addDataset({ ...labResult, type: 'virtual', name, schema: '—' })
        go('data')
      }
      persist(biText('已保存'))
      break
    }
    case 'fromDS':
      newChart(id)
      break
    case 'pickType':
      $$('.picker button').forEach((t) =>
        t.classList.toggle('chosen', t === el),
      )
      break
    case 'explore':
      explore(
        $('#chartDS').value,
        $('.picker .chosen').dataset.do.split(':')[1],
      )
      break
    case 'useColumn':
      useField(i)
      break
    case 'editChart': {
      let c = chartBy(id)
      explore(c.ds, c.type, c)
      break
    }
    case 'updateChart':
      filterUpdate()
      toast(biText('已更新预览'))
      break
    case 'saveAs':
      saveAs()
      break
    case 'saveChart':
      saveChart()
      break
    case 'template':
      $('#json').click()
      break
    case 'exportChart': {
      let c = chartBy(id)
      download(
        JSON.stringify({ version: 1, charts: [c] }, null, 2),
        c.title + '.json',
      )
      break
    }
    case 'map': {
      const m = new Map(template.keys.map((k, j) => [k, $('#map' + j).value]))
      if ([...m.values()].some((v) => !v))
        return toast(biText('请匹配所有字段'))
      model.charts.unshift(
        ...rebind(template.charts, m).map((c) =>
          modified({ ...c, ds: $('#target').value }),
        ),
      )
      persist(biText('已导入图表'))
      go('charts')
      break
    }
    case 'editBoard':
      showBoard(id, true)
      break
    case 'boardEdit':
      editing = true
      boardView()
      break
    case 'insert':
      insertChart(id)
      break
    case 'detach':
      current.items.splice(i, 1)
      boardView()
      break
    case 'cancelBoard':
      if (model.boards.some((o) => o.id === current.id)) showBoard(current.id)
      else go('boards')
      break
    case 'saveBoard':
      saveBoard()
      break
    case 'newFromBoard': {
      if (current.name.trim()) {
        saveBoard()
        newChart()
      } else if (current.items.length) toast(biText('请先给当前看板命名'))
      else newChart()
      break
    }
    case 'dashMenu':
      popup(
        el,
        btn('full', 'maximize', biText('切换全屏')) +
          btn('print', 'printer', biText('打印 / 保存 PDF')),
      )
      break
    case 'print':
      window.print()
      break
    case 'full':
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
      break
    case 'refreshBoard': {
      const sources = [
        ...new Set(current.items.map((m) => dsBy(chartBy(m.id).ds))),
      ].filter((d) => d.sql)
      for (const d of sources) await refreshDataset(d)
      if (sources.length) await persist()
      boardView()
      toast(biText('看板已刷新'))
      break
    }
    case 'filter':
      filterModal()
      break
    case 'boardDates':
      datePicker(boardSets(), current.range, current.range?.date, (r) => {
        current.range = r
        boardView()
      })
      break
    case 'clearFilter':
      delete current.filters[Object.keys(current.filters)[i]]
      boardView()
      break
    case 'clearAll':
      current.filters = {}
      current.range = null
      closeModal()
      boardView()
      break
    case 'clearDates':
      current.range = null
      boardView()
      break
    case 'applyFilter': {
      current.range = boardFilterRange
      if ($('#fk')?.value && $('#fv')?.value)
        current.filters = {
          ...current.filters,
          [$('#fk').value]: $('#fv').value,
        }
      closeModal()
      boardView()
      break
    }
    case 'chartMenu':
      selected = id
      popup(
        el,
        btn('editChart:' + id, 'pencil', biText('编辑图表')) +
          btn('focus', 'expand', biText('放大查看')) +
          btn('exportChart:' + id, 'file-output', biText('导出图表模板')) +
          btn('chartCSV', 'download', biText('导出图表数据')),
      )
      break
    case 'focus': {
      const { chart: c, scope: data } = boardData(chartBy(selected))
      modal(
        c.title,
        `<div class="plot ${c.type}" id="focus" style="--tone:${c.color}"></div>`,
        '',
        'wide',
      )
      draw($('#focus'), c, data)
      break
    }
    case 'chartCSV': {
      const { chart: c, scope: data } = boardData(chartBy(selected))
      let rows = data.rows
      if (c.type === 'kpi') rows = [{ [c.title]: metric(rows, c) }]
      else if (c.type === 'scatter' || c.type === 'raw')
        rows = rows.map((r) =>
          Object.fromEntries(
            (c.type === 'scatter' ? [c.x, c.y] : c.columns).map((k) => [
              k,
              r[k],
            ]),
          ),
        )
      else {
        const d = chartData(c, data)
        if (d.error) return toast(d.error)
        rows = d.groups.map((g, j) =>
          Object.fromEntries([
            [c.x, g.name],
            ...d.series.map((s) => [
              s.name === c.x ? s.name + ' ' + biText('· 指标') : s.name,
              s.values[j],
            ]),
            ...(c.extra || []).map((e) => [e.title, metric(g.items, e)]),
          ]),
        )
      }
      csv(rows, c.title)
      break
    }
    case 'help':
      modal(
        biText('使用帮助'),
        `<div class="guide"><h3>${esc(biText('准备数据集'))}</h3><p>${esc(biText('在「数据集」上传文件到数据库，选择表名和 Schema。已有表可直接注册，SQL Lab 查询可以保存为虚拟数据集。'))}</p><h3>${esc(biText('探索并保存图表'))}</h3><p>${esc(biText('在「图表」选择数据集和可视化类型，把列拖到维度、指标或系列上，更新后保存。图表可以在多个看板中复用。'))}</p><h3>${esc(biText('新建看板'))}</h3><p>${esc(biText('在「看板」新建空白看板，拖入图表，调整顺序与宽度，再保存。点击分类图形可跨图表筛选同名列。'))}</p><p class="note">${esc(biText('本地数据和工作区保存在本浏览器。发布状态仅用于标记，不会公开或分享数据。远程查询使用快照，点击刷新重新查询。令牌需要在新会话重新填写。'))}<br>${esc(biText('绘图引擎 ·'))} ${window.echarts ? 'Apache ECharts ' + echarts.version : biText('离线 SVG')}</p></div>`,
      )
      break
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-do]')
  menu.hidden = true
  if (e.target.classList.contains('veil')) closeModal()
  if (el && !el.disabled) {
    el.disabled = true
    act(el)
      .catch((err) => toast(err.message))
      .finally(() => (el.disabled = false))
  }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!menu.hidden) menu.hidden = true
    else closeModal()
  }
})
window.addEventListener('scroll', () => (menu.hidden = true))
$('#file').onchange = (e) => {
  readFile(e.target.files[0])
  e.target.value = ''
}
$('#json').onchange = async (e) => {
  const f = e.target.files[0]
  e.target.value = ''
  if (!f) return
  try {
    if (f.size > 2000000) throw Error(biText('模板文件过大'))
    mappingModal(validateTemplate(JSON.parse(await f.text())))
  } catch (err) {
    toast(biText('模板导入失败 ·') + ' ' + err.message)
  }
}
function refreshColumnTypes() {
  const tableColumns = new Map()
  for (const t of model.tables) {
    const cols = infer(t.rows)
    tableColumns.set(t.id, cols)
    normalizeIdentifiers(t.rows, cols)
  }
  for (const ds of model.data) {
    if (ds.table && tableColumns.has(ds.table))
      ds.cols = tableColumns.get(ds.table)
    else if (ds.rows?.length) {
      ds.cols = infer(ds.rows)
      normalizeIdentifiers(ds.rows, ds.cols)
    }
  }
}
async function init() {
  try {
    await loadCatalog()
  } catch {
    toast(biText('浏览器存储不可用，数据仅本次有效'))
  }
  go('boards')
}
let requestedChartEngine = false
function loadChartEngine() {
  if (requestedChartEngine) return
  requestedChartEngine = true
  loadScript('./vendor/echarts.min.js')
    .then(() => {
      if (layer.innerHTML) return
      if (view === 'dashboard') boardView()
      if (view === 'explore') preview()
    })
    .catch(() => {
      // The built-in SVG renderer already displays the charts.
    })
}
init()
