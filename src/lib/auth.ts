import { NextAuthOptions } from 'next-auth'
import KeycloakProvider from 'next-auth/providers/keycloak'
import CredentialsProvider from 'next-auth/providers/credentials'
import { connectDB } from '@/lib/db'
import User from '@/server/models/User'
import { LoginSchema } from '@/lib/validations'
import { createAuditLog, AuditActions } from '@/server/utils/audit'
import type { SessionUser } from '@/types'

export const authOptions: NextAuthOptions = {
  providers: [
    KeycloakProvider({
      clientId: process.env.KEYCLOAK_ID!,
      clientSecret: process.env.KEYCLOAK_SECRET!,
      issuer: process.env.KEYCLOAK_ISSUER!,
      authorization: { params: { scope: 'openid email profile' } },
    }),
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        const parsed = LoginSchema.safeParse(credentials)
        if (!parsed.success) return null

        const ip =
          (req?.headers?.['x-forwarded-for'] as string)?.split(',')[0]?.trim() ?? '127.0.0.1'

        await connectDB()

        const user = await User.findOne({ email: parsed.data.email }).select(
          '+passwordHash +loginAttempts +lockUntil'
        )

        if (!user) {
          await createAuditLog({
            actorId: '000000000000000000000000',
            action: AuditActions.LOGIN_FAILED,
            resource: 'auth',
            metadata: { email: parsed.data.email, reason: 'user_not_found' },
            ip,
          })
          return null
        }

        if (user.lockUntil && user.lockUntil > new Date()) {
          return null
        }

        if (user.status !== 'active') return null

        const isValid = await user.comparePassword(parsed.data.password)
        if (!isValid) {
          await user.incrementLoginAttempts()
          await createAuditLog({
            actorId: user._id,
            action: AuditActions.LOGIN_FAILED,
            resource: 'auth',
            metadata: { reason: 'invalid_password' },
            ip,
          })
          return null
        }

        await User.findByIdAndUpdate(user._id, {
          $set: { lastLoginAt: new Date(), loginAttempts: 0 },
          $unset: { lockUntil: 1 },
        })

        await createAuditLog({
          actorId: user._id,
          action: AuditActions.LOGIN,
          resource: 'auth',
          ip,
        })

        return {
          id: user._id.toString(),
          email: user.email,
          name: user.displayName,
          username: user.username,
          role: user.role,
          status: user.status,
          image: user.avatar,
        }
      },
    }),
  ],

  session: {
    strategy: 'jwt',
    maxAge: 8 * 60 * 60, // 8 hours
    updateAge: 60 * 60, // refresh every hour
  },

  jwt: {
    maxAge: 8 * 60 * 60,
  },

  cookies: {
    sessionToken: {
      name: '__Secure-next-auth.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },

  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === 'keycloak') {
        await connectDB()
        const existing = await User.findOne({ email: user.email })
        if (!existing) {
          await User.create({
            email: user.email,
            username: user.email!.split('@')[0].replace(/[^a-zA-Z0-9_-]/g, '_'),
            displayName: user.name ?? user.email,
            keycloakId: user.id,
            role: 'developer',
            status: 'active',
          })
        } else if (existing.status !== 'active') {
          return false
        }
      }
      return true
    },

    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = (user as SessionUser).role
        token.status = (user as SessionUser).status
        token.username = (user as SessionUser).username
      }
      // Refresh user data from DB on token refresh
      if (token.id && !user) {
        await connectDB()
        const dbUser = await User.findById(token.id).lean()
        if (dbUser) {
          token.role = dbUser.role
          token.status = dbUser.status
        }
      }
      return token
    },

    async session({ session, token }) {
      if (token && session.user) {
        const user = session.user as SessionUser
        user.id = token.id as string
        user.role = token.role as SessionUser['role']
        user.status = token.status as SessionUser['status']
        user.username = token.username as string
      }
      return session
    },
  },

  pages: {
    signIn: '/login',
    error: '/login',
  },

  events: {
    async signOut({ token }) {
      if (token?.id) {
        await createAuditLog({
          actorId: token.id as string,
          action: AuditActions.LOGOUT,
          resource: 'auth',
          ip: '0.0.0.0',
        })
      }
    },
  },

  debug: process.env.NODE_ENV === 'development',
}
