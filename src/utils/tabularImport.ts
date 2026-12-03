import { parse } from 'csv-parse/browser/esm/sync'

export type TableDelimiter = 'auto' | ',' | '\t' | ';' | '|'
export type TableEncoding = 'auto' | 'utf-8' | 'utf-16le' | 'utf-16be' | 'gb18030' | 'big5' | 'shift_jis' | 'euc-kr' | 'windows-1251' | 'windows-1252'
type Separator = Exclude<TableDelimiter, 'auto'>
type Encoding = Exclude<TableEncoding, 'auto'>
type ImportCode = 'unsupported' | 'tooLarge' | 'encoding' | 'malformed' | 'workbook' | 'limit' | 'empty' | 'read' | 'formula'

export class TableImportError extends Error {
  constructor(public readonly code: ImportCode, public readonly line?: number) {
    super(code)
    this.name = 'TableImportError'
  }
}

export const tableLimits = { fileBytes: 8 * 1024 * 1024, expandedBytes: 32 * 1024 * 1024, rows: 20000, columns: 256, cells: 250000 }
type EmptyQuotes = ReadonlyMap<number, ReadonlySet<number>>
export interface ParsedText {
  rows: string[][]
  encoding: Encoding
  bom: boolean
  delimiter: Separator
  quotedEmpty: EmptyQuotes
}
interface ParseOptions { encoding?: TableEncoding; delimiter?: TableDelimiter }
export interface WorkbookSource {
  kind: 'workbook'
  sheetNames: string[]
  readSheet(index: number): Promise<string[][]>
}
export type TableFile = WorkbookSource | { kind: 'text'; parse(options?: ParseOptions): ParsedText }

export function checkTableSize(rows: number, columns: number) {
  if (rows > tableLimits.rows || columns > tableLimits.columns || rows * columns > tableLimits.cells)
    throw new TableImportError('limit')
}

function bomEncoding(bytes: Uint8Array): Encoding | undefined {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return 'utf-8'
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le'
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be'
}

function decode(bytes: Uint8Array, requested: TableEncoding) {
  const signature = bomEncoding(bytes)
  const encoding = requested === 'auto' ? signature ?? 'utf-8' : requested
  if (signature && signature !== encoding) throw new TableImportError('encoding')
  const offset = signature ? (signature === 'utf-8' ? 3 : 2) : 0
  let text: string
  try {
    // Strip precisely one byte-order mark. A second U+FEFF is literal content.
    text = new TextDecoder(encoding, { fatal: true, ignoreBOM: true }).decode(bytes.subarray(offset))
  } catch {
    throw new TableImportError('encoding')
  }
  if (text.includes('\0')) throw new TableImportError(!signature && requested === 'auto' ? 'encoding' : 'unsupported')
  return { text, encoding, bom: Boolean(signature) }
}

// Count candidate separators outside quoted fields over a bounded sample of logical records.
// Prefer consistent column counts across lines to punctuation embedded in numeric or prose fields.
function guessDelimiter(text: string, preferred: Separator): Separator {
  const candidates = [...new Set<Separator>([preferred, ',', '\t', ';', '|'])]
  const records: number[][] = []
  let counts = candidates.map(() => 0)
  let quoted = false, nonempty = false
  const limit = Math.min(text.length, 65536)
  for (let i = 0; i < limit && records.length < 32; i++) {
    const char = text[i]
    if (char === '"') {
      nonempty = true
      if (quoted && text[i + 1] === '"') i++
      else quoted = !quoted
    } else if (!quoted && (char === '\r' || char === '\n')) {
      if (nonempty) records.push(counts)
      if (char === '\r' && text[i + 1] === '\n') i++
      counts = candidates.map(() => 0)
      nonempty = false
    } else {
      nonempty = true
      if (!quoted) {
        const column = candidates.indexOf(char as Separator)
        if (column !== -1) counts[column]++
      }
    }
  }
  if (nonempty && (records.length === 0 || limit === text.length && records.length < 32)) records.push(counts)
  let best = preferred, bestScore = 0
  candidates.forEach((candidate, index) => {
    const frequencies = new Map<number, number>()
    let nonzero = 0, mode = 0
    for (const record of records) {
      const count = record[index]
      if (count) {
        nonzero++
        const frequency = (frequencies.get(count) ?? 0) + 1
        frequencies.set(count, frequency)
        mode = Math.max(mode, frequency)
      }
    }
    const score = mode * 100 + nonzero + (records[0]?.[index] ? 1 : 0)
    if (score > bestScore) { best = candidate; bestScore = score }
  })
  return best
}

