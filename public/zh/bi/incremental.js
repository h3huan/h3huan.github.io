function incrementalTable(ds, catalog = model) {
  if (localPhysical(ds))
    return catalog.tables.find(
      (table) => table.id === ds.table && table.rows.length,
    )
}

function mergeIncrement(base, incoming, keys) {
  const columns = Object.keys(base[0])
  const inputColumns = Object.keys(incoming[0])
  const unknown = inputColumns.filter((column) => !columns.includes(column))
  if (unknown.length)
    throw Error(
      biText('文件包含目标数据集没有的列，请核对表头。') + unknown.join('、'),
    )
  if (!keys.length || keys.some((key) => !inputColumns.includes(key)))
    throw Error(biText('请选择文件和数据集共有的匹配键'))

  const keyFor = (row) => {
    const parts = keys.map((key) => String(row[key] ?? '').trim())
    return parts.some((part) => part === '') ? null : JSON.stringify(parts)
  }
  const changes = new Map()
  for (const [index, row] of incoming.entries()) {
    const key = keyFor(row)
    if (key === null)
      throw Error(
        biText('上传数据第 {0} 条的匹配键为空，请补齐后重试', index + 1),
      )
    changes.set(key, row)
  }

  const rows = []
  const replaced = new Set()
  let merged = 0
  for (const row of base) {
    const key = keyFor(row)
    if (!changes.has(key)) rows.push(row)
    else if (replaced.has(key)) merged++
    else {
      rows.push({ ...row, ...changes.get(key) })
      replaced.add(key)
    }
  }
  for (const [key, row] of changes) {
    if (!replaced.has(key)) {
      rows.push(
        Object.fromEntries(
          columns.map((column) => [
            column,
            Object.hasOwn(row, column) ? (row[column] ?? null) : null,
          ]),
        ),
      )
    }
  }
  return {
    rows,
    replaced: replaced.size,
    added: changes.size - replaced.size,
    merged,
    repeated: incoming.length - changes.size,
  }
}

function incrementalSummary({ replaced, added, merged, repeated }) {
  const notes = [
    biText(
      '覆盖 {0} 条，新增 {1} 条',
      numFmt.format(replaced),
      numFmt.format(added),
    ),
  ]
  if (merged)
    notes.push(
      biText('合并原表中被匹配到的 {0} 条重复记录', numFmt.format(merged)),
    )
  if (repeated)
    notes.push(
      biText('文件有 {0} 条重复记录，同键取最后一条', numFmt.format(repeated)),
    )
  const period = biLanguage === 'zh' ? '。' : '.'
  return notes.join(period + ' ') + period
}

function previewIncrement() {
  const host = $('#incrementalMatch')
  const action = $('[data-do="applyIncrement"]')
  const table = incrementalTable(dsBy(importing.datasetId))
  const columns = Object.keys(table?.rows[0] || {})
  const candidates = Object.keys(importing.rows[0]).filter((column) =>
    columns.includes(column),
  )
  importing.keys = importing.keys.filter((key) => candidates.includes(key))
  host.innerHTML = `<fieldset class="incrementKeys">
  <legend>${esc(biText('匹配键'))}</legend>
  <div class="checks">${candidates.map((key) => `<label><input type="checkbox" name="matchKey" value="${esc(key)}" ${importing.keys.includes(key) ? 'checked' : ''}>${esc(key)}</label>`).join('')}</div>
  <p class="note">${esc(biText('可选择一列或多列。文件里有的列会覆盖同键记录，缺少的列保留原值。'))}</p>
  <p id="incrementSummary" class="note" role="status"></p>
  </fieldset>`
  const showSummary = () => {
    importing.keys = [...host.querySelectorAll('input:checked')].map(
      (input) => input.value,
    )
    const summary = $('#incrementSummary')
    action.disabled = true
    summary.classList.remove('danger')
    if (!table || !candidates.length) {
      summary.textContent = biText(
        '文件与目标数据集没有可匹配的列，请检查表头。',
      )
      return
    }
    if (!importing.keys.length) {
      summary.textContent = biText('请选择匹配键以查看预计更新数量。')
      return
    }
    try {
      summary.textContent = incrementalSummary(
        mergeIncrement(table.rows, importing.rows, importing.keys),
      )
      action.disabled = false
    } catch (err) {
      summary.textContent = err.message
      summary.classList.add('danger')
    }
  }
  host.onchange = showSummary
  showSummary()
}

async function applyIncrement() {
  const { datasetId, rows, keys } = importing
  const dialog = $('.modal')
  if (!storageOK)
    throw Error(biText('浏览器存储暂时不可用，请先恢复工作区保存'))
  let saved
  try {
    saved = await storage('updateCatalog', (catalog) => {
      const target = catalog?.data.find((ds) => ds.id === datasetId)
      const table = incrementalTable(target, catalog)
      if (!table) throw Error(biText('目标数据集已不存在，请刷新列表'))
      const result = mergeIncrement(table.rows, rows, keys)
      table.rows = result.rows
      const cols = infer(table.rows)
      for (const ds of catalog.data) {
        if (ds.table === table.id) modified(Object.assign(ds, { cols }))
      }
      target.incrementalKeys = keys
      return { catalog, message: incrementalSummary(result) }
    })
  } catch (err) {
    if (err?.name === 'QuotaExceededError')
      throw Error(biText('浏览器存储空间不足，增量更新未保存'))
    throw err || Error(biText('增量更新未保存，请重试'))
  }
  model = saved.catalog
  if (dialog.isConnected) go('data')
  toast(saved.message)
}
