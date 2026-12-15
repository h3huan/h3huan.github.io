let remoteInfo = [],
  liveRequest = 0
const dbOptions = (id, upload = false) =>
  choose(
    connections().filter((c) => !upload || c.upload),
    id,
  )
function connect(id) {
  const db = dbBy(id) || {}
  if (id === 'local') return upload()
  selected = id
  modal(
    id ? biText('编辑数据库连接') : biText('连接数据库'),
    `${input('dbName', biText('显示名称'), db.name || '')}${sel('dialect', biText('数据库类型'), opt({ PostgreSQL: 'PostgreSQL', MySQL: 'MySQL', SQLite: 'SQLite' }, db.dialect))}
 ${input('endpoint', biText('自有 SQL 网关 URL'), db.url || '', 'url')}
 ${input('token', biText('网关访问令牌（仅本次会话）'), tokens.get(id) || '', 'password')}
 <label class="inline"><input type="checkbox" id="allowUpload" ${db.upload ? 'checked' : ''}>${esc(biText('允许上传文件到数据库'))}</label>
 <p class="note">${esc(biText('远程数据库需要你自行运行 SQL 网关。数据库密码在网关配置，上传需要单独启用写入权限。'))}</p>`,
    btn('testDB', 'plug', biText('测试连接'), 'bare link') +
      foot('saveDB', biText('保存连接')),
  )
  $('#token').autocomplete = 'off'
  $('#endpoint').placeholder = 'https://bi.example.com/api/query'
}
function readConnection() {
  let url = new URL($('#endpoint').value)
  if (
    (url.protocol !== 'https:' &&
      !(
        url.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(url.hostname)
      )) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error(biText('请输入不含密码和查询参数的 HTTPS 网关地址'))
  return {
    id: selected || uid(),
    url: url.href,
    name: $('#dbName').value.trim(),
    dialect: $('#dialect').value,
    upload: $('#allowUpload').checked,
  }
}
async function gateway(db, payload, token = tokens.get(db.id)) {
  const r = await fetch(db.url, {
    method: 'POST',
    redirect: 'error',
    credentials: 'omit',
    signal: AbortSignal.timeout(30000),
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(payload),
  })
  const out = await r.json()
  if (!r.ok || out.error) throw Error(out.error || biText('查询失败'))
  return out
}
function dbType(k, cols) {
  return cols.find((c) => c.name === k)?.type === 'number' ? 'REAL' : 'TEXT'
}
const quote = (s, db) =>
  db.dialect === 'MySQL'
    ? '`' + s.replaceAll('`', '``') + '`'
    : '"' + s.replaceAll('"', '""') + '"'
const scriptLoads = new Map()
function loadScript(src) {
  if (!scriptLoads.has(src)) {
    const ready = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = new URL(src, biAssetRoot).href
      script.onload = resolve
      script.onerror = () => {
        scriptLoads.delete(src)
        script.remove()
        reject(new Error(biText('组件加载失败，请重试')))
      }
      document.head.append(script)
    })
    scriptLoads.set(src, ready)
  }
  return scriptLoads.get(src)
}

