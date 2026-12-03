export const icoSizes = [16, 32, 64, 128, 256, 512] as const

function bitmap(canvas: HTMLCanvasElement): Blob {
  const size = canvas.width
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable.')
  const rgba = context.getImageData(0, 0, size, size).data
  const pixelsOffset = 40 // BITMAPINFOHEADER
  const maskOffset = pixelsOffset + size * size * 4
  const maskStride = Math.ceil(size / 32) * 4
  const buffer = new ArrayBuffer(maskOffset + maskStride * size)
  const header = new DataView(buffer)
  header.setUint32(0, 40, true)
  header.setInt32(4, size, true)
  header.setInt32(8, size * 2, true) // Includes the AND mask
  header.setUint16(12, 1, true)
  header.setUint16(14, 32, true)

  const bytes = new Uint8Array(buffer)
  for (let y = 0; y < size; y++) {
    const bottomUpRow = size - 1 - y
    const maskRow = maskOffset + bottomUpRow * maskStride
    for (let x = 0; x < size; x++) {
      const src = (y * size + x) * 4
      const dst = pixelsOffset + (bottomUpRow * size + x) * 4
      bytes[dst] = rgba[src + 2]
      bytes[dst + 1] = rgba[src + 1]
      bytes[dst + 2] = rgba[src]
      bytes[dst + 3] = rgba[src + 3]
      if (rgba[src + 3] === 0)
        bytes[maskRow + (x >> 3)] |= 0x80 >> (x % 8)
    }
  }
  return new Blob([buffer])
}

function pack(frames: { size: number; data: Blob }[]): Blob {
  const directory = new ArrayBuffer(6 + 16 * frames.length)
  const header = new DataView(directory)
  header.setUint16(2, 1, true)
  header.setUint16(4, frames.length, true)
  let offset = directory.byteLength
  frames.forEach(({size, data}, index) => {
    const entry = 6 + 16 * index
    // A zero directory dimension encodes 256. Readers supporting larger PNGs use their IHDR.
    header.setUint8(entry, size >= 256 ? 0 : size)
    header.setUint8(entry + 1, size >= 256 ? 0 : size)
    header.setUint16(entry + 4, 1, true)
    header.setUint16(entry + 6, 32, true)
    header.setUint32(entry + 8, data.size, true)
    header.setUint32(entry + 12, offset, true)
    offset += data.size
  })
  return new Blob([directory, ...frames.map(frame => frame.data)], { type: 'image/x-icon' })
}

export function encodeIco(canvas: HTMLCanvasElement): Blob {
  const size = canvas.width
  if (canvas.height !== size || !icoSizes.some(s => s === size))
    throw new RangeError('Unsupported icon dimensions.')
  if (size <= 256) return pack([{ size, data: bitmap(canvas) }])

  // Keep the standard frame first for readers that select exclusively by ICO directory dimensions.
  const fallback = document.createElement('canvas')
  fallback.width = fallback.height = 256
  const context = fallback.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable.')
  context.imageSmoothingQuality = 'high'
  context.drawImage(canvas, 0, 0, 256, 256)
  const base64 = canvas.toDataURL('image/png').split(',')[1]
  const png = Uint8Array.from(atob(base64), char => char.charCodeAt(0))
  return pack([{ size: 256, data: bitmap(fallback) }, { size: 512, data: new Blob([png]) }])
}
