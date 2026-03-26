import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import { UpdateLog } from '@/server/models/Logs'
import Project from '@/server/models/Project'
import Team from '@/server/models/Team'
import { withAuth, type AuthenticatedRequest } from '@/server/middleware/auth'
import { withApiRateLimit } from '@/server/middleware/rateLimiter'
import { createAuditLog, AuditActions } from '@/server/utils/audit'

type Ctx = { params: { projectId: string; updateId: string } }

export const DELETE = withAuth(async (req: AuthenticatedRequest, ctx: unknown): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const { projectId, updateId } = (ctx as Ctx).params
      await connectDB()

      const [log, project] = await Promise.all([
        UpdateLog.findById(updateId).lean(),
        Project.findById(projectId).lean(),
      ])

      if (!log || !project) {
        return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
      }

      const team = await Team.findOne({ _id: project.teamId, 'members.userId': req.user.id }).lean()
      if (!team) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })

      const isAuthor = (log as typeof log & { authorId: { toString(): string } }).authorId.toString() === req.user.id
      const member = (team as { members: { userId: { toString(): string }; role: string }[] }).members.find(
        (m) => m.userId.toString() === req.user.id
      )
      const isAdmin = member && ['owner', 'admin'].includes(member.role)

      if (!isAuthor && !isAdmin) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })
      }

      await UpdateLog.findByIdAndDelete(updateId)

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: req.user.id,
        action: AuditActions.UPDATE_DELETED,
        resource: 'update_log',
        resourceId: updateId,
        ip,
        userAgent: req.headers.get('user-agent') ?? 'unknown',
      })

      return NextResponse.json({ success: true, message: 'Update log deleted' })
    } catch {
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})
