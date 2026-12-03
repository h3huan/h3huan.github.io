import { unzipSync, zipSync, type Unzipped } from 'fflate'
import { SaxesParser, type SaxesTagPlain } from 'saxes'
import { read, utils, type CellObject } from 'xlsx'
import { checkTableSize, TableImportError, tableLimits, type WorkbookSource } from './tabularImport'

function xmlText(bytes: Uint8Array | undefined): string {
  if (!bytes) throw new TableImportError('workbook')
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
    : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8'
  return new TextDecoder(encoding, { fatal: true }).decode(bytes)
}

function xmlParser() {
  const parser = new SaxesParser({ xmlns: false, position: false })
  parser.on('doctype', () => { throw new TableImportError('workbook') })
  return parser
}

function visitElements(bytes: Uint8Array | undefined, visit: (tag: SaxesTagPlain) => void) {
  const parser = xmlParser()
  parser.on('opentag', visit)
  parser.write(xmlText(bytes)).close()
}

function localName(qualified: string) { return qualified.slice(qualified.lastIndexOf(':') + 1) }

function workbookParts(bytes: Uint8Array) {
  let expanded = 0, entries = 0
  const seen = new Set<string>()
  return unzipSync(bytes, { filter(entry) {
    expanded += entry.originalSize
    if (expanded > tableLimits.expandedBytes || ++entries > 1024) throw new TableImportError('limit')
    if (entry.name.startsWith('/') || entry.name.includes('\\') || entry.name.split('/').some(part => part === '..')
      || seen.has(entry.name) || entry.name === '__proto__') throw new TableImportError('workbook')
    seen.add(entry.name)
    if (/vbaProject\.bin$/i.test(entry.name)) throw new TableImportError('unsupported')
    return /\.(xml|rels)$/i.test(entry.name)
  } })
}

