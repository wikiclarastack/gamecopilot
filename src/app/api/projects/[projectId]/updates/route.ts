import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import { UpdateLog } from '@/server/models/Logs'
import Project from '@/server/models/Project'
import Team from '@/server/models/Team'
import { CreateUpdateLogSchema, PaginationSchema } from '@/lib/validations'
import { withAuth, type AuthenticatedRequest } from '@/server/middleware/auth'
import { withApiRateLimit } from '@/server/middleware/rateLimiter'
import { createAuditLog, AuditActions } from '@/server/utils/audit'
import { handleZodError, paginatedResponse, paginate } from '@/lib/utils'
import { sanitizeHtml } from '@/server/utils/sanitize'
import { ZodError } from 'zod'

type Ctx = { params: { projectId: string } }

async function verifyProjectAccess(projectId: string, userId: string) {
  const project = await Project.findById(projectId).lean()
  if (!project) return null
  const team = await Team.findOne({ _id: project.teamId, 'members.userId': userId }).lean()
  return team ? project : null
}

export const GET = withAuth(async (req: AuthenticatedRequest, ctx: unknown): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const { projectId } = (ctx as Ctx).params
      const { searchParams } = new URL(req.url)
      const { page, limit } = PaginationSchema.parse(Object.fromEntries(searchParams))
      const { skip } = paginate(page, limit)

      await connectDB()
      const project = await verifyProjectAccess(projectId, req.user.id)
      if (!project) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })

      const [logs, total] = await Promise.all([
        UpdateLog.find({ projectId })
          .populate('authorId', 'username displayName avatar')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        UpdateLog.countDocuments({ projectId }),
      ])

      return NextResponse.json(paginatedResponse(logs, total, page, limit))
    } catch {
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})

export const POST = withAuth(async (req: AuthenticatedRequest, ctx: unknown): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const { projectId } = (ctx as Ctx).params
      const body = await req.json()
      const parsed = CreateUpdateLogSchema.parse(body)

      await connectDB()
      const project = await verifyProjectAccess(projectId, req.user.id)
      if (!project) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })

      const log = await UpdateLog.create({
        ...parsed,
        content: sanitizeHtml(parsed.content),
        projectId,
        authorId: req.user.id,
      })

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: req.user.id,
        action: AuditActions.UPDATE_POSTED,
        resource: 'update_log',
        resourceId: log._id.toString(),
        ip,
        userAgent: req.headers.get('user-agent') ?? 'unknown',
      })

      return NextResponse.json({ success: true, data: log }, { status: 201 })
    } catch (err) {
      if (err instanceof ZodError) return handleZodError(err)
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})
