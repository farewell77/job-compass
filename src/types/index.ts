export interface User {
  id: string
  name: string
  email: string
  contactEmail?: string | null
  education: string | null
  major: string | null
  graduateYear: number | null
  resumeText: string | null
  createdAt: string
  updatedAt: string
}

export interface Application {
  id: string
  userId: string
  companyName: string
  jobTitle: string
  channel: string
  jdText: string | null
  salaryRange: string | null
  location: string | null
  status: string
  statusHistory: string
  tags: string
  note: string | null
  appliedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Interview {
  id: string
  userId: string
  applicationId: string
  round: number | null
  interviewType: string
  scheduledAt: string
  duration: number | null
  format: string
  location: string | null
  status: string
  feedback: string | null
  result: string | null
  createdAt: string
  updatedAt: string
}

export interface PrepQuestion {
  id: string
  userId: string
  applicationId: string
  questions: string
  model: string
  generatedAt: string
}

export interface ApplicationListItem extends Application {
  interviewCount: number
  nextInterviewAt: string | null
}

export interface ApplicationDetail {
  application: Application
  interviews: Interview[]
  prepQuestion: PrepQuestion | null
}

export interface ListApplicationsQuery {
  q?: string
  status?: string
  channel?: string
  page?: number
  pageSize?: number
}

export interface ListApplicationsResult {
  items: ApplicationListItem[]
  total: number
  page: number
  pageSize: number
}

export interface DashboardTodo {
  interviewId: string
  applicationId: string
  companyName: string
  jobTitle: string
  interviewType: string
  scheduledAt: string
  status: string
}

export interface InterviewWithApplication extends Interview {
  companyName: string
  jobTitle: string
}

export interface DashboardStats {
  total: number
  written: number
  interviewing: number
  offers: number
  statusDistribution: { status: string; count: number }[]
  upcomingInterviews: InterviewWithApplication[]
  todayInterviews: InterviewWithApplication[]
  todos: DashboardTodo[]
}

export interface FunnelData {
  total: number
  written: number
  interviewed: number
  offer: number
  conversion: {
    totalToWritten: number
    writtenToInterviewed: number
    interviewedToOffer: number
  }
}

export type EmailType = '面试通知' | '笔试通知' | '拒信' | 'Offer通知' | '无法识别'

export interface ParseEmailResult {
  type: EmailType
  companyName: string | null
  jobTitle: string | null
  round: 1 | 2 | 3 | null
  roundLabel: '一面' | '二面' | '三面' | 'HR面' | '笔试' | null
  scheduledAt: string | null
  format: '线上' | '线下' | null
  location: string | null
  confidence: number
  fallback?: boolean
}

export interface MatchCandidate {
  applicationId: string
  companyName: string
  jobTitle: string
  status: string
}

export interface ParseEmailResponse {
  result: ParseEmailResult
  candidates: MatchCandidate[]
  fallback: boolean
}

export interface ParseImageResponse {
  text: string
  result: ParseEmailResult
  candidates: MatchCandidate[]
  fallback: boolean
  model?: string
}

export interface TechQuestion {
  question: string
  category: string
  difficulty: '简单' | '中等' | '困难'
  answerGuide: string
  example?: string
}

export interface ProjectQuestion {
  question: string
  context: string
  answerGuide: string
  example?: string
}

export interface BehaviorQuestion {
  question: string
  starHint: string
  answerGuide: string
  example?: string
}

export interface PrepQuestionPayload {
  techQuestions: TechQuestion[]
  projectQuestions: ProjectQuestion[]
  behaviorQuestions: BehaviorQuestion[]
  pitfalls: string[]
  prepTip: string
}

export interface ApiError {
  code: string
  message: string
}

export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: ApiError }