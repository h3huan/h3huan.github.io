import { parse } from 'csv-parse/browser/esm/sync'
import { DataConversionError, isObject, parseValue, printValue, type DataValue, type StructuredFormat } from './dataValues'
import { tableLimits } from './tabularImport'

export { DataConversionError } from './dataValues'
type TableFormat = 'csv' | 'tsv' | 'markdown' | 'html'
export type DataFormat = StructuredFormat | TableFormat
export type DataInputFormat = DataFormat | 'url'
export type TableShape = 'rows' | 'records'

function structured(format: DataInputFormat): format is StructuredFormat {
  return format === 'json' || format === 'python' || format === 'yaml'
}

function checkSize(rows: number, columns: number) {
  if (rows > tableLimits.rows || columns > tableLimits.columns || rows * columns > tableLimits.cells) {
    throw new DataConversionError('limit')
  }
}

function rectangle(rows: string[][], pad = false) {
  if (!rows.length) throw new DataConversionError('shape')
  const width = rows.reduce((n, row) => Math.max(n, row.length), 0)
  if (!width) throw new DataConversionError('shape')
  checkSize(rows.length, width)
  for (const row of rows) {
    if (!pad && row.length !== width) throw new DataConversionError('rectangular')
    while (row.length < width) row.push('')
  }
  return rows
}

function toRows(value: DataValue): string[][] {
  const cell = (v: DataValue) => typeof v === 'string' ? v : printValue(v, 'json', false)
  const list = Array.isArray(value) ? value : [value]
  if (!list.length) throw new DataConversionError('shape')
  if (list.every(isObject)) {
    const columns = new Set<string>()
    for (const record of list) {
      for (const key of Object.keys(record)) columns.add(key)
      checkSize(list.length + 1, columns.size)
    }
    const names = [...columns]
    if (!names.length) throw new DataConversionError('shape')
    return [names, ...list.map(record => names.map(name => Object.hasOwn(record, name) ? cell(record[name]) : ''))]
  }
  if (list.every(Array.isArray)) return rectangle(list.map(row => row.map(cell)))
  if (list.some(v => Array.isArray(v) || isObject(v))) throw new DataConversionError('shape')
  checkSize(1, list.length)
  return [list.map(cell)]
}

function tableValue(rows: string[][], shape: TableShape): DataValue {
  if (shape === 'rows') return rows.length === 1 ? rows[0] : rows
  const [header, ...data] = rows
  if (header.some(name => !name.trim()) || new Set(header).size !== header.length) throw new DataConversionError('headers')
  // Object records repeat every header for every row. Bound the expanded size before allocating them.
  if (data.length * header.reduce((sum, key) => sum + key.length, 0) > 4 * 1024 * 1024) throw new DataConversionError('limit')
  return data.map(row => Object.fromEntries(header.map((key, column) => [key, row[column]])))
}

function parseDelimited(text: string, format: 'csv' | 'tsv') {
  const rows: string[][] = parse(text, {
    delimiter: format === 'csv' ? ',' : '\t',
    record_delimiter: ['\r\n', '\n', '\r'], relax_column_count: true,
    cast(value, context) {
      checkSize(context.records + 1, context.index + 1)
      return value
    },
  })
  return rectangle(rows, format === 'tsv')
}

function parseUrlQuery(text: string): string[][] {
  const address = text.split('#', 1)[0]
  const question = address.indexOf('?')
  const prefix = question < 0 ? address : address.slice(0, question)
  // In a bare query like next=/page?q=abc, the question mark belongs to the value.
  const startsWithAddress = /^(?:[a-z][a-z\d+.-]*:|[^=&]*\/)/i.test(prefix.trimStart())
  const bareQuery = !startsWithAddress && /[=&]/.test(prefix)
  const query = bareQuery ? address : question < 0 ? '' : address.slice(question + 1)
  const rows = [['key', 'value']]
  for (const pair of new URLSearchParams('?' + query)) {
    checkSize(rows.length + 1, 2)
    rows.push(pair)
  }
  if (rows.length === 1) throw new DataConversionError('noQuery')
  return rows
}

