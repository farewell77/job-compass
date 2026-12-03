'use client'

import { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api-client'
import { compressImage, ImageError } from '@/lib/image'
import type { SelectedImage } from '@/lib/image'
import type { ParseEmailResponse, ParseImageResponse } from '@/types'

interface UseImageRecognitionOptions {
  onParsed: (response: ParseEmailResponse) => void
  onWarn: (message: string) => void
}

export interface ImageRecognitionState {
  image: SelectedImage | null
  text: string
  compressing: boolean
  reparsing: boolean
  error: string | null
  setText: (value: string) => void
  clearError: () => void
  selectFile: (file: File) => void
  retry: () => void
  reparse: () => void
  reset: () => void
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ImageError) return error.message
  return error instanceof Error ? error.message : fallback
}

export function useImageRecognition({
  onParsed,
  onWarn,
}: UseImageRecognitionOptions): ImageRecognitionState {
  const [image, setImage] = useState<SelectedImage | null>(null)
  const [text, setText] = useState('')
  const [compressing, setCompressing] = useState(false)
  const [reparsing, setReparsing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const previewRef = useRef<string | null>(null)
  const textRef = useRef(text)
  textRef.current = text
  const callbacksRef = useRef({ onParsed, onWarn })
  callbacksRef.current = { onParsed, onWarn }

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    },
    [],
  )

  async function requestParse(target: SelectedImage): Promise<void> {
    try {
      const result = await api.post<ParseImageResponse>('/api/ai/parse-image', {
        imageBase64: target.base64,
        mimeType: target.mimeType,
      })
      if (result.fallback) {
        setError('图片识别服务繁忙，已保留原图，请改用粘贴文本')
        setText('')
        return
      }
      setText(result.text)
      if (!result.text.trim() || result.result.type === '无法识别') {
        setError('没有识别到招聘信息，请换一张更清晰的截图，或改用粘贴文本')
        return
      }
      callbacksRef.current.onParsed({
        result: result.result,
        candidates: result.candidates,
        fallback: result.fallback,
      })
    } catch (reason) {
      setError(errorMessage(reason, '图片识别失败，请稍后重试'))
    }
  }

  async function runSelect(file: File): Promise<void> {
    setError(null)
    setCompressing(true)
    try {
      const compressed = await compressImage(file)
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
      const previewUrl = URL.createObjectURL(file)
      previewRef.current = previewUrl
      const next: SelectedImage = {
        ...compressed,
        fileName: file.name || '招聘截图',
        previewUrl,
      }
      setImage(next)
      setText('')
      await requestParse(next)
    } catch (reason) {
      setError(errorMessage(reason, '图片处理失败，请换一张图片重试'))
    } finally {
      setCompressing(false)
    }
  }

  async function runRetry(): Promise<void> {
    if (!image) return
    setError(null)
    setCompressing(true)
    try {
      await requestParse(image)
    } finally {
      setCompressing(false)
    }
  }

  async function runReparse(): Promise<void> {
    const content = textRef.current
    if (content.trim().length < 10) return
    setReparsing(true)
    setError(null)
    try {
      const result = await api.post<ParseEmailResponse>('/api/ai/parse-email', {
        emailText: content,
      })
      callbacksRef.current.onParsed(result)
    } catch (reason) {
      setError(errorMessage(reason, '重新解析失败，请稍后重试'))
    } finally {
      setReparsing(false)
    }
  }

  function reset(): void {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current)
      previewRef.current = null
    }
    setImage(null)
    setText('')
    setError(null)
  }

  return {
    image,
    text,
    compressing,
    reparsing,
    error,
    setText,
    clearError: () => setError(null),
    selectFile: (file) => void runSelect(file),
    retry: () => void runRetry(),
    reparse: () => void runReparse(),
    reset,
  }
}