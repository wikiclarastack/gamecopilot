import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import { AuditLog } from '@/server/models/Logs'
import { PaginationSchema } from '@/lib/validations'
import { withAdmin, type AuthenticatedRequest } from '@/server/middleware/auth'
import { withAdminRateLimit } from '@/server/middleware/rateLimiter'
import { paginatedResponse, paginate } from '@/lib/utils'

export const GET = withAdmin(async (req: AuthenticatedRequest): Promise<NextResponse> => {
  return withAdminRateLimit(req, async () => {
    try {
      const { searchParams } = new URL(req.url)
      const { page, limit } = PaginationSchema.parse(Object.fromEntries(searchParams))
      const { skip } = paginate(page, limit)
      const action = searchParams.get('action')
      const actorId = searchParams.get('actorId')

      await connectDB()

      const filter: Record<string, unknown> = {}
      if (action) filter.action = { $regex: action, $options: 'i' }
      if (actorId) filter.actorId = actorId

      const [logs, total] = await Promise.all([
        AuditLog.find(filter)
          .populate('actorId', 'username displayName email')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        AuditLog.countDocuments(filter),
      ])

      return NextResponse.json(paginatedResponse(logs, total, page, limit))
    } catch {
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})
