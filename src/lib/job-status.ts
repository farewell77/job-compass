export interface JobStatusOption {
  id: string
  label: string
}

export const JOB_STATUS_OPTIONS: readonly JobStatusOption[] = [
  { id: 'active', label: '🧭 求职进行中' },
  { id: 'applying', label: '🚀 努力投递中' },
  { id: 'written', label: '✍️ 准备笔试' },
  { id: 'interviewing', label: '🎯 面试冲刺中' },
  { id: 'offer', label: '🎉 已拿 Offer' },
  { id: 'resting', label: '😮‍💨 焦虑躺平中' },
  { id: 'waiting', label: '🍵 佛系等待中' },
]

export const DEFAULT_JOB_STATUS: JobStatusOption = JOB_STATUS_OPTIONS[0]!

export function isJobStatusId(value: string): boolean {
  return JOB_STATUS_OPTIONS.some((option) => option.id === value)
}

export function getJobStatus(id: string | null | undefined): JobStatusOption {
  return JOB_STATUS_OPTIONS.find((option) => option.id === id) ?? DEFAULT_JOB_STATUS
}