import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import User from '@/server/models/User'
import { UpdateProfileSchema } from '@/lib/validations'
import { withAuth, type AuthenticatedRequest } from '@/server/middleware/auth'
import { withApiRateLimit } from '@/server/middleware/rateLimiter'
import { createAuditLog, AuditActions } from '@/server/utils/audit'
import { handleZodError } from '@/lib/utils'
import { ZodError } from 'zod'

export const GET = withAuth(async (req: AuthenticatedRequest): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      await connectDB()
      const user = await User.findById(req.user.id).lean()
      if (!user) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
      return NextResponse.json({ success: true, data: user })
    } catch {
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})

export const PATCH = withAuth(async (req: AuthenticatedRequest): Promise<NextResponse> => {
  return withApiRateLimit(req, async () => {
    try {
      const body = await req.json()
      const parsed = UpdateProfileSchema.parse(body)

      await connectDB()
      const user = await User.findByIdAndUpdate(
        req.user.id,
        { $set: parsed },
        { new: true, runValidators: true }
      ).lean()

      if (!user) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: req.user.id,
        action: AuditActions.USER_UPDATED,
        resource: 'user',
        resourceId: req.user.id,
        ip,
        userAgent: req.headers.get('user-agent') ?? 'unknown',
      })

      return NextResponse.json({ success: true, data: user })
    } catch (err) {
      if (err instanceof ZodError) return handleZodError(err)
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})
