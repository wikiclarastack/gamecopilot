import { RateLimiterMemory, RateLimiterRes } from 'rate-limiter-flexible'
import { NextRequest, NextResponse } from 'next/server'

// ─── Limiters ─────────────────────────────────────────────────────────────────

const authLimiter = new RateLimiterMemory({
  keyPrefix: 'auth',
  points: parseInt(process.env.AUTH_RATE_LIMIT_MAX ?? '10'),
  duration: 900, // 15 minutes
  blockDuration: 900,
})

const apiLimiter = new RateLimiterMemory({
  keyPrefix: 'api',
  points: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS ?? '100'),
  duration: 60,
})

const adminLimiter = new RateLimiterMemory({
  keyPrefix: 'admin',
  points: 30,
  duration: 60,
})

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    '127.0.0.1'
  )
}

function rateLimitResponse(res: RateLimiterRes): NextResponse {
  return NextResponse.json(
    { success: false, error: 'Too many requests. Please try again later.' },
    {
      status: 429,
      headers: {
        'Retry-After': String(Math.ceil(res.msBeforeNext / 1000)),
        'X-RateLimit-Remaining': String(res.remainingPoints),
      },
    }
  )
}

// ─── Middleware Factories ─────────────────────────────────────────────────────

export async function withAuthRateLimit(
  req: NextRequest,
  handler: () => Promise<NextResponse>
): Promise<NextResponse> {
  const ip = getClientIp(req)
  try {
    await authLimiter.consume(ip)
    return handler()
  } catch (err) {
    if (err instanceof RateLimiterRes) return rateLimitResponse(err)
    throw err
  }
}

export async function withApiRateLimit(
  req: NextRequest,
  handler: () => Promise<NextResponse>
): Promise<NextResponse> {
  const ip = getClientIp(req)
  try {
    await apiLimiter.consume(ip)
    return handler()
  } catch (err) {
    if (err instanceof RateLimiterRes) return rateLimitResponse(err)
    throw err
  }
}

export async function withAdminRateLimit(
  req: NextRequest,
  handler: () => Promise<NextResponse>
): Promise<NextResponse> {
  const ip = getClientIp(req)
  try {
    await adminLimiter.consume(ip)
    return handler()
  } catch (err) {
    if (err instanceof RateLimiterRes) return rateLimitResponse(err)
    throw err
  }
}
