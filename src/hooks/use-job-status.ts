'use client'

import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_JOB_STATUS, getJobStatus, isJobStatusId } from '@/lib/job-status'
import type { JobStatusOption } from '@/lib/job-status'

const STORAGE_PREFIX = 'jobhunter:job-status'

export function useJobStatus(userId?: string | null) {
  const storageKey = userId ? `${STORAGE_PREFIX}:${userId}` : STORAGE_PREFIX
  const [status, setStatusState] = useState<JobStatusOption>(DEFAULT_JOB_STATUS)

  useEffect(() => {
    try {
      setStatusState(getJobStatus(window.localStorage.getItem(storageKey)))
    } catch {
      // 隐私模式下读取失败时保持默认状态
      setStatusState(DEFAULT_JOB_STATUS)
    }

    function handleStorage(event: StorageEvent): void {
      if (event.key !== storageKey) return
      setStatusState(getJobStatus(event.newValue))
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [storageKey])

  const setStatus = useCallback(
    (id: string) => {
      if (!isJobStatusId(id)) return
      setStatusState(getJobStatus(id))
      try {
        window.localStorage.setItem(storageKey, id)
      } catch {
        // 忽略存储异常，界面仍立即更新
      }
    },
    [storageKey],
  )

  return { status, setStatus }
}