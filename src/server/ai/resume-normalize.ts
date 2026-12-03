import { z } from 'zod'
import { callAI } from '@/server/ai/call-ai'
import { buildResumeNormalizeMessages } from '@/server/ai/prompts'

const resumeProfileSchema = z.object({
  name: z.string().max(40).nullable(),
  email: z.string().max(120).nullable(),
  education: z.string().max(20).nullable(),
  major: z.string().max(60).nullable(),
  graduateYear: z.number().int().min(1900).max(2100).nullable(),
})

export const resumeNormalizeSchema = z.object({
  resumeText: z.string().min(1).max(20_000),
  suggestions: z.array(z.string().min(5).max(120)).min(3).max(8),
  profile: resumeProfileSchema,
})

export type ResumeNormalizePayload = z.infer<typeof resumeNormalizeSchema>
export type ResumeProfile = z.infer<typeof resumeProfileSchema>

export interface ResumeNormalizeResult {
  resumeText: string
  suggestions: string[]
  profile: ResumeProfile
  fallback: boolean
  model: string
}

export const FALLBACK_RESUME_SUGGESTIONS = [
  '优先使用一页 PDF，文件名建议「姓名-岗位-学校.pdf」。',
  '按「基本信息-教育背景-技能栈-项目/实习-荣誉」顺序组织内容。',
  '每段经历用动词开头，补充具体职责、技术方案和量化结果。',
  '删除与目标岗位无关的经历，突出岗位关键词与个人贡献。',
]

const EMPTY_PROFILE: ResumeProfile = {
  name: null,
  email: null,
  education: null,
  major: null,
  graduateYear: null,
}

const MAX_SOURCE_LENGTH = 6_000

function clampSource(text: string): string {
  return text.trim().slice(0, MAX_SOURCE_LENGTH)
}

function cleanText(value: string | null): string | null {
  if (value === null) return null
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

function cleanProfile(profile: ResumeProfile): ResumeProfile {
  return {
    name: cleanText(profile.name),
    email: cleanText(profile.email),
    education: cleanText(profile.education),
    major: cleanText(profile.major),
    graduateYear: profile.graduateYear,
  }
}

export async function normalizeResume(text: string): Promise<ResumeNormalizeResult> {
  const source = clampSource(text)
  const result = await callAI<ResumeNormalizePayload>({
    messages: buildResumeNormalizeMessages(source),
    schema: resumeNormalizeSchema,
    fallback: () => ({
      resumeText: source,
      suggestions: FALLBACK_RESUME_SUGGESTIONS,
      profile: EMPTY_PROFILE,
    }),
    timeoutMs: 60_000,
    temperature: 0.4,
    maxAttempts: 1,
  })

  return {
    resumeText: result.data.resumeText.slice(0, 20_000),
    suggestions: result.data.suggestions.slice(0, 6),
    profile: cleanProfile(result.data.profile),
    fallback: result.fallback,
    model: result.model,
  }
}