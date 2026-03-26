import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { connectDB } from '@/lib/db'
import Team from '@/server/models/Team'
import Project from '@/server/models/Project'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Card'
import { Users, FolderKanban, ScrollText, Activity } from 'lucide-react'
import type { SessionUser } from '@/types'

async function getDashboardStats(userId: string) {
  await connectDB()
  const [teamCount, projectCount] = await Promise.all([
    Team.countDocuments({ 'members.userId': userId }),
    Project.countDocuments({ members: userId }),
  ])
  return { teamCount, projectCount }
}

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  const user = session?.user as SessionUser
  const stats = await getDashboardStats(user.id)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Welcome back, {user.displayName}
        </h1>
        <p className="text-muted-foreground mt-1">
          Here&apos;s what&apos;s happening across your teams.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label="Teams" value={stats.teamCount} />
        <StatCard icon={FolderKanban} label="Projects" value={stats.projectCount} />
        <StatCard icon={ScrollText} label="Updates" value="—" />
        <StatCard icon={Activity} label="Status" value={<Badge variant="success">Active</Badge>} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">No recent activity.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <QuickLink href="/teams" label="Create a team" />
            <QuickLink href="/projects" label="Start a project" />
            <QuickLink href="/profile" label="Update your profile" />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType
  label: string
  value: React.ReactNode
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 pt-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
      {label}
    </a>
  )
}