function delimitedText(rows: string[][], format: 'csv' | 'tsv') {
  const separator = format === 'csv' ? ',' : '\t'
  return rows.map(row => row.map(value => {
    if ((row.length === 1 && value === '') || /["\n\r]/.test(value) || value.includes(separator) || value.startsWith('\uFEFF')) {
      return '"' + value.replaceAll('"', '""') + '"'
    }
    return value
  }).join(separator)).join(format === 'csv' ? '\r\n' : '\n')
}

function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function markdownValue(cell: string) {
  // Protect literal markup before turning a real cell newline into a Markdown line break.
  return escapeHtml(cell).replaceAll('\\', '\\\\').replaceAll('|', '\\|')
    .replace(/\r\n|[\n\r]/g, '<br>').replaceAll('\t', '&#9;')
    .replace(/^ +| +$/g, spaces => '&#32;'.repeat(spaces.length))
}

function markdownText(rows: string[][]) {
  const escaped = rows.map(row => row.map(markdownValue))
  const widths = escaped[0].map((_cell, i) => escaped.reduce((max, row) => Math.max(max, Math.min(32, row[i].length)), 3))
  const line = (row: string[]) => '| ' + row.map((v, i) => v.padEnd(widths[i])).join(' | ') + ' |'
  return [line(escaped[0]), line(widths.map(n => '-'.repeat(n))), ...escaped.slice(1).map(line)].join('\n')
}

function markdownCells(line: string) {
  const cells: string[] = []
  let cell = '', endedWithPipe = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    endedWithPipe = char === '|'
    if (char === '\\' && (line[i + 1] === '\\' || line[i + 1] === '|')) cell += line[++i]
    else if (char === '|') { cells.push(cell); cell = '' }
    else cell += char
  }
  if (!endedWithPipe) cells.push(cell)
  if (line.startsWith('|')) cells.shift()
  return cells.map(v => v.trim().replace(/<br\s*\/?>/gi, '\n')
    .replaceAll('&#9;', '\t').replaceAll('&#32;', ' ').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'))
}

function parseMarkdown(text: string) {
  const rows = text.split(/\r\n|[\r\n]/).map(line => line.trim()).filter(Boolean).map(markdownCells)
  if (rows.length > 1 && rows[1].length === rows[0].length && rows[1].every(s => /^:?-+:?$/.test(s))) rows.splice(1, 1)
  return rectangle(rows)
}

function htmlText(rows: string[][]) {
  const row = (cells: string[], tag: 'th' | 'td') =>
    '    <tr>' + cells.map(v => '<' + tag + '>' + escapeHtml(v).replace(/\r\n|[\n\r]/g, '<br>') + '</' + tag + '>').join('') + '</tr>'
  return ['<table>', '  <thead>', row(rows[0], 'th'), '  </thead>', '  <tbody>',
    ...rows.slice(1).map(cells => row(cells, 'td')), '  </tbody>', '</table>'].join('\n')
}

function parseHtml(text: string) {
  // Template contents have an inert owner document. Never attach source nodes to the live document.
  const template = document.createElement('template')
  template.innerHTML = text
  const tables = template.content.querySelectorAll('table')
  if (!tables.length) throw new DataConversionError('syntax')
  if (tables.length !== 1) throw new DataConversionError('unsupported')
  const table = tables[0]
  table.querySelectorAll('script, style, iframe, template').forEach(node => node.remove())
  table.querySelectorAll('br').forEach(br => br.replaceWith('\n'))
  const rows = Array.from(table.rows, row => Array.from(row.cells, cell => {
    if (cell.colSpan !== 1 || cell.rowSpan !== 1) throw new DataConversionError('unsupported')
    return cell.textContent ?? ''
  }))
  return rectangle(rows)
}

export function convertData(raw: string, from: DataInputFormat, to: DataFormat, shape: TableShape = 'rows') {
  if (raw.length > 1024 * 1024) throw new DataConversionError('limit')
  const text = raw.replace(/^\uFEFF/, '')
  if (!text.length || ((structured(from) || from === 'url') && !text.trim())) {
    return { output: '', preview: [], previewClipped: false }
  }
  let rows: string[][] = []
  let output: string
  try {
    if (structured(from)) {
      const value = parseValue(text, from)
      if (structured(to)) {
        output = printValue(value, to)
        try { rows = toRows(value) }
        catch (error) {
          // A nested value may convert perfectly between structured formats without a rectangular projection.
          if (!(error instanceof DataConversionError)) throw error
        }
      } else rows = toRows(value)
    } else {
      if (from === 'url') rows = parseUrlQuery(text)
      else if (from === 'html') rows = parseHtml(text)
      else if (from === 'markdown') rows = parseMarkdown(text)
      else rows = parseDelimited(text, from)
      if (structured(to)) output = printValue(tableValue(rows, shape), to)
    }
    if (!structured(to)) {
      output = to === 'html' ? htmlText(rows) : to === 'markdown' ? markdownText(rows) : delimitedText(rows, to)
    }
  } catch (error) {
    if (error instanceof DataConversionError) throw error
    throw new DataConversionError(error instanceof RangeError || error instanceof ReferenceError ? 'limit' : 'syntax')
  }
  return {
    output: output!,
    preview: rows.slice(0, 51).map(row => row.slice(0, 50)),
    previewClipped: rows.length > 51 || (rows[0]?.length ?? 0) > 50,
  }
}
