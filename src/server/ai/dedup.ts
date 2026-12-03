import { longestCommonSubstringLength } from '@/mocks/match'
import type { AiPrepPayload } from '@/server/ai/prep-schema'

export const QUESTION_SIMILARITY_THRESHOLD = 12

export function collectQuestions(payload: AiPrepPayload): string[] {
  const groups = [
    ...payload.techQuestions,
    ...payload.projectQuestions,
    ...payload.behaviorQuestions,
  ]
  return groups.map((item) => item.question.trim()).filter((item) => item.length > 0)
}

function normalizeQuestion(text: string): string {
  return text.replace(/[\s，。；：、！？"'（）()【】[\]<>《》]/g, '').toLowerCase()
}

export function isRepeatedQuestion(question: string, history: string[]): boolean {
  const normalized = normalizeQuestion(question)
  if (normalized.length === 0) return false

  return history.some((item) => {
    const previous = normalizeQuestion(item)
    if (previous.length === 0) return false
    if (previous === normalized) return true
    if (previous.includes(normalized) || normalized.includes(previous)) return true
    return longestCommonSubstringLength(previous, normalized) >= QUESTION_SIMILARITY_THRESHOLD
  })
}

export function countRepeatedQuestions(payload: AiPrepPayload, history: string[]): number {
  if (history.length === 0) return 0
  return collectQuestions(payload).filter((question) => isRepeatedQuestion(question, history)).length
}