import type { z } from 'zod'
import { prisma } from '@/server/db'
import { callAI } from '@/server/ai/call-ai'
import { FALLBACK_PREP } from '@/server/ai/fallback'
import { isRepeatedQuestion } from '@/server/ai/dedup'
import {
  BEHAVIOR_ANGLES,
  PREP_FOCUS_ANGLES,
  PROJECT_ANGLES,
  buildBehaviorQuestionsMessages,
  buildPrepExtrasMessages,
  buildProjectQuestionsMessages,
  buildTechQuestionsMessages,
} from '@/server/ai/prompts'
import type { PrepPromptInput } from '@/server/ai/prompts'
import {
  aiPrepPayloadSchema,
  behaviorSegmentSchema,
  extrasSegmentSchema,
  projectSegmentSchema,
  techSegmentSchema,
} from '@/server/ai/prep-schema'
import type {
  AiPrepPayload,
  BehaviorSegment,
  ExtrasSegment,
  ProjectSegment,
  TechSegment,
} from '@/server/ai/prep-schema'
import type { ChatJSONParams } from '@/server/ai/provider'
import { prepPayloadSchema } from '@/lib/validators/prep'
import type { PrepPayload } from '@/lib/validators/prep'

const PREP_TEMPERATURE = 0.9
const PREP_TIMEOUT_MS = 60_000
const HISTORY_RECORD_LIMIT = 1
const HISTORY_QUESTION_LIMIT = 10
const RETRY_EXTRA_LIMIT = 8
const MAX_REPEATED_PER_SEGMENT = 1

export interface GeneratedPrep {
  payload: PrepPayload
  fallback: boolean
  model: string
  generatedAt: string
}

interface RecentQuestions {
  tech: string[]
  project: string[]
  behavior: string[]
}

interface SegmentResult<T> {
  data: T
  fallback: boolean
  model: string
}

interface SegmentOptions<T> {
  buildMessages: (extraHistory: string[]) => ChatJSONParams['messages']
  schema: z.ZodType<T>
  fallback: () => T
  getTexts: (data: T) => string[]
  history: string[]
  allowRetry?: boolean
}

async function loadRecentQuestions(
  userId: string,
  applicationId: string,
): Promise<RecentQuestions> {
  const records = await prisma.prepQuestion.findMany({
    where: { userId, applicationId, model: { not: 'seed-fallback' } },
    orderBy: { generatedAt: 'desc' },
    take: HISTORY_RECORD_LIMIT,
    select: { questions: true },
  })

  const result: RecentQuestions = { tech: [], project: [], behavior: [] }
  const seen = new Map<keyof RecentQuestions, Set<string>>([
    ['tech', new Set<string>()],
    ['project', new Set<string>()],
    ['behavior', new Set<string>()],
  ])

  for (const record of records) {
    try {
      const parsed: unknown = JSON.parse(record.questions)
      const payload = prepPayloadSchema.safeParse(parsed)
      if (!payload.success) continue

      const groups: Array<[keyof RecentQuestions, string[]]> = [
        ['tech', payload.data.techQuestions.map((item) => item.question)],
        ['project', payload.data.projectQuestions.map((item) => item.question)],
        ['behavior', payload.data.behaviorQuestions.map((item) => item.question)],
      ]

      for (const [key, questions] of groups) {
        const target = result[key]
        const seenSet = seen.get(key)
        if (!target || !seenSet) continue
        for (const raw of questions) {
          if (target.length >= HISTORY_QUESTION_LIMIT) break
          const text = raw.trim()
          if (text.length === 0 || seenSet.has(text)) continue
          seenSet.add(text)
          target.push(text)
        }
      }
    } catch {
      console.error('[ai] 历史题库解析失败')
    }
  }

  return result
}

function pickAngles(pool: readonly string[], count: number): string[] {
  const remaining = [...pool]
  const picked: string[] = []
  while (picked.length < count && remaining.length > 0) {
    const index = Math.floor(Math.random() * remaining.length)
    const item = remaining.splice(index, 1)[0]
    if (item) picked.push(item)
  }
  return picked
}

function pickFocusAngle(): string {
  const picked = pickAngles(PREP_FOCUS_ANGLES, 1)
  return picked[0] ?? '基础原理与底层机制'
}

function countRepeatedTexts(texts: string[], history: string[]): number {
  if (history.length === 0) return 0
  return texts.filter((text) => isRepeatedQuestion(text, history)).length
}

function normalizeExtras(data: ExtrasSegment): { pitfalls: string[]; prepTip: string } {
  const pitfalls = data.pitfalls
    .map((item) => item.trim())
    .filter((item) => item.length >= 5)
    .slice(0, 3)

  while (pitfalls.length < 3) {
    const fallbackItem = FALLBACK_PREP.pitfalls[pitfalls.length]
    pitfalls.push(fallbackItem ?? '面试前再核对一遍岗位要求与项目细节。')
  }

  const prepTip = data.prepTip.trim()
  return {
    pitfalls,
    prepTip: prepTip.length >= 10 ? prepTip : FALLBACK_PREP.prepTip,
  }
}

