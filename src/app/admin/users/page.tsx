import { connectDB } from '@/lib/db'
import User from '@/server/models/User'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Card'
import { AdminUserActions } from '@/components/forms/AdminUserActions'
import type { AccountStatus, UserRole } from '@/types'

async function getUsers() {
  await connectDB()
  return User.find().sort({ createdAt: -1 }).lean()
}

const statusVariant: Record<AccountStatus, 'success' | 'warning' | 'destructive'> = {
  active: 'success',
  suspended: 'warning',
  banned: 'destructive',
}

const roleVariant: Record<UserRole, 'default' | 'secondary'> = {
  admin: 'default',
  developer: 'secondary',
  viewer: 'secondary',
}

export default async function AdminUsersPage() {
  const users = await getUsers()

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">User Management</h1>
        <p className="text-muted-foreground mt-1">{users.length} total users</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Users</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-6 py-3 text-left font-medium text-muted-foreground">User</th>
                  <th className="px-6 py-3 text-left font-medium text-muted-foreground">Role</th>
                  <th className="px-6 py-3 text-left font-medium text-muted-foreground">Status</th>
                  <th className="px-6 py-3 text-left font-medium text-muted-foreground">Joined</th>
                  <th className="px-6 py-3 text-right font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((user) => (
                  <tr key={user._id.toString()} className="hover:bg-accent/30 transition-colors">
                    <td className="px-6 py-4">
                      <div>
                        <p className="font-medium">{user.displayName}</p>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={roleVariant[user.role]}>{user.role}</Badge>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={statusVariant[user.status]}>{user.status}</Badge>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <AdminUserActions userId={user._id.toString()} currentStatus={user.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
