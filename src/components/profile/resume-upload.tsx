'use client'

import { useRef, useState } from 'react'
import { Alert, App, Button, Collapse, Space, Typography } from 'antd'
import { FileTextOutlined, UploadOutlined } from '@ant-design/icons'
import { api } from '@/lib/api-client'
import { compressImage, ImageError } from '@/lib/image'

export interface ResumeProfile {
  name: string | null
  email: string | null
  education: string | null
  major: string | null
  graduateYear: number | null
}

export interface ResumeParseOutcome {
  resumeText: string
  profile: ResumeProfile | null
  suggestions: string[]
}

interface ResumeUploadProps {
  onResult: (result: ResumeParseOutcome) => void
  onLoadingChange?: (loading: boolean) => void
}

interface ResumeParseResponse {
  text?: string
  resumeText?: string
  suggestions?: string[]
  profile?: ResumeProfile | null
  fallback?: boolean
}

const ACCEPT = 'application/pdf,image/png,image/jpeg,image/webp'
const MAX_PDF_BYTES = 5 * 1024 * 1024

const STATIC_SUGGESTIONS = [
  '优先使用一页 PDF，文件名建议「姓名-岗位-学校.pdf」。',
  '按「基本信息-教育背景-技能栈-项目/实习-荣誉」顺序组织内容。',
  '每段经历用动词开头，补充具体职责、技术方案和量化结果。',
  '删除与目标岗位无关的经历，突出岗位关键词与个人贡献。',
]

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const commaIndex = result.indexOf(',')
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result)
    }
    reader.onerror = () => reject(new Error('文件读取失败，请重试'))
    reader.readAsDataURL(file)
  })
}

export function ResumeUpload({ onResult, onLoadingChange }: ResumeUploadProps) {
  const { message } = App.useApp()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<string[]>([])

  function applyResult(result: ResumeParseResponse): void {
    const resumeText = (result.resumeText ?? result.text ?? '').trim()
    if (resumeText.length === 0) {
      setError('没有识别到简历文字，请换一个文件或粘贴文本')
      return
    }
    const tips = (result.suggestions ?? []).slice(0, 6)
    setSuggestions(tips)
    onResult({
      resumeText: resumeText.slice(0, 20_000),
      profile: result.profile ?? null,
      suggestions: tips,
    })
    if (result.fallback) {
      message.warning('AI 整理暂不可用，已填入原始文本')
    } else {
      message.success('简历已识别并整理，请核对内容后点击「保存资料」')
    }
  }

  async function handleFile(file: File | undefined): Promise<void> {
    if (!file) return
    setError(null)
    setSuggestions([])
    setUploading(true)
    onLoadingChange?.(true)
    try {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
      if (isPdf) {
        if (file.size > MAX_PDF_BYTES) {
          setError('PDF 不能超过 5MB，请压缩后重试')
          return
        }
        const fileBase64 = await readFileAsBase64(file)
        const result = await api.post<ResumeParseResponse>('/api/ai/parse-resume-pdf', {
          fileBase64,
        })
        applyResult(result)
        return
      }

      const compressed = await compressImage(file)
      const result = await api.post<ResumeParseResponse>('/api/ai/parse-resume', {
        imageBase64: compressed.base64,
        mimeType: compressed.mimeType,
      })
      applyResult(result)
    } catch (reason) {
      if (reason instanceof ImageError) setError(reason.message)
      else setError(reason instanceof Error ? reason.message : '简历识别失败，请稍后重试')
    } finally {
      setUploading(false)
      onLoadingChange?.(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const tips = suggestions.length > 0 ? suggestions : STATIC_SUGGESTIONS

  return (
    <div style={{ marginBottom: 12 }}>
      <Space wrap>
        <Button icon={<UploadOutlined />} loading={uploading} onClick={() => inputRef.current?.click()}>
          上传简历识别
        </Button>
        <Typography.Text type="secondary">
          支持 PDF（≤5MB）与 PNG / JPG / WebP；上传后 AI 会提取并整理，约需 10–30 秒
        </Typography.Text>
      </Space>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        style={{ display: 'none' }}
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />
      {error ? <Alert style={{ marginTop: 8 }} type="warning" showIcon message={error} /> : null}
      {uploading ? (
        <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
          AI 正在识别并整理简历，完成后会自动覆盖基本资料…
        </Typography.Text>
      ) : (
        <Collapse
          size="small"
          style={{ marginTop: 12 }}
          items={[
            {
              key: 'format-tips',
              label: (
                <Space size={6}>
                  <FileTextOutlined />
                  {suggestions.length > 0 ? 'AI 简历建议' : '简历格式建议'}
                </Space>
              ),
              children: (
                <Typography.Paragraph style={{ marginBottom: 0 }}>
                  <ul style={{ paddingLeft: 18, margin: 0 }}>
                    {tips.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </Typography.Paragraph>
              ),
            },
          ]}
        />
      )}
    </div>
  )
}