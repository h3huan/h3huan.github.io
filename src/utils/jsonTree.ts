export interface JsonTreeNode {
  /** Original quoted object key or array index. */
  label: string
  depth: number
  kind: 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null'
  value: string
  childCount: number
  /** Index immediately after this subtree in the preorder list. */
  end: number
}

export type JsonTreeResult =
  | { status: 'ok'; nodes: JsonTreeNode[] }
  | { status: 'empty' | 'limit' }
  | { status: 'invalid'; line: number; column: number; offset: number }

const maxBytes = 2 * 1024 * 1024
const maxNodes = 50_000

class SyntaxAt extends Error {
  readonly offset: number
  constructor(offset: number) {
    super()
    this.offset = offset
  }
}

/** Read strict JSON as a flat tree. Quoted keys and scalar values retain their original lexemes. */
export function parseJsonTree(source: string): JsonTreeResult {
  if (source.length > maxBytes || new TextEncoder().encode(source).length > maxBytes) return { status: 'limit' }

  const nodes: JsonTreeNode[] = []
  const open: JsonTreeNode[] = []
  const stringBoundary = /["\\\u0000-\u001f]/g
  const number = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
  let pos = 0

  function skipSpace() {
    while (source[pos] === ' ' || source[pos] === '\t' || source[pos] === '\r' || source[pos] === '\n') pos++
  }

  function readString(): string {
    const start = pos++
    while (pos < source.length) {
      stringBoundary.lastIndex = pos
      const token = stringBoundary.exec(source)
      if (!token) break
      pos = stringBoundary.lastIndex
      if (token[0] === '"') return source.slice(start, pos)
      if (token[0] !== '\\') throw new SyntaxAt(pos - 1)
      const escape = source[pos]
      if (escape === 'u') {
        pos++
        for (let i = 0; i < 4; i++, pos++) {
          if (pos === source.length || !/[0-9a-f]/i.test(source[pos])) throw new SyntaxAt(pos)
        }
      } else {
        if (!escape || !'"\\/bfnrt'.includes(escape)) throw new SyntaxAt(pos)
        pos++
      }
    }
    throw new SyntaxAt(source.length)
  }

  function readValue(label: string) {
    const start = pos
    const first = source[pos]
    let kind: JsonTreeNode['kind']
    if (first === '{' || first === '[') {
      kind = first === '{' ? 'object' : 'array'
      pos++
    } else if (first === '"') {
      kind = 'string'
      readString()
    } else if (first === 't' || first === 'f' || first === 'n') {
      const literal = first === 't' ? 'true' : first === 'f' ? 'false' : 'null'
      kind = literal === 'null' ? 'null' : 'boolean'
      for (const ch of literal) {
        if (source[pos] !== ch) throw new SyntaxAt(pos)
        pos++
      }
    } else {
      number.lastIndex = pos
      if (!number.test(source)) throw new SyntaxAt(pos)
      pos = number.lastIndex
      kind = 'number'
    }
    const node: JsonTreeNode = {
      label, kind, depth: open.length, value: source.slice(start, pos), childCount: 0, end: nodes.length + 1,
    }
    nodes.push(node)
    if (kind === 'object' || kind === 'array') open.push(node)
  }

  try {
    skipSpace()
    if (pos === source.length) return { status: 'empty' }
    readValue('')
    while (open.length) {
      const parent = open[open.length - 1]
      const object = parent.kind === 'object'
      skipSpace()
      if (source[pos] === (object ? '}' : ']')) {
        parent.end = nodes.length
        open.pop()
        pos++
        continue
      }
      if (parent.childCount) {
        if (source[pos] !== ',') throw new SyntaxAt(pos)
        pos++
        skipSpace()
      }
      if (nodes.length === maxNodes) return { status: 'limit' }
      let label = String(parent.childCount)
      if (object) {
        if (source[pos] !== '"') throw new SyntaxAt(pos)
        label = readString()
        skipSpace()
        if (source[pos] !== ':') throw new SyntaxAt(pos)
        pos++
        skipSpace()
      }
      readValue(label)
      parent.childCount++
    }
    skipSpace()
    if (pos !== source.length) throw new SyntaxAt(pos)
    return { status: 'ok', nodes }
  } catch (error) {
    if (!(error instanceof SyntaxAt)) throw error
    const { offset } = error
    let line = 1, lineStart = 0
    for (let i = 0; i < offset; i++) {
      if (source[i] === '\r' || source[i] === '\n') {
        if (source[i] === '\r' && source[i + 1] === '\n') i++
        line++
        lineStart = i + 1
      }
    }
    return { status: 'invalid', line, column: offset - lineStart + 1, offset }
  }
}