// Only the workbook library reads cell values. The package manifest links user-facing sheet names
// to their XML parts so we can validate dimensions and formula caches before asking it to read.
function worksheetIndex(files: Unzipped) {
  let book = ''
  visitElements(files['[Content_Types].xml'], tag => {
    if (localName(tag.name) !== 'Override') return
    if (tag.attributes.ContentType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml')
      book = tag.attributes.PartName.replace(/^\//, '')
  })
  if (!book) throw new TableImportError('workbook')
  const split = book.lastIndexOf('/') + 1
  const rels = book.slice(0, split) + '_rels/' + book.slice(split) + '.rels'
  const paths = new Map<string, string>()
  visitElements(files[rels], tag => {
    const { Type, Id, Target, TargetMode } = tag.attributes
    if (localName(tag.name) !== 'Relationship' || !Type?.endsWith('/worksheet') || TargetMode === 'External') return
    const root = 'https://xlsx.invalid/'
    const part = new URL(Target, root + book)
    if (part.origin !== new URL(root).origin || part.search || part.hash) throw new TableImportError('workbook')
    paths.set(Id, decodeURIComponent(part.pathname.slice(1)))
  })
  const sheets: { name: string; path: string }[] = []
  visitElements(files[book], tag => {
    if (localName(tag.name) !== 'sheet') return
    const relId = Object.entries(tag.attributes).find(([name]) => name.endsWith(':id'))?.[1]
    const path = relId && paths.get(relId)
    if (path) {
      if (!Object.hasOwn(files, path)) throw new TableImportError('workbook')
      sheets.push({ name: tag.attributes.name, path })
    }
  })
  if (!sheets.length) throw new TableImportError('workbook')
  return sheets
}

function inspectWorksheet(bytes: Uint8Array) {
  let row = 0, col = 0, height = 0, width = 0
  let declaredHeight = 0, declaredWidth = 0
  let cellType = '', inCell = false, formula = false, inValue = false, hasValue = false, nonemptyValue = false
  const parser = xmlParser()
  parser.on('opentag', tag => {
    const name = localName(tag.name)
    if (name === 'dimension' && tag.attributes.ref) {
      const { e } = utils.decode_range(tag.attributes.ref)
      declaredHeight = e.r + 1
      declaredWidth = e.c + 1
      checkTableSize(declaredHeight, declaredWidth)
    } else if (name === 'row') {
      row = tag.attributes.r ? Number(tag.attributes.r) : row + 1
      col = 0
      height = Math.max(height, row)
      checkTableSize(height, width)
    } else if (name === 'c') {
      const address = tag.attributes.r ? utils.decode_cell(tag.attributes.r) : { r: row - 1, c: col }
      col = address.c + 1
      height = Math.max(height, address.r + 1)
      width = Math.max(width, col)
      checkTableSize(height, width)
      cellType = tag.attributes.t ?? 'n'
      inCell = true
      formula = inValue = hasValue = nonemptyValue = false
    } else if (inCell && name === 'f') {
      formula = true
    } else if (inCell && name === 'v') {
      inValue = hasValue = true
    }
  })
  function valueContent(text: string) { if (inValue && text.length) nonemptyValue = true }
  parser.on('text', valueContent)
  parser.on('cdata', valueContent)
  parser.on('closetag', tag => {
    const name = localName(tag.name)
    if (name === 'v') inValue = false
    if (name === 'c') {
      // SheetJS supplies zero for some uncalculated formulas. Require a genuine stored value.
      if (formula && (!hasValue || (!nonemptyValue && cellType !== 'str'))) throw new TableImportError('formula')
      inCell = false
    }
  })
  parser.write(xmlText(bytes)).close()
  if (!height && !width) throw new TableImportError('empty')
  const rows = Math.max(declaredHeight, height), columns = Math.max(declaredWidth, width, 1)
  checkTableSize(rows, columns)
  return { rows, columns }
}

function displayValue(cell: CellObject | undefined): string {
  if (!cell || cell.t === 'z' || cell.v == null) return ''
  if (cell.t === 's') return String(cell.v)
  // The General display renderer can shorten precise numbers even with a wide column.
  if (cell.t === 'n' && (!cell.z || cell.z === 'General')) return String(cell.v)
  return cell.w ?? utils.format_cell(cell)
}

function readWorksheet(files: Unzipped, allSheets: { name: string; path: string }[], index: number) {
  const sheet = allSheets[index]
  if (!sheet) throw new TableImportError('workbook')
  const { rows, columns } = inspectWorksheet(files[sheet.path])
  // Use only validated, size-bounded XML. Keep embedded media and unrelated sheets out of the reader.
  const otherSheets = new Set(allSheets.filter(item => item !== sheet).map(item => item.path))
  const needed = Object.fromEntries(Object.entries(files).filter(([path]) => !otherSheets.has(path)))
  const book = read(zipSync(needed, { level: 0 }), {
    type: 'array', sheets: sheet.name, dense: true, sheetStubs: true, cellHTML: false,
    cellFormula: false, cellNF: true, cellText: true, bookVBA: false, WTF: true,
  })
  const worksheet = book.Sheets[sheet.name]
  if (!worksheet) throw new TableImportError('workbook')
  const data = worksheet['!data'] ?? []
  let characters = 0
  return Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => {
    const value = displayValue(data[r]?.[c])
    characters += value.length
    if (characters > tableLimits.expandedBytes) throw new TableImportError('limit')
    return value
  }))
}

export function openWorkbook(bytes: Uint8Array): WorkbookSource {
  try {
    const files = workbookParts(bytes)
    const sheets = worksheetIndex(files)
    return { kind: 'workbook', sheetNames: sheets.map(sheet => sheet.name), async readSheet(index) {
      try { return readWorksheet(files, sheets, index) }
      catch (error) { throw error instanceof TableImportError ? error : new TableImportError('workbook') }
    } }
  } catch (error) {
    throw error instanceof TableImportError ? error : new TableImportError('workbook')
  }
}
