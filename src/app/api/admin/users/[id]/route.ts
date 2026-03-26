import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import User from '@/server/models/User'
import { UpdateUserStatusSchema } from '@/lib/validations'
import { withAdmin, type AuthenticatedRequest } from '@/server/middleware/auth'
import { withAdminRateLimit } from '@/server/middleware/rateLimiter'
import { createAuditLog, AuditActions } from '@/server/utils/audit'
import { handleZodError } from '@/lib/utils'
import { ZodError } from 'zod'

type Ctx = { params: { id: string } }

export const PATCH = withAdmin(async (req: AuthenticatedRequest, ctx: unknown): Promise<NextResponse> => {
  return withAdminRateLimit(req, async () => {
    try {
      const { id } = (ctx as Ctx).params
      const body = await req.json()
      const parsed = UpdateUserStatusSchema.parse(body)

      if (id === req.user.id) {
        return NextResponse.json({ success: false, error: 'Cannot modify your own account status' }, { status: 400 })
      }

      await connectDB()

      const user = await User.findById(id).lean()
      if (!user) return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 })
      if (user.role === 'admin') {
        return NextResponse.json({ success: false, error: 'Cannot modify another admin account' }, { status: 403 })
      }

      await User.findByIdAndUpdate(id, { $set: { status: parsed.status } })

      const actionMap = {
        active: AuditActions.USER_ACTIVATED,
        suspended: AuditActions.USER_SUSPENDED,
        banned: AuditActions.USER_BANNED,
      }

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: req.user.id,
        action: actionMap[parsed.status],
        resource: 'user',
        resourceId: id,
        metadata: { reason: parsed.reason },
        ip,
        userAgent: req.headers.get('user-agent') ?? 'unknown',
      })

      return NextResponse.json({ success: true, message: `User status updated to ${parsed.status}` })
    } catch (err) {
      if (err instanceof ZodError) return handleZodError(err)
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})
