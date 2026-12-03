import { z } from 'zod'
import { prepPayloadSchema } from '@/lib/validators/prep'

export const EMAIL_TYPES = ['面试通知', '笔试通知', '拒信', 'Offer通知', '无法识别'] as const
export const ROUND_LABELS = ['一面', '二面', '三面', 'HR面', '笔试'] as const

export const parseEmailRequestSchema = z.object({
  emailText: z
    .string()
    .trim()
    .min(10, '邮件内容太短，至少 10 个字符')
    .max(5000, '邮件内容超过 5000 字，请截断后重试'),
})

export const parseEmailResultSchema = z.object({
  type: z.enum(EMAIL_TYPES),
  companyName: z.string().trim().max(60).nullable(),
  jobTitle: z.string().trim().max(60).nullable(),
  round: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable(),
  roundLabel: z.enum(ROUND_LABELS).nullable(),
  scheduledAt: z.string().nullable(),
  format: z.enum(['线上', '线下']).nullable(),
  location: z.string().trim().max(200).nullable(),
  confidence: z.number().min(0).max(1),
})

export const generateQuestionsRequestSchema = z.object({
  applicationId: z.string().trim().min(1, 'applicationId 不能为空'),
})

export const companyInfoRequestSchema = z.object({
  companyName: z.string().trim().min(1).max(60),
})

export const companyInfoSchema = z.object({
  fullName: z.string().min(1),
  industry: z.string().min(1),
  scale: z.string().min(1),
  techStack: z.array(z.string()).min(1),
  intro: z.string().min(1),
})

export { prepPayloadSchema }

export type ParseEmailRequest = z.infer<typeof parseEmailRequestSchema>
export type ParseEmailResult = z.infer<typeof parseEmailResultSchema>
export type CompanyInfo = z.infer<typeof companyInfoSchema>
export type PrepPayload = z.infer<typeof prepPayloadSchema>