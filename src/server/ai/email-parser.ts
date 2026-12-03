import type { Application } from '@prisma/client'
import { matchCandidates, parseEmailText } from '@/mocks/match'
import { toClientApplication } from '@/server/serialize'
import type { MatchCandidate, ParseEmailResult } from '@/types'

export interface RuleParseOutput {
  result: ParseEmailResult
  candidates: MatchCandidate[]
}

export function parseEmailByRules(
  emailText: string,
  applications: Application[],
): RuleParseOutput {
  const clientApplications = applications.map(toClientApplication)
  const result = parseEmailText(emailText, clientApplications)
  const candidates = matchCandidates(result.companyName, result.jobTitle, clientApplications)
  return { result, candidates }
}

export function findMatchCandidates(
  companyName: string | null,
  jobTitle: string | null,
  applications: Application[],
): MatchCandidate[] {
  return matchCandidates(companyName, jobTitle, applications.map(toClientApplication))
}