async function generateSegment<T>(options: SegmentOptions<T>): Promise<SegmentResult<T>> {
  const first = await callAI<T>({
    messages: options.buildMessages([]),
    schema: options.schema,
    fallback: options.fallback,
    temperature: PREP_TEMPERATURE,
    timeoutMs: PREP_TIMEOUT_MS,
    maxAttempts: 1,
  })

  let best = first
  let repeated = first.fallback
    ? Number.POSITIVE_INFINITY
    : countRepeatedTexts(options.getTexts(first.data), options.history)

  if (options.allowRetry !== false && (first.fallback || repeated > MAX_REPEATED_PER_SEGMENT)) {
    const extraHistory = first.fallback
      ? []
      : options.getTexts(first.data).slice(0, RETRY_EXTRA_LIMIT)
    const retry = await callAI<T>({
      messages: options.buildMessages(extraHistory),
      schema: options.schema,
      fallback: options.fallback,
      temperature: PREP_TEMPERATURE,
      timeoutMs: PREP_TIMEOUT_MS,
      maxAttempts: 1,
    })
    const retryRepeated = retry.fallback
      ? Number.POSITIVE_INFINITY
      : countRepeatedTexts(options.getTexts(retry.data), options.history)
    if (retryRepeated < repeated) {
      best = retry
      repeated = retryRepeated
    }
  }

  return { data: best.data, fallback: best.fallback, model: best.model }
}

export async function generatePrepQuestions(
  userId: string,
  applicationId: string,
): Promise<GeneratedPrep | null> {
  const application = await prisma.application.findFirst({
    where: { id: applicationId, userId },
  })
  if (!application) return null

  const user = await prisma.user.findFirst({ where: { id: userId } })
  const history = await loadRecentQuestions(userId, applicationId)

  const base: PrepPromptInput = {
    jdText: application.jdText,
    resumeText: user?.resumeText ?? null,
    companyName: application.companyName,
    jobTitle: application.jobTitle,
  }

  const focusAngle = pickFocusAngle()
  const projectAngles = pickAngles(PROJECT_ANGLES, 3)
  const behaviorAngles = pickAngles(BEHAVIOR_ANGLES, 2)

  const [tech, project, behavior, extras] = await Promise.all([
    generateSegment<TechSegment>({
      buildMessages: (extraHistory) =>
        buildTechQuestionsMessages({
          ...base,
          previousQuestions: [...history.tech, ...extraHistory],
          focusAngle,
        }),
      schema: techSegmentSchema,
      fallback: () => ({ techQuestions: FALLBACK_PREP.techQuestions }),
      getTexts: (data) => data.techQuestions.map((item) => item.question),
      history: history.tech,
    }),
    generateSegment<ProjectSegment>({
      buildMessages: (extraHistory) =>
        buildProjectQuestionsMessages({
          ...base,
          previousQuestions: [...history.project, ...extraHistory],
          projectAngles,
        }),
      schema: projectSegmentSchema,
      fallback: () => ({ projectQuestions: FALLBACK_PREP.projectQuestions }),
      getTexts: (data) => data.projectQuestions.map((item) => item.question),
      history: history.project,
    }),
    generateSegment<BehaviorSegment>({
      buildMessages: (extraHistory) =>
        buildBehaviorQuestionsMessages({
          ...base,
          previousQuestions: [...history.behavior, ...extraHistory],
          behaviorAngles,
        }),
      schema: behaviorSegmentSchema,
      fallback: () => ({ behaviorQuestions: FALLBACK_PREP.behaviorQuestions }),
      getTexts: (data) => data.behaviorQuestions.map((item) => item.question),
      history: history.behavior,
    }),
    generateSegment<ExtrasSegment>({
      buildMessages: () => buildPrepExtrasMessages({ ...base }),
      schema: extrasSegmentSchema,
      fallback: () => ({
        pitfalls: FALLBACK_PREP.pitfalls,
        prepTip: FALLBACK_PREP.prepTip,
      }),
      getTexts: () => [],
      history: [],
      allowRetry: false,
    }),
  ])

  const normalizedExtras = normalizeExtras(extras.data)
  const merged: AiPrepPayload = {
    techQuestions: tech.data.techQuestions,
    projectQuestions: project.data.projectQuestions,
    behaviorQuestions: behavior.data.behaviorQuestions,
    pitfalls: normalizedExtras.pitfalls,
    prepTip: normalizedExtras.prepTip,
  }

  const validated = aiPrepPayloadSchema.safeParse(merged)
  const payload: PrepPayload = validated.success ? validated.data : FALLBACK_PREP
  const fallback = !validated.success || tech.fallback || project.fallback || behavior.fallback
  const model = tech.model || project.model || behavior.model || extras.model || 'unknown'

  const record = await prisma.prepQuestion.create({
    data: {
      userId,
      applicationId,
      questions: JSON.stringify(payload),
      model,
    },
  })

  return {
    payload,
    fallback,
    model,
    generatedAt: record.generatedAt.toISOString(),
  }
}