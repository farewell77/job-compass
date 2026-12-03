'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { App, Button, Form, Input } from 'antd'
import { LockOutlined, MailOutlined, UserOutlined } from '@ant-design/icons'
import { api } from '@/lib/api-client'

interface RegisterValues {
  name: string
  email: string
  password: string
  confirmPassword: string
}

export function RegisterForm() {
  const router = useRouter()
  const { message } = App.useApp()
  const [form] = Form.useForm<RegisterValues>()
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(values: RegisterValues): Promise<void> {
    setSubmitting(true)
    try {
      await api.post('/api/auth/register', {
        name: values.name,
        email: values.email,
        password: values.password,
      })
      message.success('注册成功，已自动登录')
      router.replace('/')
      router.refresh()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '注册失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-card auth-card--register">
      <h2 className="auth-card__title">创建账号</h2>
      <p className="auth-card__hint">3 分钟建立你的求职档案，开始追踪每一家投递</p>

      <Form<RegisterValues>
        form={form}
        layout="vertical"
        size="large"
        requiredMark={false}
        onFinish={(values) => void handleSubmit(values)}
      >
        <Form.Item
          label="昵称"
          name="name"
          rules={[
            { required: true, message: '请输入昵称' },
            { max: 20, message: '昵称不超过 20 个字符' },
          ]}
        >
          <Input prefix={<UserOutlined />} placeholder="请输入你的昵称" autoComplete="nickname" />
        </Form.Item>

        <Form.Item
          label="邮箱"
          name="email"
          rules={[
            { required: true, message: '请输入邮箱' },
            { type: 'email', message: '邮箱格式不正确' },
          ]}
        >
          <Input prefix={<MailOutlined />} placeholder="you@example.com" autoComplete="email" />
        </Form.Item>

        <Form.Item
          label="密码"
          name="password"
          rules={[
            { required: true, message: '请输入密码' },
            { min: 6, message: '密码至少 6 位' },
            { max: 32, message: '密码不超过 32 位' },
          ]}
        >
          <Input.Password prefix={<LockOutlined />} placeholder="至少 6 位" autoComplete="new-password" />
        </Form.Item>

        <Form.Item
          label="确认密码"
          name="confirmPassword"
          dependencies={['password']}
          rules={[
            { required: true, message: '请再次输入密码' },
            ({ getFieldValue }) => ({
              validator(_, value: string) {
                if (!value || getFieldValue('password') === value) return Promise.resolve()
                return Promise.reject(new Error('两次输入的密码不一致'))
              },
            }),
          ]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="再次输入密码"
            autoComplete="new-password"
            onPressEnter={() => form.submit()}
          />
        </Form.Item>

        <Form.Item style={{ marginBottom: 8 }}>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            注册并进入
          </Button>
        </Form.Item>
      </Form>

      <div style={{ fontSize: 13, color: '#8c8c8c' }}>
        已有账号？<Link href="/login">返回登录</Link>
      </div>
    </div>
  )
}