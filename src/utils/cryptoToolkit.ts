import { md5 } from '@noble/hashes/legacy.js'
import { bytesToHex } from '@noble/hashes/utils.js'

export type Base64Variant = 'standard' | 'url'
export type HashAlgorithm = 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512'
export type CryptoErrorCode = 'invalidBase64' | 'invalidUtf8' | 'invalidEnvelope' | 'decryptFailed'
  | 'passwordRequired' | 'unavailable' | 'tooLarge'

export class CryptoToolkitError extends Error {
  readonly code: CryptoErrorCode

  constructor(code: CryptoErrorCode) {
    super(code)
    this.name = 'CryptoToolkitError'
    this.code = code
  }
}

const maxTextBytes = 2 * 1024 * 1024
const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

function encodeUtf8(text: string) {
  if (text.length > maxTextBytes) throw new CryptoToolkitError('tooLarge')
  // TextEncoder silently replaces unpaired UTF-16 surrogates, changing the input.
  if (/[\uD800-\uDFFF]/u.test(text)) throw new CryptoToolkitError('invalidUtf8')
  const bytes = encoder.encode(text)
  if (bytes.length > maxTextBytes) throw new CryptoToolkitError('tooLarge')
  return bytes
}

function decodeUtf8(bytes: Uint8Array) {
  try {
    return decoder.decode(bytes)
  } catch {
    throw new CryptoToolkitError('invalidUtf8')
  }
}

function encodeBytes(bytes: Uint8Array, variant: Base64Variant): string {
  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 0x4000) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 0x4000)))
  }
  const encoded = btoa(chunks.join(''))
  return variant === 'standard' ? encoded : encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodeBytes(
  encoded: string, variant: Base64Variant, byteLimit: number, error: 'invalidBase64' | 'invalidEnvelope'
) {
  if (encoded.length > 4 * Math.ceil(byteLimit / 3)) throw new CryptoToolkitError('tooLarge')
  const padding = encoded.indexOf('=')
  const body = padding < 0 ? encoded : encoded.slice(0, padding)
  const remainder = body.length % 4
  const invalidAlphabet = variant === 'standard' ? /[^A-Za-z0-9+/]/ : /[^A-Za-z0-9_-]/
  if (remainder === 1 || invalidAlphabet.test(body)) throw new CryptoToolkitError(error)
  if (padding >= 0 && encoded.slice(padding) !== '='.repeat((4 - remainder) % 4)) {
    throw new CryptoToolkitError(error)
  }
  const byteLength = Math.floor(body.length * 3 / 4)
  if (byteLength > byteLimit) throw new CryptoToolkitError('tooLarge')
  const standard = variant === 'standard' ? body : body.replace(/-/g, '+').replace(/_/g, '/')
  // RFC 4648 requires unused bits in the final sextet to be zero.
  const last = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.indexOf(standard.slice(-1))
  if ((remainder === 2 && (last & 15)) || (remainder === 3 && (last & 3))) {
    throw new CryptoToolkitError(error)
  }
  const binary = atob(standard)
  const bytes = new Uint8Array(byteLength)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function encodeBase64(text: string, variant: Base64Variant = 'standard'): string {
  return encodeBytes(encodeUtf8(text), variant)
}

export function decodeBase64(text: string, variant: Base64Variant = 'standard'): string {
  const compact = text.replace(/[\t\n\f\r ]/g, '')
  return decodeUtf8(decodeBytes(compact, variant, maxTextBytes, 'invalidBase64'))
}

function webCrypto(): Crypto {
  if (!globalThis.crypto?.subtle) throw new CryptoToolkitError('unavailable')
  return globalThis.crypto
}

export async function hashText(text: string, algorithm: HashAlgorithm): Promise<string> {
  const bytes = encodeUtf8(text)
  if (algorithm === 'MD5') return bytesToHex(md5(bytes))
  const digest = await webCrypto().subtle.digest(algorithm, bytes)
  return bytesToHex(new Uint8Array(digest))
}

// pt1.<salt>.<iv>.<ciphertext + tag>, all three fields in unpadded Base64URL.
// These parameters are fixed for pt1 so existing envelopes remain readable.
const version = 'pt1'
const saltBytes = 16
const ivBytes = 12
const tagBytes = 16
const iterations = 600_000

async function deriveKey(subtle: SubtleCrypto, password: string, salt: Uint8Array<ArrayBuffer>, usage: 'encrypt' | 'decrypt') {
  if (!password.length) throw new CryptoToolkitError('passwordRequired')
  const raw = await subtle.importKey('raw', encodeUtf8(password), 'PBKDF2', false, ['deriveKey'])
  return subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, raw,
    { name: 'AES-GCM', length: 256 }, false, [usage])
}

export async function encryptText(text: string, password: string): Promise<string> {
  const bytes = encodeUtf8(text)
  const crypto = webCrypto()
  const salt = crypto.getRandomValues(new Uint8Array(saltBytes))
  const iv = crypto.getRandomValues(new Uint8Array(ivBytes))
  const key = await deriveKey(crypto.subtle, password, salt, 'encrypt')
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, tagLength: tagBytes * 8 }, key, bytes)
  return [version, encodeBytes(salt, 'url'), encodeBytes(iv, 'url'), encodeBytes(new Uint8Array(encrypted), 'url')].join('.')
}

export async function decryptText(envelope: string, password: string): Promise<string> {
  const ciphertextLimit = maxTextBytes + tagBytes
  const saltChars = Math.ceil(saltBytes * 4 / 3)
  const ivChars = Math.ceil(ivBytes * 4 / 3)
  if (envelope.length > version.length + 3 + saltChars + ivChars + Math.ceil(ciphertextLimit * 4 / 3)) {
    throw new CryptoToolkitError('tooLarge')
  }
  const parts = envelope.split('.', 5)
  if (parts.length !== 4 || parts[0] !== version || parts[1].length !== saltChars
      || parts[2].length !== ivChars || envelope.includes('=')) throw new CryptoToolkitError('invalidEnvelope')
  const salt = decodeBytes(parts[1], 'url', saltBytes, 'invalidEnvelope')
  const iv = decodeBytes(parts[2], 'url', ivBytes, 'invalidEnvelope')
  const encrypted = decodeBytes(parts[3], 'url', ciphertextLimit, 'invalidEnvelope')
  if (encrypted.length < tagBytes) throw new CryptoToolkitError('invalidEnvelope')
  const { subtle } = webCrypto()
  const key = await deriveKey(subtle, password, salt, 'decrypt')
  let plaintext: ArrayBuffer
  try {
    plaintext = await subtle.decrypt({ name: 'AES-GCM', iv, tagLength: tagBytes * 8 }, key, encrypted)
  } catch {
    throw new CryptoToolkitError('decryptFailed')
  }
  return decodeUtf8(new Uint8Array(plaintext))
}
