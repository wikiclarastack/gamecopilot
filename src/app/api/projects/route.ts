import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import Project from '@/server/models/Project'
import Team from '@/server/models/Team'
import { CreateProjectSchema, PaginationSchema } from '@/lib/validations'
import { withAuth, type AuthenticatedRequest } from '@/server/middleware/auth'
import { withApiRateLimit } from '@/server/middleware/rateLimiter'
import { createAuditLog, AuditActions } from '@/server/utils/audit'
import { handleZodError, paginatedResponse, paginate } from '@/lib/utils'
import { ZodError } from 'zod'

export const GET = withAuth(async (req: AuthenticatedRequest): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const { searchParams } = new URL(req.url)
      const { page, limit } = PaginationSchema.parse(Object.fromEntries(searchParams))
      const teamId = searchParams.get('teamId')
      const { skip } = paginate(page, limit)

      await connectDB()

      // Verify user belongs to the team if teamId is provided
      if (teamId) {
        const team = await Team.findOne({ _id: teamId, 'members.userId': req.user.id }).lean()
        if (!team) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })
      }

      const filter = teamId
        ? { teamId }
        : { members: req.user.id }

      const [projects, total] = await Promise.all([
        Project.find(filter).skip(skip).limit(limit).lean(),
        Project.countDocuments(filter),
      ])

      return NextResponse.json(paginatedResponse(projects, total, page, limit))
    } catch {
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})

export const POST = withAuth(async (req: AuthenticatedRequest): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const body = await req.json()
      const parsed = CreateProjectSchema.parse(body)
      const { searchParams } = new URL(req.url)
      const teamId = searchParams.get('teamId')

      if (!teamId) return NextResponse.json({ success: false, error: 'teamId is required' }, { status: 400 })

      await connectDB()

      const team = await Team.findOne({ _id: teamId, 'members.userId': req.user.id }).lean()
      if (!team) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })

      const existing = await Project.findOne({ teamId, slug: parsed.slug }).lean()
      if (existing) return NextResponse.json({ success: false, error: 'Project slug already taken in this team' }, { status: 409 })

      const project = await Project.create({
        ...parsed,
        teamId,
        members: [req.user.id],
      })

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: req.user.id,
        action: AuditActions.PROJECT_CREATED,
        resource: 'project',
        resourceId: project._id.toString(),
        ip,
        userAgent: req.headers.get('user-agent') ?? 'unknown',
      })

      return NextResponse.json({ success: true, data: project }, { status: 201 })
    } catch (err) {
      if (err instanceof ZodError) return handleZodError(err)
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})
