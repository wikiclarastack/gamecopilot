import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import Team from '@/server/models/Team'
import User from '@/server/models/User'
import { InviteMemberSchema } from '@/lib/validations'
import { withAuth, type AuthenticatedRequest } from '@/server/middleware/auth'
import { withApiRateLimit } from '@/server/middleware/rateLimiter'
import { createAuditLog, AuditActions } from '@/server/utils/audit'
import { handleZodError } from '@/lib/utils'
import { ZodError } from 'zod'

type Ctx = { params: { teamId: string } }

function canManageTeam(team: { members: { userId: { toString(): string }; role: string }[] }, userId: string): boolean {
  const member = team.members.find((m) => m.userId.toString() === userId)
  return !!member && ['owner', 'admin'].includes(member.role)
}

export const POST = withAuth(async (req: AuthenticatedRequest, ctx: unknown): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const { teamId } = (ctx as Ctx).params
      const body = await req.json()
      const parsed = InviteMemberSchema.parse(body)

      await connectDB()

      const [team, invitee] = await Promise.all([
        Team.findById(teamId),
        User.findOne({ email: parsed.email }).lean(),
      ])

      if (!team) return NextResponse.json({ success: false, error: 'Team not found' }, { status: 404 })
      if (!canManageTeam(team as never, req.user.id)) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })
      }
      if (!invitee) return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 })

      const alreadyMember = team.members.some((m) => m.userId.toString() === invitee._id.toString())
      if (alreadyMember) {
        return NextResponse.json({ success: false, error: 'User is already a member' }, { status: 409 })
      }

      team.members.push({ userId: invitee._id, role: parsed.role, joinedAt: new Date() })
      await team.save()
      await User.findByIdAndUpdate(invitee._id, { $addToSet: { teams: team._id } })

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: req.user.id,
        action: AuditActions.MEMBER_INVITED,
        resource: 'team',
        resourceId: teamId,
        metadata: { inviteeId: invitee._id.toString(), role: parsed.role },
        ip,
        userAgent: req.headers.get('user-agent') ?? 'unknown',
      })

      return NextResponse.json({ success: true, message: 'Member added' }, { status: 201 })
    } catch (err) {
      if (err instanceof ZodError) return handleZodError(err)
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})
