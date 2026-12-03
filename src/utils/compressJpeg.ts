export interface CompressedJpeg {
  blob: Blob
  width: number
  height: number
}

/** Keep the best measured JPEG quality that fits, reducing pixel dimensions when needed. */
export async function compressJpeg(
  image: HTMLImageElement,
  byteLimit: number,
  signal: AbortSignal,
): Promise<CompressedJpeg> {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('Canvas unavailable')

  function encode(quality: number) {
    return new Promise<Blob>((resolve, reject) => {
      signal.throwIfAborted()
      canvas.toBlob(blob => {
        if (signal.aborted) reject(signal.reason)
        else if (blob?.type === 'image/jpeg') resolve(blob)
        else reject(new Error('JPEG encoding failed'))
      }, 'image/jpeg', quality)
    })
  }

  const w = image.naturalWidth
  const h = image.naturalHeight
  const longest = Math.max(w, h)
  // Bound the working canvas on mobile, including very wide panoramic images.
  const scale = Math.min(1, 8192 / longest, Math.sqrt(16_000_000 / (w * h)))
  let edge = Math.max(1, Math.floor(longest * scale))
  try {
    while (true) {
      signal.throwIfAborted()
      const width = Math.max(1, Math.round(w * edge / longest))
      const height = Math.max(1, Math.round(h * edge / longest))
      canvas.width = width
      canvas.height = height
      context.fillStyle = '#fff'
      context.fillRect(0, 0, width, height)
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, 0, 0, width, height)

      let high = 0.94
      const highQuality = await encode(high)
      if (highQuality.size <= byteLimit) return { blob: highQuality, width, height }

      let low = 0.55
      let best = await encode(low)
      if (best.size <= byteLimit) {
        for (let i = 0; i < 6; i++) {
          const middle = (high + low) / 2
          const candidate = await encode(middle)
          if (candidate.size <= byteLimit) {
            best = candidate
            low = middle
          } else {
            high = middle
          }
        }
        return { blob: best, width, height }
      }

      if (edge === 1) throw new Error('No JPEG fits the requested size')
      const shrink = Math.min(0.85, Math.sqrt(byteLimit / best.size) * 0.95)
      edge = Math.max(1, Math.floor(edge * shrink))
    }
  } finally {
    canvas.width = canvas.height = 1
  }
}
