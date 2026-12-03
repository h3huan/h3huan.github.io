export type RasterFormat = 'jpeg' | 'png' | 'webp'

function identifyFormat(bytes: Uint8Array): RasterFormat {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, i) => bytes[i] === byte)) return 'png'
  if (String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF'
    && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') return 'webp'
  throw new Error('Unsupported image format')
}

export async function loadRasterImage(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const format = identifyFormat(bytes)
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return { image, url, format }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}
