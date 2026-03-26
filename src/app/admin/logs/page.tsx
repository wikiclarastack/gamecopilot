import { connectDB } from '@/lib/db'
import { AuditLog } from '@/server/models/Logs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'

async function getLogs() {
  await connectDB()
  return AuditLog.find()
    .populate('actorId', 'username displayName email')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean()
}

export default async function AdminLogsPage() {
  const logs = await getLogs()

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Audit Logs</h1>
        <p className="text-muted-foreground mt-1">System activity and security events.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Events</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-6 py-3 text-left font-medium text-muted-foreground">Action</th>
                  <th className="px-6 py-3 text-left font-medium text-muted-foreground">Actor</th>
                  <th className="px-6 py-3 text-left font-medium text-muted-foreground">Resource</th>
                  <th className="px-6 py-3 text-left font-medium text-muted-foreground">IP</th>
                  <th className="px-6 py-3 text-left font-medium text-muted-foreground">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">
                      No audit logs yet.
                    </td>
                  </tr>
                )}
                {logs.map((log) => {
                  const actor = log.actorId as unknown as { username?: string; email?: string } | null
                  return (
                    <tr key={log._id.toString()} className="hover:bg-accent/30 transition-colors">
                      <td className="px-6 py-3">
                        <span className="font-mono text-xs text-primary bg-primary/10 px-2 py-0.5 rounded">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-muted-foreground">
                        {actor?.username ?? actor?.email ?? 'system'}
                      </td>
                      <td className="px-6 py-3 text-muted-foreground">{log.resource}</td>
                      <td className="px-6 py-3 font-mono text-xs text-muted-foreground">{log.ip}</td>
                      <td className="px-6 py-3 text-xs text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
