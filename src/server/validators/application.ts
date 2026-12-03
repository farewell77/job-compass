import { z } from 'zod'
import { APP_STATUS, isAppStatus, type AppStatus } from '@/lib/status'

const optionalText = (max: number) => z.string().trim().max(max).optional()

export const createApplicationSchema = z.object({
  companyName: z.string().trim().min(1, '公司名称不能为空').max(40, '公司名称不超过 40 个字符'),
  jobTitle: z.string().trim().min(1, '岗位名称不能为空').max(40, '岗位名称不超过 40 个字符'),
  channel: z.string().trim().min(1, '投递渠道不能为空').max(50, '投递渠道不超过 50 个字符'),
  jdText: optionalText(5000),
  salaryRange: optionalText(20),
  location: optionalText(30),
  tags: optionalText(500),
  note: optionalText(500),
})

export const updateApplicationSchema = createApplicationSchema.partial()

export const updateStatusSchema = z.object({
  to: z.enum(APP_STATUS),
  note: z.string().trim().max(200).optional(),
})

export const listApplicationsQuerySchema = z.object({
  q: z.string().trim().max(50).optional().default(''),
  status: z.string().trim().max(80).optional().default(''),
  channel: z.string().trim().max(50).optional().default(''),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(10),
})

/**
 * B1 的 status 支持中文单状态或逗号分隔多状态（如 `Offer,已接受`）。
 * 非法项会被忽略；结果去重，保证 `where.status.in` 干净。
 */
export function parseStatusFilter(raw: string): AppStatus[] {
  const result: AppStatus[] = []
  raw.split(',').forEach((item) => {
    const value = item.trim()
    if (!isAppStatus(value)) return
    if (!result.includes(value)) result.push(value)
  })
  return result
}

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>
export type ListApplicationsQuery = z.infer<typeof listApplicationsQuerySchema>