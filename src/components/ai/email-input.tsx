'use client'

import { Button, Card, Input, Space, Tabs, Tag } from 'antd'
import { ImportOutlined, ReloadOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { ImageDropzone } from '@/components/ai/image-dropzone'
import type { SelectedImage } from '@/lib/image'

const SAMPLE_INTERVIEW = `【腾讯】面试通知

您好，演示用户：

感谢您投递腾讯后端开发工程师岗位。现邀请您参加一面（技术面）。
时间：2026年11月15日 14:00
形式：线上
会议链接：https://meeting.tencent.com/abc-defg-hij

请提前 10 分钟进入会议室，并准备一段自我介绍。

腾讯招聘团队`

const SAMPLE_WRITTEN = `【美团】笔试通知

您好，演示用户：

感谢您投递美团后端开发工程师岗位。现邀请您参加在线笔试。
时间：2026年11月18日 19:00
形式：线上
笔试链接：https://exam.meituan.com/abc123
考试时长：90 分钟，请提前 15 分钟登录系统完成设备检测。

美团招聘团队`

const SAMPLE_REJECT = `您好，演示用户：

感谢您对美团前端开发工程师岗位的关注。经过综合评估，我们很遗憾地通知您，本次未能进入下一轮面试。

祝您求职顺利，未来有机会再合作。

美团招聘团队`

const SAMPLE_OFFER = `恭喜您通过小米 Java 开发工程师岗位的全部面试！

我们很高兴向您发出录用意向书，请于 3 个工作日内回复确认。薪资与入职安排将由 HR 与您电话沟通。

小米集团人力资源部`

const SAMPLE_MAILS = [
  { label: '面试通知', content: SAMPLE_INTERVIEW },
  { label: '笔试通知', content: SAMPLE_WRITTEN },
  { label: '拒信', content: SAMPLE_REJECT },
  { label: 'Offer', content: SAMPLE_OFFER },
]

export type EmailInputMode = 'text' | 'image'

interface EmailInputProps {
  mode: EmailInputMode
  onModeChange: (mode: EmailInputMode) => void
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  loading: boolean
  visionEnabled: boolean
  image: SelectedImage | null
  imageBusy: boolean
  imageError: string | null
  imageText: string
  onImageTextChange: (value: string) => void
  onImageSelect: (file: File) => void
  onImageClear: () => void
  onImageRetry: () => void
  onReparseText: () => void
  reparseBusy: boolean
}

function PrivacyNote({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        marginTop: 16,
        padding: 12,
        background: '#fafafa',
        borderRadius: 8,
        fontSize: 12,
        color: '#8c8c8c',
        lineHeight: 1.8,
      }}
    >
      {children}
    </div>
  )
}

export function EmailInput(props: EmailInputProps) {
  const {
    mode,
    onModeChange,
    value,
    onChange,
    onSubmit,
    loading,
    visionEnabled,
    image,
    imageBusy,
    imageError,
    imageText,
    onImageTextChange,
    onImageSelect,
    onImageClear,
    onImageRetry,
    onReparseText,
    reparseBusy,
  } = props

  const textPanel = (
    <div style={{ minHeight: 385 }}>
      <Input.TextArea
        rows={8}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="把邮箱 / BOSS直聘 / 牛客站内信 / 微信里的面试通知复制到这里，AI 会自动提取公司、岗位、轮次、时间与会议链接。"
        maxLength={5000}
        showCount
        style={{ fontSize: 13 }}
      />

      <Space style={{ marginTop: 12 }} size={4} wrap={false}>
        {SAMPLE_MAILS.map((sample) => (
          <Button
            key={sample.label}
            icon={<ImportOutlined />}
            size="small"
            style={{ paddingInline: 8, fontSize: 12 }}
            onClick={() => onChange(sample.content)}
          >
            {sample.label}
          </Button>
        ))}
      </Space>

      <PrivacyNote>
        邮件原文只在本次请求内使用，默认不落库、不写日志；点击「确认写入」后才保存识别结果。
        长度限制 10–5000 字，超出部分会自动截断。
      </PrivacyNote>

      <Button
        type="primary"
        size="large"
        block
        icon={<ThunderboltOutlined />}
        loading={loading}
        disabled={value.trim().length < 10}
        onClick={onSubmit}
        style={{ marginTop: 16 }}
      >
        识别邮件内容
      </Button>
    </div>
  )

  const imagePanel = (
    <div>
      <ImageDropzone
        image={image}
        busy={imageBusy}
        error={imageError}
        onSelect={onImageSelect}
        onClear={onImageClear}
      />

      {image ? (
        <div>
          <div style={{ marginTop: 14, marginBottom: 6, fontSize: 12, color: '#8c8c8c' }}>
            识别文本（可编辑，修改后会按新文本重新解析）
          </div>
          <Input.TextArea
            rows={7}
            value={imageText}
            onChange={(event) => onImageTextChange(event.target.value)}
            placeholder="识别完成后，截图中的招聘文字会显示在这里，可以直接修改。"
            maxLength={5000}
            showCount
            style={{ fontSize: 13 }}
          />
          <Button
            type="primary"
            size="large"
            block
            icon={<ThunderboltOutlined />}
            loading={reparseBusy}
            disabled={imageText.trim().length < 10}
            onClick={onReparseText}
            style={{ marginTop: 12 }}
          >
            用文本重新解析
          </Button>
          <Button
            block
            icon={<ReloadOutlined />}
            loading={imageBusy}
            onClick={onImageRetry}
            style={{ marginTop: 8 }}
          >
            重新识别截图
          </Button>
        </div>
      ) : (
        <Button
          type="primary"
          size="large"
          block
          icon={<ThunderboltOutlined />}
          disabled
          style={{ marginTop: 16 }}
        >
          请先选择截图
        </Button>
      )}

      <PrivacyNote>
        截图只在本次请求内使用，不会保存到服务器文件或数据库；识别出的文字可以自行修改后再确认。
      </PrivacyNote>
    </div>
  )

  return (
    <Card
      title="识别招聘信息"
      extra={
        mode === 'text' ? <Tag color="blue">纯文本即可</Tag> : <Tag color="cyan">截图自动转文字</Tag>
      }
      style={{ height: '100%' }}
    >
      <Tabs
        activeKey={visionEnabled ? mode : 'text'}
        onChange={(key) => onModeChange(key as EmailInputMode)}
        destroyInactiveTabPane
        items={[
          { key: 'text', label: '粘贴文本', children: textPanel },
          ...(visionEnabled
            ? [{ key: 'image', label: '上传截图', children: imagePanel }]
            : []),
        ]}
      />

    </Card>
  )
}