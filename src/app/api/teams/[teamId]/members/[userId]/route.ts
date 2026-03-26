import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import Team from '@/server/models/Team'
import User from '@/server/models/User'
import { withAuth, type AuthenticatedRequest } from '@/server/middleware/auth'
import { withApiRateLimit } from '@/server/middleware/rateLimiter'
import { createAuditLog, AuditActions } from '@/server/utils/audit'

type Ctx = { params: { teamId: string; userId: string } }

function canManageTeam(team: { members: { userId: { toString(): string }; role: string }[] }, userId: string): boolean {
  const member = team.members.find((m) => m.userId.toString() === userId)
  return !!member && ['owner', 'admin'].includes(member.role)
}

export const DELETE = withAuth(async (req: AuthenticatedRequest, ctx: unknown): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const { teamId, userId } = (ctx as Ctx).params

      await connectDB()
      const team = await Team.findById(teamId)
      if (!team) return NextResponse.json({ success: false, error: 'Team not found' }, { status: 404 })

      if (!canManageTeam(team as never, req.user.id)) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })
      }

      const targetMember = team.members.find((m) => m.userId.toString() === userId)
      if (!targetMember) return NextResponse.json({ success: false, error: 'Member not found' }, { status: 404 })
      if (targetMember.role === 'owner') {
        return NextResponse.json({ success: false, error: 'Cannot remove team owner' }, { status: 400 })
      }

      team.members = team.members.filter((m) => m.userId.toString() !== userId) as typeof team.members
      await team.save()
      await User.findByIdAndUpdate(userId, { $pull: { teams: team._id } })

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: req.user.id,
        action: AuditActions.MEMBER_REMOVED,
        resource: 'team',
        resourceId: teamId,
        metadata: { removedUserId: userId },
        ip,
        userAgent: req.headers.get('user-agent') ?? 'unknown',
      })

      return NextResponse.json({ success: true, message: 'Member removed' })
    } catch {
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})
