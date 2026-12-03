import { z } from 'zod'

export const parseImageRequestSchema = z.object({
  imageBase64: z
    .string()
    .trim()
    .min(100, '图片数据太短，请重新上传')
    .max(2_800_000, '图片数据过大，请压缩后重试'),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  hint: z.string().trim().max(60, '提示信息最多 60 字').optional(),
})

export type ParseImageRequest = z.infer<typeof parseImageRequestSchema>

export function estimateBase64Bytes(input: string): number {
  if (input.length === 0) return 0
  const padding = input.endsWith('==') ? 2 : input.endsWith('=') ? 1 : 0
  return Math.max(0, Math.floor((input.length * 3) / 4) - padding)
}