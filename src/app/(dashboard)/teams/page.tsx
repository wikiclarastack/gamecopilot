import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { connectDB } from '@/lib/db'
import Team from '@/server/models/Team'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Badge } from '@/components/ui/Card'
import { Users } from 'lucide-react'
import Link from 'next/link'
import type { SessionUser } from '@/types'
import { CreateTeamButton } from '@/components/forms/CreateTeamButton'

async function getUserTeams(userId: string) {
  await connectDB()
  return Team.find({ 'members.userId': userId })
    .populate('ownerId', 'username displayName')
    .lean()
}

export default async function TeamsPage() {
  const session = await getServerSession(authOptions)
  const user = session?.user as SessionUser
  const teams = await getUserTeams(user.id)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Teams</h1>
          <p className="text-muted-foreground mt-1">Manage your development teams.</p>
        </div>
        <CreateTeamButton />
      </div>

      {teams.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12">
            <Users className="h-10 w-10 text-muted-foreground" />
            <p className="text-muted-foreground">You&apos;re not part of any team yet.</p>
            <CreateTeamButton />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => {
            const t = team as typeof team & { _id: { toString(): string }; members: { role: string; userId: { toString(): string } }[] }
            const myRole = t.members.find((m) => m.userId.toString() === user.id)?.role
            return (
              <Link key={t._id.toString()} href={`/teams/${t._id}`}>
                <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base">{team.name}</CardTitle>
                      {myRole && (
                        <Badge variant={myRole === 'owner' ? 'default' : 'secondary'}>
                          {myRole}
                        </Badge>
                      )}
                    </div>
                    {team.description && (
                      <CardDescription className="line-clamp-2">{team.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      {t.members.length} member{t.members.length !== 1 ? 's' : ''}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
