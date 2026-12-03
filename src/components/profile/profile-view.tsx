'use client'

import { useEffect, useState } from 'react'
import { App, Button, Card, Col, Form, Input, InputNumber, Row, Select, Skeleton, Space, Spin } from 'antd'
import { DownloadOutlined, LockOutlined, SaveOutlined } from '@ant-design/icons'
import { api, downloadExport } from '@/lib/api-client'
import { PageHeader } from '@/components/common/page-header'
import { ResumeUpload } from '@/components/profile/resume-upload'
import { useAsync } from '@/hooks/use-async'
import type { User } from '@/types'

interface ProfileValues {
  name: string
  contactEmail?: string
  education?: string
  major?: string
  graduateYear?: number
  resumeText?: string
}

interface MeResult {
  user: User
  stats: { totalApplications: number; interviewing: number; offers: number }
}

const EDUCATION_OPTIONS = ['大专', '本科', '硕士', '博士']

function normalizeEducation(value: string): string | undefined {
  return EDUCATION_OPTIONS.find((item) => value.includes(item))
}

export function ProfileView() {
  const { message } = App.useApp()
  const [form] = Form.useForm<ProfileValues>()
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [resumeParsing, setResumeParsing] = useState(false)
  const { data, loading, error, refetch } = useAsync<MeResult>(() => api.get<MeResult>('/api/auth/me'), 'profile')

  useEffect(() => {
    if (data) {
      form.setFieldsValue({
        name: data.user.name,
        contactEmail: data.user.contactEmail ?? undefined,
        education: data.user.education ?? undefined,
        major: data.user.major ?? undefined,
        graduateYear: data.user.graduateYear ?? undefined,
        resumeText: data.user.resumeText ?? undefined,
      })
    }
  }, [data, form])

  async function handleSave(values: ProfileValues): Promise<void> {
    setSaving(true)
    try {
      await api.put('/api/auth/me', {
        name: values.name.trim(),
        contactEmail: values.contactEmail?.trim() ?? '',
        education: values.education ?? '',
        major: values.major?.trim() ?? '',
        graduateYear: values.graduateYear ?? null,
        resumeText: values.resumeText ?? '',
      })
      message.success('资料已保存')
      refetch()
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  async function handleExport(format: 'json' | 'csv'): Promise<void> {
    setExporting(true)
    try {
      await downloadExport(format)
      message.success(`已导出 ${format.toUpperCase()} 文件`)
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : '导出失败')
    } finally {
      setExporting(false)
    }
  }


  if (error) {
    return (
      <div>
        <PageHeader title="个人中心" />
        <Card>
          <div style={{ color: '#ff4d4f' }}>{error}</div>
          <Button style={{ marginTop: 12 }} onClick={refetch}>
            重新加载
          </Button>
        </Card>
      </div>
    )
  }

  if (loading && !data) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="个人中心"
        description="完善个人信息与简历，记录你的求职背景与经历"
        extra={
          <Space wrap>
            <Button icon={<DownloadOutlined />} loading={exporting} onClick={() => void handleExport('json')}>
              导出 JSON
            </Button>
            <Button icon={<DownloadOutlined />} loading={exporting} onClick={() => void handleExport('csv')}>
              导出 CSV
            </Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={saving}
              disabled={resumeParsing}
              onClick={() => form.submit()}
            >
              保存资料
            </Button>
          </Space>
        }
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card title="基本资料">
            <div className="privacy-note">
              <LockOutlined />
              资料仅保存在本地，不会上传云端或分享给第三方。
            </div>
            <Form<ProfileValues> form={form} layout="vertical" requiredMark={false} onFinish={(values) => void handleSave(values)}>
              <ResumeUpload
                onResult={(result) => {
                  form.setFieldValue('resumeText', result.resumeText)
                  const profile = result.profile
                  if (!profile) return
                  if (profile.name) {
                    form.setFieldValue('name', profile.name)
                  }
                  if (profile.email) {
                    form.setFieldValue('contactEmail', profile.email)
                  }
                  const education = profile.education ? normalizeEducation(profile.education) : undefined
                  if (education) {
                    form.setFieldValue('education', education)
                  }
                  if (profile.major) {
                    form.setFieldValue('major', profile.major)
                  }
                  if (profile.graduateYear) {
                    form.setFieldValue('graduateYear', profile.graduateYear)
                  }
                }}
                onLoadingChange={setResumeParsing}
              />

              {resumeParsing ? (
                <Skeleton active paragraph={{ rows: 10 }} style={{ marginTop: 16 }} />
              ) : (
                <>
                  <Row gutter={12}>
                    <Col xs={24} sm={8}>
                      <Form.Item label="昵称" name="name" rules={[{ required: true, message: '请输入昵称' }]}>
                        <Input maxLength={20} placeholder="你的昵称" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={8}>
                      <Form.Item label="登录邮箱" extra="登录账号，不可修改">
                        <Input value={data?.user.email ?? ''} disabled />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={8}>
                      <Form.Item
                        label="简历联系邮箱"
                        name="contactEmail"
                        rules={[{ type: 'email', message: '邮箱格式不正确' }]}
                      >
                        <Input maxLength={120} placeholder="用于简历展示，可与登录邮箱不同" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={8}>
                      <Form.Item label="学历" name="education">
                        <Select
                          allowClear
                          placeholder="选择学历"
                          options={EDUCATION_OPTIONS.map((item) => ({ label: item, value: item }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={8}>
                      <Form.Item label="专业" name="major">
                        <Input maxLength={30} placeholder="计算机科学与技术" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={8}>
                      <Form.Item label="毕业年份" name="graduateYear">
                        <InputNumber min={2020} max={2035} style={{ width: '100%' }} placeholder="2027" />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Form.Item
                    label="简历全文"
                    name="resumeText"
                    extra="建议填写教育背景、项目经历、实习经历与技能栈，内容越完整，面试准备越有针对性。"
                  >
                    <Input.TextArea
                      rows={12}
                      maxLength={20000}
                      showCount
                      placeholder="粘贴你的简历文本…"
                    />
                  </Form.Item>
                </>
              )}
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="求职概况">
            <Space direction="vertical" size={16} style={{ width: '100%' }}>
              <div>
                <div className="stat-card__label">岗位总数</div>
                <div className="stat-card__value">{data?.stats.totalApplications ?? 0}</div>
              </div>
              <div>
                <div className="stat-card__label">面试中</div>
                <div className="stat-card__value" style={{ color: '#fa8c16' }}>
                  {data?.stats.interviewing ?? 0}
                </div>
              </div>
              <div>
                <div className="stat-card__label">Offer / 已接受</div>
                <div className="stat-card__value" style={{ color: '#52c41a' }}>
                  {data?.stats.offers ?? 0}
                </div>
              </div>
            </Space>
          </Card>

          </Col>
      </Row>
    </div>
  )
}