import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import type { SessionUser, UserRole } from '@/types'

export type AuthenticatedRequest = NextRequest & { user: SessionUser }

type RouteHandler = (req: AuthenticatedRequest, ctx?: unknown) => Promise<NextResponse>

// ─── Auth Guard ───────────────────────────────────────────────────────────────

export function withAuth(handler: RouteHandler, requiredRoles?: UserRole[]) {
  return async (req: NextRequest, ctx?: unknown): Promise<NextResponse> => {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const user = session.user as SessionUser

    if (user.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'Account is suspended or banned' },
        { status: 403 }
      )
    }

    if (requiredRoles && !requiredRoles.includes(user.role)) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })
    }

    const authenticatedReq = req as AuthenticatedRequest
    authenticatedReq.user = user

    return handler(authenticatedReq, ctx)
  }
}

export function withAdmin(handler: RouteHandler) {
  return withAuth(handler, ['admin'])
}

// ─── Response Helpers ─────────────────────────────────────────────────────────

export function unauthorized(message = 'Unauthorized'): NextResponse {
  return NextResponse.json({ success: false, error: message }, { status: 401 })
}

export function forbidden(message = 'Forbidden'): NextResponse {
  return NextResponse.json({ success: false, error: message }, { status: 403 })
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ success: false, error: message }, { status: 400 })
}

export function notFound(message = 'Not found'): NextResponse {
  return NextResponse.json({ success: false, error: message }, { status: 404 })
}

export function serverError(): NextResponse {
  return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
}
