import { connectDB } from '@/lib/db'
import User from '@/server/models/User'
import Team from '@/server/models/Team'
import Project from '@/server/models/Project'
import { AuditLog } from '@/server/models/Logs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Users, Shield, FolderKanban, ScrollText } from 'lucide-react'
import Link from 'next/link'

async function getAdminStats() {
  await connectDB()
  const [userCount, teamCount, projectCount, logCount, recentLogs] = await Promise.all([
    User.countDocuments(),
    Team.countDocuments(),
    Project.countDocuments(),
    AuditLog.countDocuments(),
    AuditLog.find()
      .populate('actorId', 'username displayName')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
  ])
  return { userCount, teamCount, projectCount, logCount, recentLogs }
}

export default async function AdminPage() {
  const stats = await getAdminStats()

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Admin Panel</h1>
        <p className="text-muted-foreground mt-1">System overview and management.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label="Total Users" value={stats.userCount} href="/admin/users" />
        <StatCard icon={Shield} label="Teams" value={stats.teamCount} href="/admin/teams" />
        <StatCard icon={FolderKanban} label="Projects" value={stats.projectCount} href="/admin/projects" />
        <StatCard icon={ScrollText} label="Audit Logs" value={stats.logCount} href="/admin/logs" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Audit Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col divide-y divide-border">
            {stats.recentLogs.length === 0 && (
              <p className="py-4 text-sm text-muted-foreground">No logs yet.</p>
            )}
            {stats.recentLogs.map((log) => {
              const actor = log.actorId as unknown as { username?: string; displayName?: string } | null
              return (
                <div key={log._id.toString()} className="flex items-center justify-between py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-primary bg-primary/10 px-2 py-0.5 rounded">
                      {log.action}
                    </span>
                    <span className="text-muted-foreground">
                      by {actor?.username ?? actor?.displayName ?? 'system'}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function StatCard({
  icon: Icon, label, value, href,
}: {
  icon: React.ElementType; label: string; value: number; href: string
}) {
  return (
    <Link href={href}>
      <Card className="hover:border-primary/50 transition-colors cursor-pointer">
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
    </Link>
  )
}
