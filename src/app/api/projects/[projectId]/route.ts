import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import Project from '@/server/models/Project'
import Team from '@/server/models/Team'
import { UpdateProjectSchema } from '@/lib/validations'
import { withAuth, type AuthenticatedRequest } from '@/server/middleware/auth'
import { withApiRateLimit } from '@/server/middleware/rateLimiter'
import { createAuditLog, AuditActions } from '@/server/utils/audit'
import { handleZodError } from '@/lib/utils'
import { ZodError } from 'zod'

type Ctx = { params: { projectId: string } }

async function getProjectAndVerifyAccess(projectId: string, userId: string) {
  const project = await Project.findById(projectId).lean()
  if (!project) return { project: null, team: null, canEdit: false }
  const team = await Team.findOne({ _id: project.teamId, 'members.userId': userId }).lean()
  if (!team) return { project: null, team: null, canEdit: false }
  const member = (team as { members: { userId: { toString(): string }; role: string }[] }).members.find(
    (m) => m.userId.toString() === userId
  )
  const canEdit = !!member && ['owner', 'admin', 'developer'].includes(member.role)
  return { project, team, canEdit }
}

export const GET = withAuth(async (req: AuthenticatedRequest, ctx: unknown): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const { projectId } = (ctx as Ctx).params
      await connectDB()
      const { project } = await getProjectAndVerifyAccess(projectId, req.user.id)
      if (!project) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
      return NextResponse.json({ success: true, data: project })
    } catch {
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})

export const PATCH = withAuth(async (req: AuthenticatedRequest, ctx: unknown): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const { projectId } = (ctx as Ctx).params
      const body = await req.json()
      const parsed = UpdateProjectSchema.parse(body)

      await connectDB()
      const { project, canEdit } = await getProjectAndVerifyAccess(projectId, req.user.id)
      if (!project) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
      if (!canEdit) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })

      const updated = await Project.findByIdAndUpdate(projectId, { $set: parsed }, { new: true, runValidators: true }).lean()

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: req.user.id,
        action: AuditActions.PROJECT_UPDATED,
        resource: 'project',
        resourceId: projectId,
        ip,
        userAgent: req.headers.get('user-agent') ?? 'unknown',
      })

      return NextResponse.json({ success: true, data: updated })
    } catch (err) {
      if (err instanceof ZodError) return handleZodError(err)
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})

export const DELETE = withAuth(async (req: AuthenticatedRequest, ctx: unknown): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const { projectId } = (ctx as Ctx).params
      await connectDB()

      const project = await Project.findById(projectId).lean()
      if (!project) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })

      const team = await Team.findOne({ _id: project.teamId, 'members.userId': req.user.id }).lean()
      if (!team) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })

      const member = (team as { members: { userId: { toString(): string }; role: string }[] }).members.find(
        (m) => m.userId.toString() === req.user.id
      )
      if (!member || !['owner', 'admin'].includes(member.role)) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })
      }

      await Project.findByIdAndDelete(projectId)

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: req.user.id,
        action: AuditActions.PROJECT_DELETED,
        resource: 'project',
        resourceId: projectId,
        ip,
        userAgent: req.headers.get('user-agent') ?? 'unknown',
      })

      return NextResponse.json({ success: true, message: 'Project deleted' })
    } catch {
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})
