import { z } from 'zod'
import { INTERVIEW_FORMATS, INTERVIEW_RESULTS, INTERVIEW_STATUS, INTERVIEW_TYPES } from '@/lib/constants'

const dateTimeString = z.string().refine((value) => !Number.isNaN(Date.parse(value)), '时间格式不正确')

export const createInterviewSchema = z.object({
  applicationId: z.string().trim().min(1, '关联岗位不能为空'),
  interviewType: z.enum(INTERVIEW_TYPES),
  round: z.number().int().min(1).max(5).nullable().optional(),
  scheduledAt: dateTimeString,
  duration: z.number().int().min(5).max(600).nullable().optional(),
  format: z.enum(INTERVIEW_FORMATS),
  location: z.string().trim().max(200).optional(),
  status: z.enum(INTERVIEW_STATUS).optional(),
  feedback: z.string().trim().max(2000).optional(),
  result: z.enum(INTERVIEW_RESULTS).nullable().optional(),
})

export const updateInterviewSchema = createInterviewSchema.partial()

export const listInterviewsQuerySchema = z.object({
  applicationId: z.string().trim().max(64).optional().default(''),
  month: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, '月份格式应为 YYYY-MM')
    .optional(),
})

export type CreateInterviewInput = z.infer<typeof createInterviewSchema>
export type UpdateInterviewInput = z.infer<typeof updateInterviewSchema>