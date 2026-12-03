// Translate only Python data-literal tokens. The result must still pass the strict JSON grammar.
// Keeping keys and strings as tokens avoids rewriting quoted words such as "None" or "False".
export function pythonLiteralToJson(source: string): string {
  const tokens: string[] = []
  const constants: Record<string, string> = { True: 'true', False: 'false', None: 'null' }
  const escapes: Record<string, string> = {
    "'": "'", '"': '"', '\\': '\\', a: '\x07', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v',
  }
  const word = /[a-z_]\w*/iy
  const number = /[+-]?(?:(?:\d(?:_?\d)*)?\.\d(?:_?\d)*|\d(?:_?\d)*\.?)(?:e[+-]?\d(?:_?\d)*)?/iy
  let pos = 0
  function readString(quote: string) {
    let value = ''
    pos++
    while (pos < source.length) {
      const char = source[pos++]
      if (char === quote) return JSON.stringify(value)
      if (char === '\n' || char === '\r') throw new SyntaxError()
      if (char !== '\\') { value += char; continue }
      const escape = source[pos++]
      if (Object.hasOwn(escapes, escape)) value += escapes[escape]
      else if (escape === 'x' || escape === 'u' || escape === 'U') {
        const digits = escape === 'x' ? 2 : escape === 'u' ? 4 : 8
        const hex = source.slice(pos, pos + digits)
        if (hex.length !== digits || !/^[\da-f]+$/i.test(hex) || parseInt(hex, 16) > 0x10ffff) throw new SyntaxError()
        value += String.fromCodePoint(parseInt(hex, 16))
        pos += digits
      } else if (escape >= '0' && escape <= '7') {
        const octal = /^[0-7]{1,3}/.exec(source.slice(pos - 1, pos + 2))![0]
        value += String.fromCharCode(parseInt(octal, 8))
        pos += octal.length - 1
      } else if (escape === '\r' || escape === '\n') {
        if (escape === '\r' && source[pos] === '\n') pos++
      } else {
        // Python keeps unknown backslash escapes literally.
        value += '\\' + escape
      }
    }
    throw new SyntaxError()
  }
  while (pos < source.length) {
    const char = source[pos]
    if (/\s/.test(char)) { pos++; continue }
    if (char === '#') { while (pos < source.length && !/[\r\n]/.test(source[pos])) pos++; continue }
    if (char === '"' || char === "'") { tokens.push(readString(char)); continue }
    if ('[]{}:,'.includes(char)) {
      if ((char === ']' || char === '}') && tokens.at(-1) === ',') {
        const previous = tokens.at(-2)
        if (!previous || '[{:,'.includes(previous)) throw new SyntaxError()
        tokens.pop()
      }
      tokens.push(char)
      pos++
      continue
    }
    word.lastIndex = number.lastIndex = pos
    const identifier = word.exec(source)
    if (identifier) {
      if (!Object.hasOwn(constants, identifier[0])) throw new SyntaxError()
      tokens.push(constants[identifier[0]])
      pos = word.lastIndex
    } else {
      const numeric = number.exec(source)
      if (!numeric) throw new SyntaxError()
      const literal = numeric[0].replaceAll('_', '').replace(/^\+/, '')
        .replace(/^(-?)\./, '$10.').replace(/\.(?=[eE]|$)/, '.0')
      tokens.push(literal)
      pos = number.lastIndex
    }
  }
  return tokens.join(' ')
}
