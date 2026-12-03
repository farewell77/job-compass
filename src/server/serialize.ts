import type { Application as PrismaApplication, Interview as PrismaInterview, PrepQuestion as PrismaPrepQuestion, User as PrismaUser } from '@prisma/client'
import type { Application, Interview, PrepQuestion, User } from '@/types'

export function toClientUser(user: PrismaUser): User {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    contactEmail: user.contactEmail,
    education: user.education,
    major: user.major,
    graduateYear: user.graduateYear,
    resumeText: user.resumeText,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  }
}

export function toClientApplication(application: PrismaApplication): Application {
  return {
    id: application.id,
    userId: application.userId,
    companyName: application.companyName,
    jobTitle: application.jobTitle,
    channel: application.channel,
    jdText: application.jdText,
    salaryRange: application.salaryRange,
    location: application.location,
    status: application.status,
    statusHistory: application.statusHistory,
    tags: application.tags,
    note: application.note,
    appliedAt: application.appliedAt ? application.appliedAt.toISOString() : null,
    createdAt: application.createdAt.toISOString(),
    updatedAt: application.updatedAt.toISOString(),
  }
}

export function toClientInterview(interview: PrismaInterview): Interview {
  return {
    id: interview.id,
    userId: interview.userId,
    applicationId: interview.applicationId,
    round: interview.round,
    interviewType: interview.interviewType,
    scheduledAt: interview.scheduledAt.toISOString(),
    duration: interview.duration,
    format: interview.format,
    location: interview.location,
    status: interview.status,
    feedback: interview.feedback,
    result: interview.result,
    createdAt: interview.createdAt.toISOString(),
    updatedAt: interview.updatedAt.toISOString(),
  }
}

export function toClientPrepQuestion(record: PrismaPrepQuestion): PrepQuestion {
  return {
    id: record.id,
    userId: record.userId,
    applicationId: record.applicationId,
    questions: record.questions,
    model: record.model,
    generatedAt: record.generatedAt.toISOString(),
  }
}