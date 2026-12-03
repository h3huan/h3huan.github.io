import { minify, type MinifyOptions } from 'terser'
import type { JsTransformReply } from './jsTransform'

type ParseError = Error & { line: number; col: number; pos: number }

function isParseError(error: unknown): error is ParseError {
  return error instanceof Error && error.name === 'SyntaxError' && 'line' in error && 'col' in error && 'pos' in error
}

async function transform(source: string, shortenLocals: boolean): Promise<string> {
  // Terser also renames private fields. Direct eval can refer to them by their original names.
  const mayReadPrivateNames = source.includes('#') && (source.includes('eval') || source.includes('\\u'))
  const options: MinifyOptions = {
    compress: false,
    mangle: shortenLocals && !mayReadPrivateNames ? { module: false, toplevel: false, properties: false } : false,
    keep_fnames: true,
    keep_classnames: true,
    format: { comments: 'some' },
  }
  try {
    return (await minify(source, options)).code ?? ''
  } catch (scriptError) {
    if (!isParseError(scriptError)) throw scriptError
    // Classic scripts may use "await" as a name. Modules may instead use top-level await.
    try {
      return (await minify(source, { ...options, module: true })).code ?? ''
    } catch (moduleError) {
      if (isParseError(moduleError) && moduleError.pos <= scriptError.pos) throw scriptError
      throw moduleError
    }
  }
}

self.onmessage = async ({ data }: MessageEvent<{ source: string; shortenLocals: boolean }>) => {
  let reply: JsTransformReply
  try {
    reply = { result: await transform(data.source, data.shortenLocals) }
  } catch (error) {
    if (isParseError(error)) reply = { error: 'syntax', line: error.line, column: error.col + 1 }
    else reply = { error: error instanceof RangeError ? 'limit' : 'unavailable' }
  }
  self.postMessage(reply)
}
