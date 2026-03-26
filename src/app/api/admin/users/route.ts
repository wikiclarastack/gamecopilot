import { NextRequest, NextResponse } from 'next/server'
import { connectDB } from '@/lib/db'
import User from '@/server/models/User'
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
      const search = searchParams.get('search')

      await connectDB()

      const filter = search
        ? {
            $or: [
              { email: { $regex: search, $options: 'i' } },
              { username: { $regex: search, $options: 'i' } },
              { displayName: { $regex: search, $options: 'i' } },
            ],
          }
        : {}

      const [users, total] = await Promise.all([
        User.find(filter).skip(skip).limit(limit).lean(),
        User.countDocuments(filter),
      ])

      return NextResponse.json(paginatedResponse(users, total, page, limit))
    } catch {
      return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
    }
  })
})
