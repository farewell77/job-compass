'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { App, Button, Form, Input } from 'antd'
import { LockOutlined, MailOutlined } from '@ant-design/icons'
import { api } from '@/lib/api-client'

interface LoginValues {
  email: string
  password: string
}

export function LoginForm() {
  const router = useRouter()
  const { message } = App.useApp()
  const [form] = Form.useForm<LoginValues>()
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(values: LoginValues): Promise<void> {
    setSubmitting(true)
    try {
      await api.post('/api/auth/login', values)
      message.success('登录成功，欢迎回来继续管理你的求职进度', 4)
      router.replace('/')
      router.refresh()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '登录失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-card">
      <h2 className="auth-card__title">欢迎回来</h2>
      <p className="auth-card__hint">登录后继续跟进你的求职进度</p>

      <Form<LoginValues>
        form={form}
        layout="vertical"
        size="large"
        requiredMark={false}
        initialValues={{ email: 'demo@example.com', password: '123456' }}
        onFinish={(values) => void handleSubmit(values)}
      >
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
          rules={[{ required: true, message: '请输入密码' }]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="请输入密码"
            autoComplete="current-password"
            onPressEnter={() => form.submit()}
          />
        </Form.Item>

        <Form.Item style={{ marginBottom: 16 }}>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            登录
          </Button>
        </Form.Item>
      </Form>

      <div style={{ fontSize: 13, color: '#8c8c8c' }}>
        还没有账号？<Link href="/register">立即注册</Link>
      </div>
    </div>
  )
}