function parseText(bytes: Uint8Array, preferred: Separator, options: ParseOptions = {}): ParsedText {
  const { text, encoding, bom } = decode(bytes, options.encoding ?? 'auto')
  if (!text.length) throw new TableImportError('empty')
  const delimiter = !options.delimiter || options.delimiter === 'auto' ? guessDelimiter(text, preferred) : options.delimiter
  const quotedEmpty = new Map<number, Set<number>>()
  let widest = 0
  try {
    const rows = parse(text, {
      delimiter,
      record_delimiter: ['\r\n', '\n', '\r'],
      relax_column_count: true,
      skip_empty_lines: false,
      cast(value, context) {
        const width = context.index + 1
        widest = Math.max(widest, width)
        checkTableSize(context.records + 1, widest)
        if (value === '' && context.quoting) {
          const fields = quotedEmpty.get(context.records) ?? new Set<number>()
          fields.add(context.index)
          quotedEmpty.set(context.records, fields)
        }
        return value
      },
    })
    return { rows, delimiter, encoding, bom, quotedEmpty }
  } catch (error) {
    if (error instanceof TableImportError) throw error
    throw new TableImportError('malformed', (error as { lines?: number }).lines)
  }
}

export async function openTableFile(file: File): Promise<TableFile> {
  const extension = file.name.toLowerCase().split('.').pop()
  if (!extension || !['csv', 'tsv', 'txt', 'xlsx'].includes(extension)) throw new TableImportError('unsupported')
  if (file.size > tableLimits.fileBytes) throw new TableImportError('tooLarge')
  if (!file.size) throw new TableImportError('empty')
  let bytes: Uint8Array
  try { bytes = new Uint8Array(await file.arrayBuffer()) }
  catch { throw new TableImportError('read') }
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4
  if (extension === 'xlsx') {
    if (!zip) throw new TableImportError('workbook')
    const { openWorkbook } = await import('./xlsxImport')
    return openWorkbook(bytes)
  }
  if (zip || (bytes[0] === 0xd0 && bytes[1] === 0xcf) || (bytes[0] === 0x89 && bytes[1] === 0x50)
    || (bytes[0] === 0xff && bytes[1] === 0xd8) || (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46))
    throw new TableImportError('unsupported')
  if ((bytes[0] === 0xff && bytes[1] === 0xfe && bytes[2] === 0 && bytes[3] === 0)
    || (bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 0xfe && bytes[3] === 0xff))
    throw new TableImportError('unsupported')
  return { kind: 'text', parse: options => parseText(bytes, extension === 'tsv' ? '\t' : ',', options) }
}

export function encodeCsv(rows: readonly (readonly string[])[], options: { bom?: boolean; newline?: '\r\n' | '\n'; quotedEmpty?: EmptyQuotes } = {}): Blob {
  const newline = options.newline ?? '\r\n'
  const parts: string[] = options.bom ? ['\uFEFF'] : []
  rows.forEach((row, rowIndex) => {
    if (rowIndex) parts.push(newline)
    const fields = row.map((value, column) => {
      const forceQuotes = value === '' && options.quotedEmpty?.get(rowIndex)?.has(column)
      const leadingMark = rowIndex === 0 && column === 0 && value.startsWith('\uFEFF')
      return forceQuotes || leadingMark || /[",\r\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value
    })
    const line = fields.join(',')
    parts.push(line)
    // A final unquoted empty record requires its own line terminator to be distinguishable from EOF.
    if (rowIndex === rows.length - 1 && !line) parts.push(newline)
  })
  return new Blob(parts, { type: 'text/csv;charset=utf-8' })
}
