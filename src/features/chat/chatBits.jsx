import { Link } from 'react-router-dom'
import { Hash, Lock, Megaphone } from 'lucide-react'
import Avatar from '../../components/ui/Avatar'
import { useTasksStore } from '../../store/tasksStore'
import { useProjectsStore } from '../../store/projectsStore'
import { useChatStore } from '../../store/chatStore'
import { useMemo } from 'react'
import { getVisibleProjects, ROLES } from '../../lib/permissions'

/** Shown in place of any agency person a client may not learn the name of. */
export const TEAM_USER = { id: 'team', name: 'Project team', color: '#64748b' }

/** Avatar for a person, with the simulated presence dot (overrides the mock presence). */
export function PresenceAvatar({ user, size = 36 }) {
  const presence = useChatStore((s) => s.presence[user?.id])
  if (!user) return null
  return <Avatar user={{ ...user, presence: presence ?? user.presence }} size={size} presence />
}

/** Tile that makes channels look different from people: lock = internal, megaphone = client-facing. */
export function ChannelIcon({ conv, size = 38 }) {
  const Icon = conv.kind === 'internal' ? Lock : Megaphone
  return (
    <span className={`ap-chat__chicon ap-chat__chicon--${conv.kind}`} style={{ width: size, height: size }} aria-hidden="true">
      <Icon size={size * 0.46} />
    </span>
  )
}
export const HashIcon = Hash

/** Which task keys this viewer may link to, with the right URL for their role (clients: client-visible tasks only). */
export function useTaskLinks(viewer) {
  const tasks = useTasksStore((s) => s.tasks)
  const projects = useProjectsStore((s) => s.projects)
  const members = useProjectsStore((s) => s.members)
  return useMemo(() => {
    const map = new Map()
    if (!viewer) return map
    const visible = new Map(getVisibleProjects(viewer, projects, members).map((p) => [p.id, p]))
    const isClient = viewer.role === ROLES.CLIENT
    tasks.forEach((t) => {
      const p = visible.get(t.project_id)
      if (!p || (isClient && !t.is_visible_to_client)) return
      map.set(t.key, { title: t.title, href: isClient ? `/portal/${p.slug}?task=${t.key}` : `/projects/${p.slug}/board?task=${t.key}` })
    })
    return map
  }, [tasks, projects, members, viewer])
}

/** Message text: plain text only (never HTML). A task key the viewer may open becomes a small link chip. */
export function MessageText({ body, links }) {
  const parts = body.split(/(\b[A-Z]{2,5}-\d+\b)/g)
  return (
    <p className="ap-chat__text">
      {parts.map((part, i) => {
        const hit = i % 2 === 1 ? links.get(part) : null
        return hit ? <Link key={i} to={hit.href} className="ap-chat__taskref" title={hit.title}>{part}</Link> : part
      })}
    </p>
  )
}