let sqlModule
async function localQuery(sql) {
  if (!sqlModule) {
    sqlModule = loadScript('./vendor/sql-wasm.js')
      .then(() =>
        window.initSqlJs({
          locateFile: (file) => new URL('./vendor/' + file, biAssetRoot).href,
        }),
      )
      .catch((error) => {
        sqlModule = undefined
        throw error
      })
  }
  const sqlite = await sqlModule
  let db = new sqlite.Database()
  try {
    for (let t of model.tables) {
      const cols = infer(t.rows),
        keys = cols.map((c) => c.name),
        q = (k) => quote(k, localDB)
      db.run(
        `CREATE TABLE ${q(t.name)} (${keys.map((k) => q(k) + ' ' + dbType(k, cols)).join(',')})`,
      )
      const stmt = db.prepare(
        `INSERT INTO ${q(t.name)} VALUES (${keys.map(() => '?').join(',')})`,
      )
      db.run('BEGIN')
      for (let row of t.rows)
        stmt.run(keys.map((k, i) => columnValue(row[k], cols[i].type)))
      stmt.free()
      db.run('COMMIT')
    }
    db.run('PRAGMA query_only=ON')
    if (
      !/^(SELECT|WITH)\s/i.test(sql) ||
      /\b(RECURSIVE|load_extension|randomblob|zeroblob)\b|;/i.test(
        sql.replace(/;$/, ' '),
      )
    )
      throw Error(biText('请执行单条只读 SQL 查询'))
    const result = db.exec(
      'SELECT * FROM (' +
        sql.replace(/;$/, '') +
        ') AS query_result LIMIT 10001',
    )[0]
    if (!result) return { rows: [] }
    return {
      rows: result.values
        .slice(0, 10000)
        .map((r) =>
          Object.fromEntries(result.columns.map((k, i) => [k, r[i]])),
        ),
      truncated: result.values.length > 10000,
    }
  } finally {
    db.close()
  }
}
async function execute(db, sql) {
  const out =
    db.id === 'local'
      ? await localQuery(sql.trim())
      : await gateway(db, { sql, limit: 10000 })
  if (
    !Array.isArray(out.rows) ||
    out.rows.some((r) => !r || typeof r !== 'object' || Array.isArray(r))
  )
    throw Error(biText('查询网关应返回 rows 对象数组'))
  normalizeIdentifiers(out.rows, infer(out.rows))
  if (out.rows.length > 10000) {
    out.rows = out.rows.slice(0, 10000)
    out.truncated = true
  }
  return out
}
async function tables(db) {
  if (db.id === 'local') return model.tables
  const sql =
    db.dialect === 'SQLite'
      ? `SELECT 'main' AS schema_name,name AS table_name FROM sqlite_master WHERE type='table'`
      : db.dialect === 'MySQL'
        ? `SELECT TABLE_SCHEMA AS schema_name,TABLE_NAME AS table_name FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE()`
        : `SELECT table_schema AS schema_name,table_name FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema')`
  return (await execute(db, sql)).rows.map((r, i) => ({
    id: 'r' + i,
    schema: r.schema_name,
    name: r.table_name,
  }))
}
function selectTable(db, t) {
  return `SELECT * FROM ${quote(t.schema, db)}.${quote(t.name, db)}`
}
function upload(datasetId) {
  const ds = dsBy(datasetId)
  if (datasetId && !incrementalTable(ds))
    return toast(biText('请选择已导入的本地数据集'))
  modal(
    ds ? biText('增量上传') : biText('上传文件到数据库'),
    `<button id="drop" data-do="pick">${icon('file-up', 36)}<strong>${esc(biText('选择文件或拖放到此处'))}</strong><span>${esc(biText('XLSX、CSV 或 TSV · 最大 30 MB'))}</span></button><p class="note">${ds ? esc(biText('更新数据集 {0}。选择文件后指定匹配键。', ds.name)) : biText('上传后可以将数据表注册为数据集。只有开启文件上传的数据库可供选择。')}</p>`,
  )
  const drop = $('#drop')
  if (ds) drop.dataset.datasetId = ds.id
  drop.ondragover = (e) => {
    e.preventDefault()
    drop.classList.add('chosen')
  }
  drop.ondragleave = () => drop.classList.remove('chosen')
  drop.ondrop = (e) => {
    e.preventDefault()
    readFile(e.dataTransfer.files[0])
  }
}
let fileReadAttempt = 0
async function readFile(f) {
  if (!f) return
  const attempt = ++fileReadAttempt
  const drop = $('#drop')
  const datasetId = drop?.dataset.datasetId || ''
  try {
    if (f.size > 30 * 1024 * 1024)
      throw Error(biText('文件超过 30 MB，请拆分后上传'))
    await loadScript('./vendor/xlsx.full.min.js')
    const bytes = await f.arrayBuffer()
    if (attempt !== fileReadAttempt || (drop && !drop.isConnected)) return
    const ds = dsBy(datasetId)
    if (datasetId && !incrementalTable(ds))
      return toast(biText('目标本地数据集已不存在'))
    importing = {
      name: f.name,
      bytes,
      book: readBook(bytes, f.name),
      datasetId,
      keys: ds?.incrementalKeys || [],
    }
    const destination = ds
      ? `<p class="note">${esc(biText('数据集'))} <strong>${esc(ds.name)}</strong></p>`
      : `<div class="pair">${sel('upDB', biText('数据库'), dbOptions('local', true))}<div id="schemaBox">${input('upSchema', 'Schema', 'main')}</div></div>
  <div class="pair">${input('tableName', biText('表名'), f.name.replace(/\.[^.]+$/, ''))}${sel('exists', biText('表已存在时'), opt({ fail: biText('终止上传'), append: biText('追加数据'), replace: biText('替换表数据') }))}</div>`
    modal(
      ds ? biText('增量上传') : biText('上传文件到数据库'),
      `${destination}<details open><summary>${esc(biText('文件设置 ·'))} ${esc(f.name)}</summary><div class="pair">${
        /\.xlsx$/i.test(f.name)
          ? sel(
              'sheetName',
              biText('工作表'),
              fields(
                '',
                null,
                importing.book.SheetNames.map((name) => ({ name })),
              ),
            )
          : sel(
              'encoding',
              biText('字符编码'),
              opt({
                auto: biText('自动识别'),
                'utf-8': 'UTF-8',
                gb18030: 'GBK / GB18030',
                'utf-16le': 'UTF-16 LE',
              }),
            )
      }<div class="headerChoice">${input('headerRow', biText('表头所在行'), 1, 'number')}<button type="button" id="detectHeader" class="tinted">${esc(biText('自动识别'))}</button></div></div></details>
  ${ds ? '<div id="incrementalMatch"></div>' : `<label class="inline"><input id="register" type="checkbox" checked>${esc(biText('同时注册为数据集'))}</label>`}<div id="importPreview"></div>`,
      ds
        ? foot('applyIncrement', biText('确认更新'))
        : foot('import', biText('上传')),
      'wide',
    )
    if (!ds) {
      $('#upSchema').readOnly = true
      $('#upDB').onchange = () => {
        let db = dbBy($('#upDB').value)
        $('#upSchema').value =
          db.id === 'local'
            ? 'main'
            : db.dialect === 'PostgreSQL'
              ? 'public'
              : ''
        $('#upSchema').readOnly = db.id === 'local'
        $('#exists').disabled = db.id !== 'local'
        $('#exists').value = 'fail'
      }
    }
    $('#detectHeader').onclick = () => previewImport(true)
    $('#headerRow').min = '1'
    $('#headerRow').step = '1'
    $('.modalbody').onchange = (e) => {
      const key = e.target.id
      if (key === 'encoding')
        importing.book = readBook(bytes, f.name, e.target.value)
      if (key === 'encoding' || key === 'sheetName') previewImport(true)
      if (key === 'headerRow') previewImport(false)
    }
    previewImport(true)
  } catch (e) {
    toast(biText('解析失败 ·') + ' ' + e.message)
  }
}
function previewImport(auto = true) {
  const field = $('#headerRow'),
    target = $('#importPreview')
  importing.rows = null
  try {
    const book = importing.book,
      sheet = $('#sheetName')?.value || book.SheetNames[0]
    if (auto) {
      importing.detected = detectHeaderRow(book, sheet)
      field.value = importing.detected
    }
    const header = Number(field.value),
      detected = importing.detected
    const rows = sheetRows(book, sheet, header)
    importing.rows = rows
    const cols = infer(rows),
      skipped = cols
        .filter((c) => c.ignored)
        .map((c) => esc(c.name) + ' (' + numFmt.format(c.ignored) + ')')
    const note = skipped.length
      ? `<p class="note">${esc(biText('以下列含非数值内容，计算时将跳过这些值。'))}` +
        ' ' +
        skipped.join(', ') +
        '</p>'
      : ''
    const headerHint = biText(
      header === detected
        ? '自动识别第 {0} 行为表头。'
        : '手动指定第 {0} 行为表头。',
      header,
    )
    const suggested =
      header === detected ? '' : biText('建议使用第 {0} 行。', detected)
    target.innerHTML =
      `<div class="headerHint">${icon('table', 16)}<span>${esc([headerHint, suggested].filter(Boolean).join(' '))}</span></div>` +
      note +
      `<p class="note">${esc(biText('{0} 行 · {1} 列', numFmt.format(rows.length), Object.keys(rows[0]).length))} · ${esc(biText('预览前 {0} 行', 6))}</p>` +
      sample(rows.slice(0, 6), cols)
    if (importing.datasetId) previewIncrement()
  } catch (e) {
    target.textContent = e.message
    if (importing.datasetId) {
      $('#incrementalMatch').replaceChildren()
      $('[data-do="applyIncrement"]').disabled = true
    }
  }
}
function checkColumns(rows, old) {
  const keys = Object.keys(rows[0])
  if (old.some((k) => !keys.includes(k.name)))
    throw Error(biText('新数据缺少原表字段，请换用新表名，以免破坏已关联图表'))
}
async function importTable() {
  let rows = importing.rows,
    db = dbBy($('#upDB').value),
    schema = $('#upSchema').value.trim(),
    name = $('#tableName').value.trim(),
    mode = $('#exists').value,
    reg = $('#register').checked
  if (!name || !schema || !rows?.length)
    return toast(biText('请确认表名、Schema 和工作表'))
  if (db.id !== 'local') {
    confirmAction(
      biText('上传到远程数据库'),
      biText(
        '将 {0} 行数据写入 {1} 的 {2}，只创建新表。',
        rows.length,
        db.name,
        schema + '.' + name,
      ),
      async () => {
        const cols = infer(rows)
        const values = rows.map((row) =>
          Object.fromEntries(
            cols.map((c) => [c.name, columnValue(row[c.name], c.type)]),
          ),
        )
        await gateway(db, {
          action: 'upload',
          schema,
          name,
          rows: values,
          columnTypes: cols.map((c) => c.type),
        })
        if (reg)
          addDataset({
            db: db.id,
            schema,
            name,
            type: 'physical',
            rows: rows.slice(0, 10000),
            truncated: rows.length > 10000,
            sql: selectTable(db, { schema, name }),
          })
        await persist(biText('已上传到数据库'))
        go('data')
      },
      biText('创建并上传'),
    )
    return
  }
  if (!validLocalName(name))
    return toast(biText('表名不能包含空字符或以 sqlite_ 开头'))
  let t = model.tables.find((t) => tableKey(t.name) === tableKey(name))
  if (t) {
    if (mode === 'fail')
      return toast(biText('表已存在，请修改表名或选择处理方式'))
    checkColumns(rows, infer(t.rows))
    if (
      mode === 'append' &&
      Object.keys(t.rows[0]).length !== Object.keys(rows[0]).length
    )
      return toast(biText('追加数据时列名必须一致'))
  }
  const finish = () => {
    if (!t) {
      t = { id: uid(), name, schema, rows }
      model.tables.push(t)
    } else {
      t.rows = mode === 'append' ? t.rows.concat(rows) : rows
    }
    for (let ds of model.data.filter((x) => x.table === t.id)) {
      ds.cols = infer(t.rows)
      modified(ds)
    }
    if (reg && !model.data.some((d) => d.table === t.id))
      addDataset({
        db: db.id,
        schema,
        name: t.name,
        type: 'physical',
        table: t.id,
      })
    persist(
      reg
        ? biText('上传完成，数据集已就绪')
        : biText('数据表已保存，可在新建数据集中选择'),
    )
    go('data')
  }
  if (t && mode === 'replace')
    return confirmAction(
      biText('替换表数据'),
      biText(
        '替换 {0} 的 {1} 行记录？引用该表的图表会同步变化。',
        t.name,
        t.rows.length,
      ),
      finish,
      biText('确认替换'),
    )
  finish()
}
function addDataset(d) {
  d.id = uid()
  const rows = dataset(d).rows
  d.cols = infer(rows)
  normalizeIdentifiers(rows, d.cols)
  model.data.unshift(modified(d))
  return d
}
function newDS() {
  modal(
    biText('新建数据集'),
    `${sel('regDB', biText('数据库'), dbOptions(lastDb))}${sel('regSchema', 'Schema', '')}${sel('regTable', biText('数据表'), '')}<p class="note" id="regInfo"></p><div class="flex">${btn('upload', 'upload', biText('上传文件'), 'bare link')}${btn('go:sql', 'square-terminal', biText('打开 SQL Lab'), 'bare link')}</div>`,
    foot('registerDS', biText('创建数据集')),
  )
  $('#regDB').onchange = fetchTables
  $('#regSchema').onchange = fillTables
  fetchTables()
}
async function fetchTables() {
  let req = ++liveRequest,
    db = dbBy($('#regDB').value)
  remoteInfo = []
  $('#regSchema').innerHTML = ''
  $('#regTable').innerHTML = ''
  $('#regInfo').textContent = biText('正在读取数据表…')
  try {
    let arr = await tables(db)
    if (req !== liveRequest || !$('#regDB')) return
    remoteInfo = arr
    $('#regSchema').innerHTML = fields(
      '',
      null,
      [...new Set(arr.map((t) => t.schema))].map((name) => ({ name })),
    )
    $('#regInfo').textContent = arr.length
      ? biText('选择一张已有的数据表作为物理数据集。')
      : biText('当前数据库暂无可用表，请先上传文件。')
    fillTables()
  } catch (e) {
    if ($('#regInfo')) $('#regInfo').textContent = e.message
  }
}
function fillTables() {
  $('#regTable').innerHTML = choose(
    remoteInfo.filter((t) => t.schema === $('#regSchema').value),
  )
}
async function register() {
  let db = dbBy($('#regDB').value),
    t = remoteInfo.find((t) => t.id === $('#regTable').value)
  if (!t) return toast(biText('请先选择数据表'))
  if (
    model.data.some(
      (d) =>
        d.db === db.id &&
        d.schema === t.schema &&
        (d.table === t.id || d.sql === selectTable(db, t)),
    )
  )
    return toast(biText('此表已注册'))
  let ds = { db: db.id, schema: t.schema, name: t.name, type: 'physical' }
  if (db.id === 'local') ds.table = t.id
  else {
    ds.sql = selectTable(db, t)
    const r = await execute(db, ds.sql)
    if (!r.rows.length) return toast(biText('该数据表没有记录'))
    ds.rows = r.rows
    ds.truncated = r.truncated
  }
  addDataset(ds)
  persist(biText('已创建数据集'))
  go('data')
}
function dataModal(id) {
  selected = id
  b = dataset(dsBy(id))
  modal(
    b.name,
    `<p class="note">${esc(dbBy(b.db)?.name)} / ${esc(b.schema)} · ${esc(biText('{0} 行 · {1} 列', b.rows.length, b.cols.length))}${b.truncated ? ' ' + biText('· 仅前 10,000 行') : ''}</p>
 <div class="flex">${incrementalTable(b) ? btn('incremental:' + id, 'upload', biText('增量上传')) : ''}${b.sql ? btn('openSQL', 'square-terminal', biText('在 SQL Lab 中打开')) : ''}${btn('csvDS', 'download', biText('导出 CSV'))}</div>
 <div class="previewTable">${sample(b.rows.slice(0, 100), b.cols)}</div><p class="note">${esc(biText('预览前 100 行'))}</p>`,
    btn('close', '', biText('关闭')) +
      btn('fromDS:' + id, 'plus', biText('新建图表'), 'primary'),
    'wide',
  )
}
async function refreshDataset(ds) {
  const r = await execute(dbBy(ds.db), ds.sql)
  if (!r.rows.length) throw Error(biText('查询无结果，原数据保持不变'))
  checkColumns(r.rows, ds.cols)
  ds.cols = infer(r.rows)
  ds.rows = normalizeIdentifiers(r.rows, ds.cols)
  ds.truncated = r.truncated
  modified(ds)
}
function joinModal() {
  if (model.data.length < 2) return toast(biText('请先创建两个数据集'))
  modal(
    biText('关联表'),
    `<div class="pair">${sel('left', biText('左表'), choose(model.data))}${sel('right', biText('右表'), choose(model.data, model.data[1].id))}${sel('leftKey', biText('左表关联列'), '')}${sel('rightKey', biText('右表唯一键'), '')}</div>${input('joined', biText('新数据集名称'), biText('关联结果'))}<p class="note">${esc(biText('按共同列执行左连接，保留所有左表记录。结果另存为独立快照。'))}</p>`,
    foot('merge', biText('创建数据集')),
  )
  for (const k of ['left', 'right']) {
    let el = $('#' + k)
    el.onchange = () =>
      ($('#' + k + 'Key').innerHTML = fields('', null, dsBy(el.value).cols))
    el.onchange()
  }
}
function lab() {
  labResult = null
  if (!dbBy(lastDb)) lastDb = 'local'
  main.innerHTML = `<div class="lab"><aside><h3>${esc(biText('数据库'))}</h3>${sel('labDB', '', dbOptions(lastDb))}${btn('new:db', 'plug', biText('连接数据库'), 'bare link')}<hr><h3>${esc(biText('数据表'))}</h3><div id="labTables"></div></aside><section class="panel"><div class="sheetHead"><h2>SQL Lab</h2>${btn('saveQuery', 'save', biText('保存查询'))}</div><textarea id="statement" rows="9" spellcheck="false" placeholder="${esc(biText('输入 SELECT 查询，或选择左侧数据表'))}">${esc(sqlText)}</textarea><div class="sheetHead">${btn('run', 'play', biText('运行'), 'primary')}<span class="note">${esc(biText('最多 10,000 行'))}</span></div><hr><div class="sheetHead"><h3>${esc(biText('查询结果'))}</h3><div id="labSave"></div></div><div id="labRows" class="empty">${esc(biText('执行查询后，可将结果保存为虚拟数据集'))}</div></section></div>`
  $('#labDB').onchange = () => {
    lastDb = $('#labDB').value
    sqlText = ''
    lab()
  }
  $('#statement').oninput = (e) => {
    sqlText = e.target.value
    $('#labSave').innerHTML = ''
    labResult = null
  }
  refreshLab()
}
async function refreshLab() {
  let el = $('#labTables')
  el.textContent = biText('加载中…')
  try {
    let arr = await tables(dbBy(lastDb))
    if (!el.isConnected) return
    remoteInfo = arr
    el.innerHTML =
      arr
        .map((t, i) =>
          btn(
            'sqlTable:' + i,
            'table',
            esc(t.schema + '.' + t.name),
            '',
            t.schema + '.' + t.name,
          ),
        )
        .join('') || `<p class="note">${esc(biText('暂无数据表'))}</p>`
  } catch (e) {
    el.textContent = e.message
  }
}
async function runSQL() {
  const sql = $('#statement').value.trim(),
    db = dbBy(lastDb),
    el = $('#labRows')
  if (!sql) return toast(biText('请填写 SQL 语句'))
  $('#labSave').innerHTML = ''
  el.className = 'empty'
  el.textContent = biText('查询中…')
  try {
    const r = await execute(db, sql)
    if (!el.isConnected) return
    labResult = { ...r, sql, db: db.id }
    el.className = ''
    el.innerHTML =
      `<p class="note">${esc(biText('{0} 行', r.rows.length))}${r.truncated ? ' ' + esc(biText('（已截取）')) : ''} · ${esc(biText('预览前 {0} 行', 100))}</p>` +
      sample(r.rows.slice(0, 100), infer(r.rows))
    if (r.rows.length && sql === $('#statement').value.trim())
      $('#labSave').innerHTML = btn(
        'sqlDS',
        'database',
        biText('保存为数据集'),
        'primary',
      )
  } catch (e) {
    el.textContent = e.message
  }
}
