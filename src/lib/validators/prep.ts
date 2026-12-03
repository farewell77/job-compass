import { z } from 'zod'

export const techQuestionSchema = z.object({
  question: z.string().min(1),
  category: z.string().min(1),
  difficulty: z.enum(['简单', '中等', '困难']),
  answerGuide: z.string().min(1),
  example: z.string().min(1).optional(),
})

export const projectQuestionSchema = z.object({
  question: z.string().min(1),
  context: z.string().min(1),
  answerGuide: z.string().min(1),
  example: z.string().min(1).optional(),
})

export const behaviorQuestionSchema = z.object({
  question: z.string().min(1),
  starHint: z.string().min(1),
  answerGuide: z.string().min(1),
  example: z.string().min(1).optional(),
})

export const prepPayloadSchema = z.object({
  techQuestions: z.array(techQuestionSchema).min(1),
  projectQuestions: z.array(projectQuestionSchema).min(1),
  behaviorQuestions: z.array(behaviorQuestionSchema).min(1),
  pitfalls: z.array(z.string()).min(1),
  prepTip: z.string().min(1),
})

export type PrepPayload = z.infer<typeof prepPayloadSchema>

export function parsePrepPayload(raw: string): PrepPayload | null {
  try {
    const json: unknown = JSON.parse(raw)
    const result = prepPayloadSchema.safeParse(json)
    return result.success ? result.data : null
  } catch {
    return null
  }
}