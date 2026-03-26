import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import Team from '@/server/models/Team'
import { CreateTeamSchema } from '@/lib/validations'
import { withAuth, type AuthenticatedRequest } from '@/server/middleware/auth'
import { withApiRateLimit } from '@/server/middleware/rateLimiter'
import { createAuditLog, AuditActions } from '@/server/utils/audit'
import { handleZodError } from '@/lib/utils'
import { ZodError } from 'zod'

type Ctx = { params: { teamId: string } }

export const GET = withAuth(async (req: AuthenticatedRequest, ctx: unknown): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const { teamId } = (ctx as Ctx).params
      await connectDB()
      const team = await Team.findOne({ _id: teamId, 'members.userId': req.user.id })
        .populate('members.userId', 'username displayName avatar')
        .lean()
      if (!team) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
      return NextResponse.json({ success: true, data: team })
    } catch {
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})

export const PATCH = withAuth(async (req: AuthenticatedRequest, ctx: unknown): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const { teamId } = (ctx as Ctx).params
      const body = await req.json()
      const parsed = CreateTeamSchema.partial().omit({ slug: true }).parse(body)

      await connectDB()
      const team = await Team.findById(teamId)
      if (!team) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })

      const member = team.members.find((m) => m.userId.toString() === req.user.id)
      if (!member || !['owner', 'admin'].includes(member.role)) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })
      }

      const updated = await Team.findByIdAndUpdate(teamId, { $set: parsed }, { new: true, runValidators: true }).lean()

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: req.user.id,
        action: AuditActions.TEAM_UPDATED,
        resource: 'team',
        resourceId: teamId,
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
