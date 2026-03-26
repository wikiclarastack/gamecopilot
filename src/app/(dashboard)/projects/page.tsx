import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { connectDB } from '@/lib/db'
import Project from '@/server/models/Project'
import Team from '@/server/models/Team'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Badge } from '@/components/ui/Card'
import { FolderKanban } from 'lucide-react'
import Link from 'next/link'
import type { SessionUser, ProjectStatus } from '@/types'

const statusVariant: Record<ProjectStatus, 'success' | 'secondary' | 'warning' | 'destructive'> = {
  active: 'success',
  completed: 'secondary',
  on_hold: 'warning',
  archived: 'destructive',
}

async function getUserProjects(userId: string) {
  await connectDB()
  const teams = await Team.find({ 'members.userId': userId }).select('_id').lean()
  const teamIds = teams.map((t) => t._id)
  return Project.find({ teamId: { $in: teamIds } })
    .populate('teamId', 'name slug')
    .sort({ updatedAt: -1 })
    .lean()
}

export default async function ProjectsPage() {
  const session = await getServerSession(authOptions)
  const user = session?.user as SessionUser
  const projects = await getUserProjects(user.id)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
        <p className="text-muted-foreground mt-1">All projects across your teams.</p>
      </div>

      {projects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12">
            <FolderKanban className="h-10 w-10 text-muted-foreground" />
            <p className="text-muted-foreground">No projects yet. Create one from a team page.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const team = project.teamId as unknown as { name: string; _id: { toString(): string } }
            return (
              <Link key={project._id.toString()} href={`/projects/${project._id}`}>
                <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base">{project.name}</CardTitle>
                      <Badge variant={statusVariant[project.status]}>{project.status}</Badge>
                    </div>
                    {project.description && (
                      <CardDescription className="line-clamp-2">{project.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      Team: {team?.name ?? 'Unknown'}
                    </p>
                    {project.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {project.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="text-xs bg-secondary px-2 py-0.5 rounded-full text-muted-foreground">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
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
