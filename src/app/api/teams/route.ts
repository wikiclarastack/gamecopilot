import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import Team from '@/server/models/Team'
import User from '@/server/models/User'
import { CreateTeamSchema, PaginationSchema } from '@/lib/validations'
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
      const { skip } = paginate(page, limit)

      await connectDB()

      const filter = { 'members.userId': req.user.id }
      const [teams, total] = await Promise.all([
        Team.find(filter)
          .populate('ownerId', 'username displayName avatar')
          .skip(skip)
          .limit(limit)
          .lean(),
        Team.countDocuments(filter),
      ])

      return NextResponse.json(paginatedResponse(teams, total, page, limit))
    } catch {
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})

export const POST = withAuth(async (req: AuthenticatedRequest): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const body = await req.json()
      const parsed = CreateTeamSchema.parse(body)

      await connectDB()

      const existing = await Team.findOne({ slug: parsed.slug }).lean()
      if (existing) {
        return NextResponse.json({ success: false, error: 'Team slug already taken' }, { status: 409 })
      }

      const team = await Team.create({
        ...parsed,
        ownerId: req.user.id,
        members: [{ userId: req.user.id, role: 'owner', joinedAt: new Date() }],
      })

      await User.findByIdAndUpdate(req.user.id, { $addToSet: { teams: team._id } })

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: req.user.id,
        action: AuditActions.TEAM_CREATED,
        resource: 'team',
        resourceId: team._id.toString(),
        ip,
        userAgent: req.headers.get('user-agent') ?? 'unknown',
      })

      return NextResponse.json({ success: true, data: team }, { status: 201 })
    } catch (err) {
      if (err instanceof ZodError) return handleZodError(err)
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})
