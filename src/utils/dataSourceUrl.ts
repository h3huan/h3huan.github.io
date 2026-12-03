import type { DataFormat } from './dataConvert'

const byteLimit = 1024 * 1024

export class SourceUrlError extends Error {
  constructor(readonly code: 'badUrl' | 'fetchError' | 'urlLimit' | 'emptyUrl') {
    super(code)
  }
}

function inferFormat(text: string, response: Response, original: URL): DataFormat | undefined {
  const mime = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? ''
  if (/(?:\/|\+)json$/.test(mime)) return 'json'
  if (/(?:\/|\+|x-)ya?ml$/.test(mime)) return 'yaml'
  if (/\/(?:html|xhtml\+xml)$/.test(mime)) return 'html'
  if (mime === 'text/csv' || mime === 'application/csv') return 'csv'
  if (mime === 'text/tab-separated-values') return 'tsv'
  if (mime === 'text/markdown') return 'markdown'
  if (mime.endsWith('/x-python')) return 'python'

  const extensions: Record<string, DataFormat | undefined> = {
    json: 'json', yml: 'yaml', yaml: 'yaml', csv: 'csv', tsv: 'tsv', md: 'markdown',
    markdown: 'markdown', html: 'html', htm: 'html', py: 'python',
  }
  const address = response.url ? new URL(response.url) : original
  const ext = /\.([a-z]+)$/i.exec(address.pathname)?.[1].toLowerCase()
  if (ext && Object.hasOwn(extensions, ext)) return extensions[ext]

  const trimmed = text.trim()
  if (/^[{["\d-]|^(?:true|false|null)$/.test(trimmed)) {
    try { JSON.parse(trimmed); return 'json' } catch { /* Try other text formats below. */ }
  }
  if (/^[\[{]\s*(?:[\[{]\s*)*'/.test(trimmed)) return 'python'
  if (/<table(?=[\s>])/i.test(trimmed)) return 'html'
  const lines = trimmed.split(/\r\n|\r|\n/, 5)
  if (lines.some(line => /^\s*\|?\s*:?-{3,}:?\s*\|/.test(line))) return 'markdown'
  if (lines[0]?.includes('\t')) return 'tsv'
  if (lines[0]?.includes(',') && (lines.length === 1 || lines[1]?.includes(','))) return 'csv'
  if (/^(?:---(?:\s|$)|-\s|[^\s\[\]{},:][^\n:]*:(?:\s|$))/.test(trimmed)) return 'yaml'
}

export async function readDataUrl(input: string, signal: AbortSignal) {
  let address: URL
  try { address = new URL(input.trim()) } catch { throw new SourceUrlError('badUrl') }
  if (!['https:', 'http:'].includes(address.protocol) || address.username || address.password)
    throw new SourceUrlError('badUrl')

  const response = await fetch(address, {
    signal, credentials: 'omit', mode: 'cors', referrerPolicy: 'no-referrer', cache: 'no-store',
  })
  if (Number(response.headers.get('content-length')) > byteLimit) {
    await response.body?.cancel()
    throw new SourceUrlError('urlLimit')
  }
  if (!response.ok) {
    await response.body?.cancel()
    throw new SourceUrlError('fetchError')
  }
  if (!response.body) throw new SourceUrlError('emptyUrl')
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let length = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > byteLimit) {
        await reader.cancel()
        throw new SourceUrlError('urlLimit')
      }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  const charset = /charset\s*=\s*["']?([^;\s"']+)/i.exec(response.headers.get('content-type') ?? '')?.[1]
  const encoding = bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le'
    : bytes[0] === 254 && bytes[1] === 255 ? 'utf-16be'
    : bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191 ? 'utf-8' : charset ?? 'utf-8'
  const text = new TextDecoder(encoding, { fatal: true }).decode(bytes)
  if (!text.trim()) throw new SourceUrlError('emptyUrl')
  return { text, detected: inferFormat(text, response, address) }
}
