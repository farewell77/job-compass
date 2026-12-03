import { z } from 'zod'
import {
  behaviorQuestionSchema,
  projectQuestionSchema,
  techQuestionSchema,
} from '@/lib/validators/prep'

const answerGuideSchema = z
  .string()
  .min(60, 'answerGuide 至少 60 字')
  .max(180, 'answerGuide 最多 180 字')

const techQuestionStrictSchema = techQuestionSchema.extend({
  category: z.string().min(1).max(30),
  answerGuide: answerGuideSchema,
})

const projectQuestionStrictSchema = projectQuestionSchema.extend({
  answerGuide: answerGuideSchema,
})

const behaviorQuestionStrictSchema = behaviorQuestionSchema.extend({
  answerGuide: answerGuideSchema,
})

export const aiPrepPayloadSchema = z
  .object({
    techQuestions: z.array(techQuestionStrictSchema).length(5, '技术题必须为 5 道'),
    projectQuestions: z.array(projectQuestionStrictSchema).length(3, '项目题必须为 3 道'),
    behaviorQuestions: z.array(behaviorQuestionStrictSchema).length(2, '行为题必须为 2 道'),
    pitfalls: z.array(z.string().min(5).max(120)).length(3, 'pitfalls 必须为 3 条'),
    prepTip: z.string().min(10).max(300),
  })
  .superRefine((value, ctx) => {
    const simpleCount = value.techQuestions.filter((item) => item.difficulty === '简单').length
    const mediumCount = value.techQuestions.filter((item) => item.difficulty === '中等').length
    const hardCount = value.techQuestions.filter((item) => item.difficulty === '困难').length

    if (simpleCount !== 1 || mediumCount !== 3 || hardCount !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: '技术题难度必须为 1 简单 / 3 中等 / 1 困难',
        path: ['techQuestions'],
      })
    }
  })

export type AiPrepPayload = z.infer<typeof aiPrepPayloadSchema>
function checkTechDifficulty(
  items: { difficulty: string }[],
  ctx: z.RefinementCtx,
): void {
  const simpleCount = items.filter((item) => item.difficulty === '简单').length
  const mediumCount = items.filter((item) => item.difficulty === '中等').length
  const hardCount = items.filter((item) => item.difficulty === '困难').length

  if (simpleCount !== 1 || mediumCount !== 3 || hardCount !== 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: '技术题难度必须为 1 简单 / 3 中等 / 1 困难',
      path: ['techQuestions'],
    })
  }
}

export const techSegmentSchema = z.object({
  techQuestions: z
    .array(techQuestionStrictSchema)
    .length(5, '技术题必须为 5 道')
    .superRefine(checkTechDifficulty),
})

export const projectSegmentSchema = z.object({
  projectQuestions: z.array(projectQuestionStrictSchema).length(3, '项目题必须为 3 道'),
})

export const behaviorSegmentSchema = z.object({
  behaviorQuestions: z.array(behaviorQuestionStrictSchema).length(2, '行为题必须为 2 道'),
})

export const extrasSegmentSchema = z.object({
  pitfalls: z.array(z.string().min(3).max(120)).min(2).max(6),
  prepTip: z.string().min(5).max(300),
})

export type TechSegment = z.infer<typeof techSegmentSchema>
export type ProjectSegment = z.infer<typeof projectSegmentSchema>
export type BehaviorSegment = z.infer<typeof behaviorSegmentSchema>
export type ExtrasSegment = z.infer<typeof extrasSegmentSchema>