import { CheckCircle2, FileCheck2, MessageSquareWarning, Flag, Megaphone, Hammer, CircleDot, Paperclip } from 'lucide-react'
import Card from '../../components/ui/Card'
import Avatar from '../../components/ui/Avatar'
import { Pill } from '../../components/ui/Badges'
import { EmptyState } from '../../components/ui/Feedback'
import { phaseMeta, clientEvent } from '../../lib/clientPortal'
import { timeAgo } from '../../lib/format'
import { useProjectsStore } from '../../store/projectsStore'
import { useCurrentUser, useVisibleTasks } from '../../store/selectors'

export const PHASE_TONE = { PLANNED: 'neutral', IN_PROGRESS: 'info', READY_FOR_REVIEW: 'warning', APPROVED: 'success' }

/** Client-facing status. Takes the INTERNAL status and shows only the four-stage wording. */
export function PhasePill({ status }) {
  const m = phaseMeta(status)
  return <Pill tone={PHASE_TONE[m.value]} dot>{m.label}</Pill>
}

export const LEAD_EMPTY = 'Your project lead hasn’t been assigned yet.'

/** Clients see ONLY their Project Lead. Never developers, admins or the rest of the internal team. */
export function ClientTeamCard({ members }) {
  const lead = members.find((m) => m.is_project_lead)
  return (
    <Card title="Team" subtitle="Your point of contact" flush>
      {lead ? (
        <div className="ap-row" data-testid="client-team-lead">
          <div className="ap-person flex-grow-1">
            <Avatar user={lead.user} size={40} />
            <div className="ap-person__meta">
              <div className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)' }}>{lead.user.name}</div>
              <div className="text-muted-2" style={{ fontSize: '0.8rem' }}>Project Lead</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="ap-row text-muted-2" data-testid="client-team-empty">{LEAD_EMPTY}</div>
      )}
    </Card>
  )
}

/** One lead per project, for the dashboard (same rule, same wording as the project Team card). */
export function ProjectLeadsCard({ projects }) {
  const members = useProjectsStore((s) => s.members)
  const users = useProjectsStore((s) => s.users)
  return (
    <Card title={projects.length === 1 ? 'Your project lead' : 'Your project leads'} subtitle="Your point of contact" flush>
      {projects.length === 0 ? <div className="ap-row text-muted-2">{LEAD_EMPTY}</div> : projects.map((p) => {
        const lead = users.find((u) => u.id === members.find((m) => m.project_id === p.id && m.is_project_lead)?.user_id)
        return (
          <div key={p.id} className="ap-row" data-testid="dash-lead">
            {lead ? (
              <div className="ap-person flex-grow-1">
                <Avatar user={lead} size={36} />
                <div className="ap-person__meta">
                  <div className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)' }}>{lead.name}</div>
                  <div className="text-muted-2 ap-truncate" style={{ fontSize: '0.8rem' }}>Project Lead · {p.name}</div>
                </div>
              </div>
            ) : (
              <div className="text-muted-2"><div className="fw-600" style={{ color: 'var(--ap-text)' }}>{p.name}</div>{LEAD_EMPTY}</div>
            )}
          </div>
        )
      })}
    </Card>
  )
}

const EVENT_ICON = { approved: CheckCircle2, review: FileCheck2, changes: MessageSquareWarning, milestone: Flag, update: Megaphone, progress: Hammer, info: CircleDot }

/** Client-safe activity: neutral wording, no developer names, the Project Lead may be named. */
export function ClientFeed({ activity, limit = 7, taskKey }) {
  const me = useCurrentUser()
  const users = useProjectsStore((s) => s.users)
  const members = useProjectsStore((s) => s.members)
  const tasks = useVisibleTasks()
  const rows = activity.slice(0, limit).map((a) => {
    const task = a.task_key ? tasks.find((t) => t.key === a.task_key && t.project_id === a.project_id) : null
    const leadId = members.find((m) => m.project_id === a.project_id && m.is_project_lead)?.user_id
    return { a, ev: clientEvent(a, { me, users, leadId, taskTitle: task?.title }) }
  })
  if (rows.length === 0) return <EmptyState title="Nothing yet" description="Updates about your deliverables will show up here." />
  return (
    <ul className="ap-feed" data-testid="client-feed">
      {rows.map(({ a, ev }) => {
        const Icon = EVENT_ICON[ev.kind] ?? CircleDot
        return (
          <li key={a.id}>
            {ev.actor ? <Avatar user={ev.actor} size={30} /> : <span className={`ap-feed__icon ap-feed__icon--${ev.kind}`} aria-hidden="true"><Icon size={15} /></span>}
            <div className="min-w-0">
              <div className="ap-feed__text">
                {ev.kind === 'milestone' ? <b style={{ color: 'var(--ap-text)' }}>{ev.text}</b> : <><b style={{ color: 'var(--ap-text)' }}>{ev.who}</b> {ev.text}</>}
              </div>
              {ev.detail && <blockquote className="ap-feed__quote">{ev.detail}</blockquote>}
              <div className="ap-feed__time">{timeAgo(a.at)}</div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export const AttachmentList = ({ items }) => (items?.length ? (
  <ul className="ap-attach" aria-label="Attachments">
    {items.map((f) => (
      <li key={f.name}><Paperclip size={15} /><span className="ap-truncate">{f.name}</span><span className="text-faint ms-auto flex-shrink-0">{f.note}</span></li>
    ))}
  </ul>
) : null)

