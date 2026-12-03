import { describe, expect, it } from 'vitest'
import {
  MAX_IMAGE_EDGE,
  estimateBase64Bytes,
  fitSize,
  isBase64,
  isLongImage,
  isSupportedMime,
} from '@/lib/image'

describe('图片 base64 校验', () => {
  it('接受标准 base64（含 padding）', () => {
    expect(isBase64('aGVsbG8=')).toBe(true)
    expect(isBase64('aGVsbG8h')).toBe(true)
    expect(isBase64('QUJDRA==')).toBe(true)
  })

  it('拒绝非法字符、长度不是 4 的倍数、空串', () => {
    expect(isBase64('')).toBe(false)
    expect(isBase64('abc')).toBe(false)
    expect(isBase64('aGVs bG8=')).toBe(false)
    expect(isBase64('aGVsbG8-')).toBe(false)
    expect(isBase64('a=VsbG8=')).toBe(false)
  })

  it('estimateBase64Bytes 与解码后字节数一致', () => {
    const samples = ['aGVsbG8=', 'aGVsbG8h', 'QUJDRA==', 'iVBORw0KGgoAAAANSUhEUg==']
    samples.forEach((sample) => {
      expect(estimateBase64Bytes(sample)).toBe(Buffer.from(sample, 'base64').length)
    })
  })

  it('空串的字节数为 0', () => {
    expect(estimateBase64Bytes('')).toBe(0)
  })
})

describe('图片格式白名单', () => {
  it('三种支持的格式通过', () => {
    expect(isSupportedMime('image/png')).toBe(true)
    expect(isSupportedMime('image/jpeg')).toBe(true)
    expect(isSupportedMime('image/webp')).toBe(true)
  })

  it('gif / svg / 空值被拒绝', () => {
    expect(isSupportedMime('image/gif')).toBe(false)
    expect(isSupportedMime('image/svg+xml')).toBe(false)
    expect(isSupportedMime('')).toBe(false)
  })
})

describe('图片缩放计算', () => {
  it('长边超过 1600 时等比缩放到 1600', () => {
    expect(fitSize(3200, 1600)).toEqual({ width: 1600, height: 800 })
    expect(fitSize(1080, 2160)).toEqual({ width: 800, height: 1600 })
  })

  it('原图小于 1600 时不放大', () => {
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 })
    expect(fitSize(MAX_IMAGE_EDGE, 900)).toEqual({ width: MAX_IMAGE_EDGE, height: 900 })
  })

  it('非正方形缩放后长边保持 1600', () => {
    const size = fitSize(3000, 1999)
    expect(Math.max(size.width, size.height)).toBe(1600)
  })

  it('尺寸非法时返回 0', () => {
    expect(fitSize(0, 100)).toEqual({ width: 0, height: 0 })
    expect(fitSize(100, -1)).toEqual({ width: 0, height: 0 })
  })
})

describe('长截图判定', () => {
  it('高宽比超过 4 视为长截图', () => {
    expect(isLongImage(1000, 4001)).toBe(true)
    expect(isLongImage(1000, 4000)).toBe(false)
    expect(isLongImage(1080, 1920)).toBe(false)
  })

  it('尺寸非法时不判定为长截图', () => {
    expect(isLongImage(0, 100)).toBe(false)
  })
})