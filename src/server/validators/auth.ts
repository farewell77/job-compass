import { z } from 'zod'

export const registerSchema = z.object({
  name: z.string().trim().min(1, '昵称不能为空').max(20, '昵称不超过 20 个字符'),
  email: z.string().trim().toLowerCase().email('邮箱格式不正确').max(120),
  password: z.string().min(6, '密码至少 6 位').max(32, '密码不超过 32 位'),
})

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('邮箱格式不正确').max(120),
  password: z.string().min(1, '请输入密码').max(64),
})

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1, '昵称不能为空').max(20, '昵称不超过 20 个字符'),
  education: z.string().trim().max(20).optional(),
  contactEmail: z
    .union([z.literal(''), z.string().trim().toLowerCase().email('邮箱格式不正确').max(120)])
    .optional(),
  major: z.string().trim().max(30).optional(),
  graduateYear: z
    .number()
    .int()
    .min(2000)
    .max(2100)
    .nullable()
    .optional(),
  resumeText: z.string().max(20_000, '简历不超过 20000 字').optional(),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>