import { connectDB } from '@/lib/db'
import { AuditLog } from '@/server/models/Logs'
import type { Types } from 'mongoose'

interface AuditParams {
  actorId: Types.ObjectId | string
  action: string
  resource: string
  resourceId?: string
  metadata?: Record<string, unknown>
  ip: string
  userAgent?: string
}

export async function createAuditLog(params: AuditParams): Promise<void> {
  try {
    await connectDB()
    await AuditLog.create({
      actorId: params.actorId,
      action: params.action,
      resource: params.resource,
      resourceId: params.resourceId,
      metadata: params.metadata,
      ip: params.ip,
      userAgent: params.userAgent ?? 'unknown',
    })
  } catch {
    // Audit log failures should not break the main flow
    console.error('[AuditLog] Failed to write audit log:', params.action)
  }
}

export const AuditActions = {
  // Auth
  LOGIN: 'auth.login',
  LOGOUT: 'auth.logout',
  LOGIN_FAILED: 'auth.login_failed',
  REGISTER: 'auth.register',
  PASSWORD_CHANGE: 'auth.password_change',
  // Users
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  USER_SUSPENDED: 'user.suspended',
  USER_BANNED: 'user.banned',
  USER_ACTIVATED: 'user.activated',
  // Teams
  TEAM_CREATED: 'team.created',
  TEAM_UPDATED: 'team.updated',
  TEAM_DELETED: 'team.deleted',
  MEMBER_INVITED: 'team.member_invited',
  MEMBER_REMOVED: 'team.member_removed',
  MEMBER_ROLE_CHANGED: 'team.member_role_changed',
  // Projects
  PROJECT_CREATED: 'project.created',
  PROJECT_UPDATED: 'project.updated',
  PROJECT_DELETED: 'project.deleted',
  // Updates
  UPDATE_POSTED: 'update.posted',
  UPDATE_DELETED: 'update.deleted',
  // Admin
  ADMIN_ACTION: 'admin.action',
} as const
