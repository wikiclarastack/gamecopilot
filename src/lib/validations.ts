import { z } from 'zod'

// ─── Primitives ───────────────────────────────────────────────────────────────

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID')
const slug = z.string().regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens').min(2).max(50)
const safeString = (max = 255) => z.string().trim().min(1).max(max)

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const RegisterSchema = z.object({
  email: z.string().email().max(254).toLowerCase(),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, underscores, and hyphens'),
  displayName: safeString(50),
  password: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Z]/, 'Must contain uppercase letter')
    .regex(/[a-z]/, 'Must contain lowercase letter')
    .regex(/[0-9]/, 'Must contain number')
    .regex(/[^A-Za-z0-9]/, 'Must contain special character'),
})

export const LoginSchema = z.object({
  email: z.string().email().max(254).toLowerCase(),
  password: z.string().min(1).max(128),
  totpCode: z.string().length(6).optional(),
})

// ─── User ─────────────────────────────────────────────────────────────────────

export const UpdateProfileSchema = z.object({
  displayName: safeString(50).optional(),
  avatar: z.string().url().max(500).optional().nullable(),
})

export const UpdateUserStatusSchema = z.object({
  status: z.enum(['active', 'suspended', 'banned']),
  reason: safeString(500).optional(),
})

// ─── Team ─────────────────────────────────────────────────────────────────────

export const CreateTeamSchema = z.object({
  name: safeString(50),
  slug,
  description: z.string().trim().max(500).optional(),
})

export const InviteMemberSchema = z.object({
  email: z.string().email().max(254).toLowerCase(),
  role: z.enum(['admin', 'developer', 'viewer']),
})

export const UpdateMemberRoleSchema = z.object({
  userId: objectId,
  role: z.enum(['admin', 'developer', 'viewer']),
})

// ─── Project ──────────────────────────────────────────────────────────────────

export const CreateProjectSchema = z.object({
  name: safeString(100),
  slug,
  description: z.string().trim().max(1000).optional(),
  status: z.enum(['active', 'archived', 'completed', 'on_hold']).default('active'),
  tags: z.array(z.string().trim().max(30)).max(10).default([]),
})

export const UpdateProjectSchema = CreateProjectSchema.partial().omit({ slug: true })

// ─── Update Log ───────────────────────────────────────────────────────────────

export const CreateUpdateLogSchema = z.object({
  title: safeString(200),
  content: z.string().trim().min(1).max(10000),
  type: z.enum(['patch', 'progress', 'release', 'announcement']),
  version: z.string().trim().max(20).optional(),
})

// ─── Pagination ───────────────────────────────────────────────────────────────

export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export type RegisterInput = z.infer<typeof RegisterSchema>
export type LoginInput = z.infer<typeof LoginSchema>
export type CreateTeamInput = z.infer<typeof CreateTeamSchema>
export type CreateProjectInput = z.infer<typeof CreateProjectSchema>
export type CreateUpdateLogInput = z.infer<typeof CreateUpdateLogSchema>
