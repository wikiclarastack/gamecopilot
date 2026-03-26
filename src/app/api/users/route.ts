import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import User from '@/server/models/User'
import { RegisterSchema } from '@/lib/validations'
import { withAuthRateLimit } from '@/server/middleware/rateLimiter'
import { createAuditLog, AuditActions } from '@/server/utils/audit'
import { handleZodError } from '@/lib/utils'
import { ZodError } from 'zod'

export async function POST(req: NextRequest): Promise<NextResponse> {
  return withAuthRateLimit(req, async () => {
    try {
      const body = await req.json()
      const parsed = RegisterSchema.parse(body)

      await connectDB()

      const existing = await User.findOne({
        $or: [{ email: parsed.email }, { username: parsed.username }],
      }).lean()

      if (existing) {
        return NextResponse.json(
          { success: false, error: 'Email or username already in use' },
          { status: 409 }
        )
      }

      const user = await User.create({
        email: parsed.email,
        username: parsed.username,
        displayName: parsed.displayName,
        passwordHash: parsed.password,
        role: 'developer',
        status: 'active',
      })

      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1'
      await createAuditLog({
        actorId: user._id,
        action: AuditActions.REGISTER,
        resource: 'user',
        resourceId: user._id.toString(),
        ip,
        userAgent: req.headers.get('user-agent') ?? 'unknown',
      })

      return NextResponse.json(
        { success: true, message: 'Account created successfully' },
        { status: 201 }
      )
    } catch (err) {
      if (err instanceof ZodError) return handleZodError(err)
      console.error('[Register]', err)
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
}
