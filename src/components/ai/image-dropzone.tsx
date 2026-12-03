'use client'

import { useEffect, useRef, useState } from 'react'
import type { DragEvent, KeyboardEvent } from 'react'
import { Alert, Button, Space, Spin } from 'antd'
import {
  CloudUploadOutlined,
  DeleteOutlined,
  FileImageOutlined,
  SwapOutlined,
} from '@ant-design/icons'
import { IMAGE_ACCEPT } from '@/lib/image'
import type { SelectedImage } from '@/lib/image'

interface ImageDropzoneProps {
  image: SelectedImage | null
  busy: boolean
  error: string | null
  onSelect: (file: File) => void
  onClear: () => void
}

export function ImageDropzone({ image, busy, error, onSelect, onClear }: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  function openPicker(): void {
    if (busy) return
    inputRef.current?.click()
  }

  function handleFile(file: File | null | undefined): void {
    if (!file || busy) return
    onSelect(file)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault()
    setDragging(false)
    handleFile(event.dataTransfer.files?.[0])
  }

  useEffect(() => {
    function handleWindowPaste(event: ClipboardEvent): void {
      const item = Array.from(event.clipboardData?.items ?? []).find((entry) =>
        entry.type.startsWith('image/'),
      )
      if (!item) return
      const file = item.getAsFile()
      if (!file || busy) return
      event.preventDefault()
      onSelect(file)
    }

    window.addEventListener('paste', handleWindowPaste)
    return () => window.removeEventListener('paste', handleWindowPaste)
  }, [busy, onSelect])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    openPicker()
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        hidden
        onChange={(event) => {
          handleFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      {image ? (
        <div>
          <div style={{ position: 'relative' }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- blob 预览无法交由 next/image 优化 */}
            <img
              src={image.previewUrl}
              alt="待识别的招聘截图"
              style={{
                display: 'block',
                width: '100%',
                maxHeight: 280,
                objectFit: 'contain',
                background: '#fafafa',
                border: '1px solid #f0f0f0',
                borderRadius: 10,
              }}
            />
            <Button
              danger
              size="small"
              icon={<DeleteOutlined />}
              disabled={busy}
              onClick={onClear}
              style={{ position: 'absolute', top: 8, right: 8 }}
            >
              移除
            </Button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              marginTop: 10,
              fontSize: 12,
              color: '#8c8c8c',
            }}
          >
            <span
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '70%',
              }}
            >
              <FileImageOutlined /> {image.fileName}
            </span>
            <span>
              {image.width}×{image.height} · {(image.bytes / 1024).toFixed(0)}KB
            </span>
          </div>

          <Button
            block
            icon={<SwapOutlined />}
            disabled={busy}
            onClick={openPicker}
            style={{ marginTop: 10 }}
          >
            更换截图
          </Button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label="上传招聘截图"
          onClick={openPicker}
          onKeyDown={handleKeyDown}

          onDragOver={(event) => {
            event.preventDefault()
            if (!busy) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          style={{
            minHeight: 224,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px 16px',
            textAlign: 'center',
            cursor: busy ? 'progress' : 'pointer',
            outline: 'none',
            border: `1.5px dashed ${dragging ? '#1677ff' : '#d9d9d9'}`,
            background: dragging ? '#f0f7ff' : '#fafafa',
            borderRadius: 10,
            transition: 'border-color 0.2s, background 0.2s',
          }}
        >
          {busy ? (
            <Spin tip="正在处理图片…">
              <div style={{ width: 1, height: 72 }} />
            </Spin>
          ) : (
            <>
              <CloudUploadOutlined style={{ fontSize: 34, color: '#1677ff' }} />
              <div style={{ marginTop: 10, fontSize: 14, fontWeight: 500 }}>
                拖拽截图到这里，或点击选择
              </div>
              <div style={{ marginTop: 6, fontSize: 12, color: '#8c8c8c', lineHeight: 1.8 }}>
                支持 PNG / JPG / WEBP，也可以直接按 Ctrl+V 粘贴截图
                <br />
                邮箱、招聘 App、微信里的通知截图都可以
              </div>
            </>
          )}
        </div>
      )}

      {error ? (
        <Alert
          type="warning"
          showIcon
          message={error}
          style={{ marginTop: 12 }}
        />
      ) : null}

      {image && busy ? (
        <Space size={8} style={{ marginTop: 12, fontSize: 12, color: '#8c8c8c' }}>
          <Spin size="small" />
          正在识别截图中的招聘信息…
        </Space>
      ) : null}
    </div>
  )
}