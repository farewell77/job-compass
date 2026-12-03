import type { Metadata } from 'next'
import { RegisterForm } from '@/components/auth/register-form'
import { AuthBrand } from '@/components/auth/auth-brand'
import { AuthInk } from '@/components/auth/auth-ink'
import { AuthGarnish } from '@/components/auth/auth-garnish'

export const metadata: Metadata = {
  title: '注册 | 求职罗盘',
}

export default function RegisterPage() {
  return (
    <div className="auth-shell">
      <AuthInk />
      <AuthGarnish />
      <AuthBrand />
      <div className="auth-panel">
        <RegisterForm />
      </div>
    </div>
  )
}