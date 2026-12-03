import type { Metadata } from 'next'
import { LoginForm } from '@/components/auth/login-form'
import { AuthBrand } from '@/components/auth/auth-brand'
import { AuthInk } from '@/components/auth/auth-ink'
import { AuthGarnish } from '@/components/auth/auth-garnish'

export const metadata: Metadata = {
  title: '登录 | 求职罗盘',
}

export default function LoginPage() {
  return (
    <div className="auth-shell">
      <AuthInk />
      <AuthGarnish />
      <AuthBrand />
      <div className="auth-panel">
        <LoginForm />
      </div>
    </div>
  )
}