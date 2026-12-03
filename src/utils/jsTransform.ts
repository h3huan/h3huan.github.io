type JsErrorCode = 'syntax' | 'limit' | 'unavailable'

export class JsTransformError extends Error {
  constructor(readonly code: JsErrorCode, readonly line?: number, readonly column?: number) {
    super(code)
  }
}

export type JsTransformReply =
  | { result: string }
  | { error: JsErrorCode; line?: number; column?: number }

const maxBytes = 256 * 1024

export async function transformJs(source: string, shortenLocals: boolean): Promise<string> {
  if (source.length > maxBytes || new TextEncoder().encode(source).length > maxBytes)
    throw new JsTransformError('limit')

  let worker: Worker
  try {
    worker = new Worker(new URL('./jsTransform.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    throw new JsTransformError('unavailable')
  }
  try {
    return await new Promise<string>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<JsTransformReply>) => {
        if ('result' in data) resolve(data.result)
        else reject(new JsTransformError(data.error, data.line, data.column))
      }
      worker.onerror = worker.onmessageerror = () => reject(new JsTransformError('unavailable'))
      worker.postMessage({ source, shortenLocals })
    })
  } finally {
    worker.terminate()
  }
}
