export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp'

export const SUPPORTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const

export type SupportedImageMime = (typeof SUPPORTED_IMAGE_TYPES)[number]

export const MAX_SOURCE_BYTES = 8 * 1024 * 1024

export const MAX_COMPRESSED_BYTES = 1_500_000

export const MAX_IMAGE_EDGE = 1600

export const MAX_ASPECT_RATIO = 4

export const QUALITY_STEPS = [0.85, 0.75, 0.65] as const

export type ImageErrorCode =
  | 'UNSUPPORTED_TYPE'
  | 'SOURCE_TOO_LARGE'
  | 'LONG_IMAGE'
  | 'COMPRESS_FAILED'
  | 'STILL_TOO_LARGE'

export class ImageError extends Error {
  readonly code: ImageErrorCode

  constructor(code: ImageErrorCode, message: string) {
    super(message)
    this.name = 'ImageError'
    this.code = code
  }
}

export interface CompressedImage {
  base64: string
  mimeType: 'image/jpeg'
  width: number
  height: number
  bytes: number
}

export interface SelectedImage extends CompressedImage {
  fileName: string
  previewUrl: string
}

export interface ImageSize {
  width: number
  height: number
}

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/

export function isSupportedMime(mime: string): mime is SupportedImageMime {
  return (SUPPORTED_IMAGE_TYPES as readonly string[]).includes(mime)
}

export function isBase64(input: string): boolean {
  if (input.length === 0 || input.length % 4 !== 0) return false
  return BASE64_PATTERN.test(input)
}

export function estimateBase64Bytes(input: string): number {
  if (input.length === 0) return 0
  const padding = input.endsWith('==') ? 2 : input.endsWith('=') ? 1 : 0
  return Math.max(0, Math.floor((input.length * 3) / 4) - padding)
}

export function fitSize(width: number, height: number, maxEdge = MAX_IMAGE_EDGE): ImageSize {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 }
  const longEdge = Math.max(width, height)
  if (longEdge <= maxEdge) return { width, height }
  const scale = maxEdge / longEdge
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

export function isLongImage(width: number, height: number): boolean {
  if (width <= 0 || height <= 0) return false
  return Math.max(width, height) / Math.min(width, height) > MAX_ASPECT_RATIO
}

interface DecodedImage {
  source: CanvasImageSource
  width: number
  height: number
  release: () => void
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new ImageError('COMPRESS_FAILED', '图片读取失败，请换一张图片重试'))
    image.src = url
  })
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file)
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      }
    } catch {
      // 部分浏览器对 HEIC 等格式的 ImageBitmap 解码失败时，回退到 img 解码
    }
  }

  const url = URL.createObjectURL(file)
  try {
    const image = await loadImageElement(url)
    return {
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      release: () => URL.revokeObjectURL(url),
    }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error instanceof ImageError
      ? error
      : new ImageError('COMPRESS_FAILED', '图片读取失败，请换一张图片重试')
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new ImageError('COMPRESS_FAILED', '图片处理失败，请换一张图片重试'))
      },
      'image/jpeg',
      quality,
    )
  })
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(new ImageError('COMPRESS_FAILED', '图片处理失败，请重试'))
    reader.readAsDataURL(blob)
  })
}

export async function compressImage(
  file: File,
  maxEdge = MAX_IMAGE_EDGE,
  maxBytes = MAX_COMPRESSED_BYTES,
): Promise<CompressedImage> {
  if (!isSupportedMime(file.type)) {
    throw new ImageError('UNSUPPORTED_TYPE', '请上传 PNG、JPG 或 WEBP 格式的图片')
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new ImageError('SOURCE_TOO_LARGE', '图片超过 8MB，请压缩或截取局部')
  }

  const decoded = await decodeImage(file)

  try {
    if (decoded.width <= 0 || decoded.height <= 0) {
      throw new ImageError('COMPRESS_FAILED', '图片尺寸异常，请换一张图片重试')
    }
    if (isLongImage(decoded.width, decoded.height)) {
      throw new ImageError('LONG_IMAGE', '长截图识别率低，建议截取单屏区域')
    }

    const size = fitSize(decoded.width, decoded.height, maxEdge)
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height

    const context = canvas.getContext('2d')
    if (!context) {
      throw new ImageError('COMPRESS_FAILED', '当前浏览器不支持图片处理')
    }

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, size.width, size.height)
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(decoded.source, 0, 0, size.width, size.height)

    let compressed: Blob | null = null
    for (const quality of QUALITY_STEPS) {
      compressed = await canvasToBlob(canvas, quality)
      if (compressed.size <= maxBytes) break
    }

    if (!compressed || compressed.size > maxBytes) {
      throw new ImageError('STILL_TOO_LARGE', '图片压缩后仍然过大，请截取单屏区域')
    }

    return {
      base64: await blobToBase64(compressed),
      mimeType: 'image/jpeg',
      width: size.width,
      height: size.height,
      bytes: compressed.size,
    }
  } finally {
    decoded.release()
  }
}