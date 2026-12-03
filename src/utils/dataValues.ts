import { parseDocument, stringify, visit, isMap, isScalar } from 'yaml'
import { parseJsonTree, type JsonTreeNode } from './jsonTree'
import { pythonLiteralToJson } from './pythonLiteral'

export type StructuredFormat = 'json' | 'python' | 'yaml'
export type DataValue = null | boolean | number | bigint | string | DataValue[] | DataObject
export interface DataObject { [key: string]: DataValue }
type ErrorCode = 'syntax' | 'shape' | 'rectangular' | 'headers' | 'limit' | 'unsupported' | 'noQuery'
export class DataConversionError extends Error {
  constructor(readonly code: ErrorCode) { super(code) }
}
export function isObject(value: DataValue): value is DataObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// Discard only numeric spelling differences (1e-3 and 0.001), never significant digits.
function decimalSignature(source: string) {
  const [base, exponent = '0'] = source.toLowerCase().split('e')
  const [integer, fraction = ''] = base.replace(/^[+-]/, '').split('.')
  const significant = (integer + fraction).replace(/^0+/, '')
  if (!significant) return '0'
  const digits = significant.replace(/0+$/, '')
  return (base.startsWith('-') ? '-' : '') + digits + 'e' + (Number(exponent) - fraction.length + significant.length - digits.length)
}

function readNumber(raw: string): number | bigint {
  const number = Number(raw)
  if (/^-?\d+$/.test(raw) && !Number.isSafeInteger(number)) {
    if (raw.length > 4300) throw new DataConversionError('limit')
    return BigInt(raw)
  }
  if (!Number.isFinite(number) || decimalSignature(raw) !== decimalSignature(String(number))) {
    throw new DataConversionError('unsupported')
  }
  return number
}

function readJson(raw: string): DataValue {
  const parsed = parseJsonTree(raw)
  if (parsed.status !== 'ok') throw new DataConversionError(parsed.status === 'limit' ? 'limit' : 'syntax')
  const read = (index: number): DataValue => {
    const node: JsonTreeNode = parsed.nodes[index]
    if (node.depth > 100) throw new DataConversionError('limit')
    if (node.kind === 'number') return readNumber(node.value)
    if (node.kind === 'array') {
      const result: DataValue[] = []
      for (let i = index + 1; i < node.end; i = parsed.nodes[i].end) result.push(read(i))
      return result
    }
    if (node.kind === 'object') {
      const result: DataObject = Object.create(null)
      for (let i = index + 1; i < node.end; i = parsed.nodes[i].end) {
        const key = JSON.parse(parsed.nodes[i].label) as string
        if (Object.hasOwn(result, key)) throw new DataConversionError('unsupported')
        result[key] = read(i)
      }
      return result
    }
    return JSON.parse(node.value)
  }
  return read(0)
}

function readYaml(raw: string): DataValue {
  const document = parseDocument(raw, { intAsBigInt: true, schema: 'core', prettyErrors: false, uniqueKeys: false })
  if (document.errors.length) throw new DataConversionError('syntax')
  if (document.warnings.length) throw new DataConversionError('unsupported')
  let nodeCount = 0
  visit(document, (_key, node, path) => {
    if (++nodeCount > 200000 || path.length > 204) throw new DataConversionError('limit')
    if (isMap(node)) {
      // This subset uses string keys. A set catches duplicate keys without pairwise scans on large maps.
      const seen = new Set<string>()
      for (const { key } of node.items) {
        if (!isScalar(key) || typeof key.value !== 'string' || seen.has(key.value)) throw new DataConversionError('unsupported')
        seen.add(key.value)
      }
    }
    if (isScalar(node) && typeof node.value === 'number') {
      if (!Number.isFinite(node.value)) throw new DataConversionError('unsupported')
      if (node.source && /^[+\-.\d][\deE+.\-]*$/.test(node.source)) readNumber(node.source)
    }
  })
  const active = new Set<object>()
  let count = 0, characters = 0
  function normalize(value: unknown, depth: number): DataValue {
    if (depth > 100 || ++count > 100000) throw new DataConversionError('limit')
    if (typeof value === 'string' || typeof value === 'bigint') {
      const length = typeof value === 'string' ? value.length : String(value).length
      if (typeof value === 'bigint' && length > 4300) throw new DataConversionError('limit')
      characters += length
      if (characters > 4 * 1024 * 1024) throw new DataConversionError('limit')
      return value
    }
    if (value === null || typeof value === 'boolean' || typeof value === 'number') return value
    if (!(value instanceof Map) && !Array.isArray(value)) throw new DataConversionError('unsupported')
    if (active.has(value)) throw new DataConversionError('unsupported')
    active.add(value)
    let result: DataValue
    if (Array.isArray(value)) result = value.map(item => normalize(item, depth + 1))
    else {
      const record: DataObject = Object.create(null)
      for (const [key, item] of value) {
        if (typeof key !== 'string') throw new DataConversionError('unsupported')
        characters += key.length
        if (characters > 4 * 1024 * 1024) throw new DataConversionError('limit')
        record[key] = normalize(item, depth + 1)
      }
      result = record
    }
    active.delete(value)
    return result
  }
  return normalize(document.toJS({ mapAsMap: true, maxAliasCount: 32 }), 0)
}

export function parseValue(raw: string, format: StructuredFormat): DataValue {
  if (format === 'yaml') return readYaml(raw)
  return readJson(format === 'python' ? pythonLiteralToJson(raw) : raw)
}

export function printValue(value: DataValue, format: StructuredFormat, pretty = true): string {
  if (format === 'yaml') return stringify(value, { aliasDuplicateObjects: false, lineWidth: 0 })
  const python = format === 'python'
  function quote(text: string) {
    const json = JSON.stringify(text)
    return python ? "'" + json.slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'") + "'" : json
  }
  function write(item: DataValue, depth: number): string {
    if (typeof item === 'string') return quote(item)
    if (item === null) return python ? 'None' : 'null'
    if (typeof item === 'boolean') return python ? (item ? 'True' : 'False') : String(item)
    if (typeof item === 'number' || typeof item === 'bigint') return Object.is(item, -0) ? '-0' : String(item)
    const array = Array.isArray(item)
    const open = array ? '[' : '{', close = array ? ']' : '}'
    const parts = array ? item.map(v => write(v, depth + 1)) :
      Object.entries(item).map(([k, v]) => quote(k) + (pretty ? ': ' : ':') + write(v, depth + 1))
    if (!parts.length) return open + close
    if (!pretty || (python && array && item.every(v => !Array.isArray(v) && !isObject(v)))) {
      return open + parts.join(pretty ? ', ' : ',') + close
    }
    const indent = '  '.repeat(depth + 1)
    return open + '\n' + indent + parts.join(',\n' + indent) + '\n' + '  '.repeat(depth) + close
  }
  return write(value, 0)
}
