# GameForge Platform

A high-security internal platform for game development teams. Built with Next.js 14, MongoDB, and Keycloak.

---

## Tech Stack

- **Frontend**: Next.js 14 (App Router), TypeScript, TailwindCSS
- **Backend**: Next.js API Routes, Zod validation
- **Database**: MongoDB + Mongoose
- **Auth**: NextAuth.js + Keycloak (OAuth2/OIDC) + Credentials
- **Security**: Rate limiting, CSRF, XSS protection, audit logs, secure cookies

---

## Project Structure

```
src/
├── app/
│   ├── (auth)/           # Login, Register pages
│   ├── (dashboard)/      # Protected dashboard pages
│   ├── admin/            # Admin panel (admin role only)
│   └── api/              # API routes
│       ├── auth/         # NextAuth handler
│       ├── users/        # User registration & profile
│       ├── teams/        # Team management
│       ├── projects/     # Project management
│       └── admin/        # Admin-only endpoints
├── components/
│   ├── forms/            # Client-side form components
│   ├── layout/           # Sidebar, Providers
│   └── ui/               # Button, Input, Card, Badge, Toaster
├── lib/
│   ├── auth.ts           # NextAuth configuration
│   ├── db.ts             # MongoDB connection
│   ├── utils.ts          # Shared utilities
│   └── validations.ts    # Zod schemas
├── server/
│   ├── middleware/       # Auth guard, rate limiter
│   ├── models/           # Mongoose models
│   └── utils/            # Sanitize, audit logger
├── types/                # TypeScript interfaces
└── middleware.ts         # Next.js edge middleware
```

---

## Security Architecture

### Backend
- All inputs validated with **Zod** before processing
- **Rate limiting** on all routes (stricter on auth + admin)
- **Brute-force protection**: accounts lock after 5 failed logins for 2 hours
- **Audit logs** for every sensitive action (stored in MongoDB, auto-expire after 1 year)
- **Input sanitization** with DOMPurify (server-side via isomorphic-dompurify)
- Passwords hashed with **bcrypt** (12 rounds)
- Role checks enforced on every protected route
- Stack traces never exposed in API responses

### Frontend
- Session tokens stored in **HTTP-only cookies** (never localStorage)
- Secure cookie flags set in production
- No secrets in client bundle
- CSP headers configured in `next.config.js`

### Headers (applied globally)
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Strict-Transport-Security`
- `Content-Security-Policy`
- `Referrer-Policy`
- `Permissions-Policy`

---

## Local Setup

### Prerequisites
- Node.js 20+
- MongoDB Atlas account (or local MongoDB)
- Keycloak instance (optional for OAuth)

### 1. Clone and install

```bash
git clone https://github.com/your-org/gameforge-platform.git
cd gameforge-platform
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

```env
MONGODB_URI=mongodb+srv://...
NEXTAUTH_SECRET=<openssl rand -base64 32>
NEXTAUTH_URL=http://localhost:3000

# Keycloak (optional for local dev)
KEYCLOAK_ID=gameforge
KEYCLOAK_SECRET=<client-secret>
KEYCLOAK_ISSUER=https://your-keycloak/realms/gameforge
```

### 3. Run development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Keycloak Setup

1. Create a new **Realm** (e.g., `gameforge`)
2. Create a **Client**:
   - Client ID: `gameforge`
   - Client Protocol: `openid-connect`
   - Access Type: `confidential`
   - Valid Redirect URIs: `http://localhost:3000/api/auth/callback/keycloak`
3. Copy the **Client Secret** to `KEYCLOAK_SECRET`
4. Set `KEYCLOAK_ISSUER` to `https://<your-domain>/realms/gameforge`

---

## RBAC Roles

| Role        | Permissions                                      |
|-------------|--------------------------------------------------|
| `admin`     | Full access, admin panel, user management        |
| `developer` | Create/manage teams, projects, update logs       |
| `viewer`    | Read-only access to assigned teams/projects      |

Team-level roles: `owner > admin > developer > viewer`

---

## API Reference

### Auth
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/users` | Register new account |
| POST | `/api/auth/signin` | Sign in (NextAuth) |

### Teams
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/teams` | List user's teams |
| POST | `/api/teams` | Create team |
| POST | `/api/teams/:id/members` | Invite member |
| DELETE | `/api/teams/:id/members/:userId` | Remove member |

### Projects
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/projects` | List projects |
| POST | `/api/projects?teamId=` | Create project |
| GET | `/api/projects/:id` | Get project |
| PATCH | `/api/projects/:id` | Update project |
| DELETE | `/api/projects/:id` | Delete project |
| GET | `/api/projects/:id/updates` | List update logs |
| POST | `/api/projects/:id/updates` | Post update log |

### Admin (requires `admin` role)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/admin/users` | List all users |
| PATCH | `/api/admin/users/:id` | Update user status |
| GET | `/api/admin/logs` | View audit logs |

---

## GitHub CI/CD

The pipeline (`.github/workflows/ci-cd.yml`) runs on every push:

1. **Security audit** — `npm audit`, secret scanning with TruffleHog
2. **Lint & type check** — ESLint + TypeScript
3. **Build** — Next.js production build
4. **Deploy** — Vercel (production on `main`, staging on `develop`)

### Required GitHub Secrets

```
NEXTAUTH_SECRET
MONGODB_URI
KEYCLOAK_ID
KEYCLOAK_SECRET
KEYCLOAK_ISSUER
VERCEL_TOKEN
VERCEL_ORG_ID
VERCEL_PROJECT_ID
```

---

## Deployment (Vercel)

```bash
npm install -g vercel
vercel login
vercel --prod
```

Set all environment variables in the Vercel dashboard under **Settings → Environment Variables**.

---

## Creating the First Admin

After deploying, run this script once to promote a user to admin:

```js
// scripts/make-admin.js
const mongoose = require('mongoose')
mongoose.connect(process.env.MONGODB_URI).then(async () => {
  await mongoose.connection.collection('users').updateOne(
    { email: 'admin@yourdomain.com' },
    { $set: { role: 'admin' } }
  )
  console.log('Done')
  process.exit(0)
})
```

```bash
MONGODB_URI=... node scripts/make-admin.js
```
"# gamecopilot" 
