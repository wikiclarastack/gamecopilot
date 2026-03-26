import { Types } from 'mongoose'

// ─── Enums ────────────────────────────────────────────────────────────────────

export type UserRole = 'admin' | 'developer' | 'viewer'
export type TeamRole = 'owner' | 'admin' | 'developer' | 'viewer'
export type ProjectStatus = 'active' | 'archived' | 'completed' | 'on_hold'
export type UpdateType = 'patch' | 'progress' | 'release' | 'announcement'
export type AccountStatus = 'active' | 'suspended' | 'banned'

// ─── User ─────────────────────────────────────────────────────────────────────

export interface IUser {
  _id: Types.ObjectId
  email: string
  username: string
  displayName: string
  passwordHash?: string
  role: UserRole
  status: AccountStatus
  avatar?: string
  twoFactorEnabled: boolean
  twoFactorSecret?: string
  keycloakId?: string
  teams: Types.ObjectId[]
  lastLoginAt?: Date
  loginAttempts: number
  lockUntil?: Date
  createdAt: Date
  updatedAt: Date
}

export interface IUserPublic {
  _id: string
  email: string
  username: string
  displayName: string
  role: UserRole
  status: AccountStatus
  avatar?: string
  twoFactorEnabled: boolean
  teams: string[]
  lastLoginAt?: Date
  createdAt: Date
}

// ─── Team ─────────────────────────────────────────────────────────────────────

export interface ITeamMember {
  userId: Types.ObjectId
  role: TeamRole
  joinedAt: Date
}

export interface ITeam {
  _id: Types.ObjectId
  name: string
  slug: string
  description?: string
  ownerId: Types.ObjectId
  members: ITeamMember[]
  projects: Types.ObjectId[]
  createdAt: Date
  updatedAt: Date
}

// ─── Project ──────────────────────────────────────────────────────────────────

export interface IProject {
  _id: Types.ObjectId
  name: string
  slug: string
  description?: string
  teamId: Types.ObjectId
  status: ProjectStatus
  members: Types.ObjectId[]
  tags: string[]
  createdAt: Date
  updatedAt: Date
}

// ─── Update Log ───────────────────────────────────────────────────────────────

export interface IUpdateLog {
  _id: Types.ObjectId
  projectId: Types.ObjectId
  authorId: Types.ObjectId
  title: string
  content: string
  type: UpdateType
  version?: string
  createdAt: Date
  updatedAt: Date
}

// ─── Audit Log ────────────────────────────────────────────────────────────────

export interface IAuditLog {
  _id: Types.ObjectId
  actorId: Types.ObjectId
  action: string
  resource: string
  resourceId?: string
  metadata?: Record<string, unknown>
  ip: string
  userAgent: string
  createdAt: Date
}

// ─── API ──────────────────────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface JwtPayload {
  sub: string
  email: string
  role: UserRole
  iat: number
  exp: number
}

export interface SessionUser {
  id: string
  email: string
  username: string
  displayName: string
  role: UserRole
  status: AccountStatus
  avatar?: string
}
