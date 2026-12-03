import { cookies } from 'next/headers'
import { jwtVerify, SignJWT } from 'jose'
import type { NextResponse } from 'next/server'
import { fail } from '@/server/response'

const TOKEN_COOKIE = 'token'
const TOKEN_MAX_AGE_SECONDS = 7 * 24 * 60 * 60

function getSecret(): Uint8Array {
  const value = process.env.JWT_SECRET
  if (!value || value.length < 32) {
    throw new Error('JWT_SECRET 缺失或长度不足 32 位')
  }
  return new TextEncoder().encode(value)
}

export async function signToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecret())
}

export async function verifyToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret())
    return typeof payload.sub === 'string' ? payload.sub : null
  } catch {
    return null
  }
}

export function setAuthCookie(response: NextResponse, token: string): void {
  response.cookies.set(TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: TOKEN_MAX_AGE_SECONDS,
  })
}

export function clearAuthCookie(response: NextResponse): void {
  response.cookies.set(TOKEN_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: 0,
  })
}

export type AuthOk = { ok: true; userId: string }
export type AuthFail = { ok: false; response: NextResponse }

export async function requireUser(): Promise<AuthOk | AuthFail> {
  const token = cookies().get(TOKEN_COOKIE)?.value
  if (!token) return { ok: false, response: fail('UNAUTHORIZED', '未登录', 401) }

  const userId = await verifyToken(token)
  if (!userId) return { ok: false, response: fail('UNAUTHORIZED', '登录已过期，请重新登录', 401) }

  return { ok: true, userId }
}

export async function getCurrentUserId(): Promise<string | null> {
  const token = cookies().get(TOKEN_COOKIE)?.value
  if (!token) return null
  return verifyToken(token)
}