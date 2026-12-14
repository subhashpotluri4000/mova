import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Video, CalendarPlus, Zap, Search, CalendarX2, Clock3, Play, DoorOpen, Eye } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import { EmptyState } from '../../components/ui/Feedback'
import { ProjectStatusBadge } from '../../components/ui/Badges'
import { canCreateMeeting, accessibleMeetings } from '../../lib/meetingRules'
import { StatusPill, whenLabel, endTime, useMeetingCtx, peopleOf, PeopleStack } from './meetingBits'
import CreateMeetingModal from './CreateMeetingModal'
import { useSessionStore } from '../../store/sessionStore'

const TABS = [['all', 'All'], ['live', 'Live now'], ['upcoming', 'Upcoming'], ['past', 'Past']]

function MeetingRow({ m, me, ctx }) {
  const project = ctx.projects.find((p) => p.id === m.project_id)
  const { people, organizer } = peopleOf(m, me, ctx)
  const cta = m.status === 'LIVE' ? { label: 'Join', icon: DoorOpen, primary: true } : m.status === 'SCHEDULED' ? { label: 'Open', icon: Play } : { label: 'View', icon: Eye }
  return (
    <article className="ap-card ap-meet" data-meeting={m.id}>
      <div className="ap-meet__when">
        <div className="ap-meet__day">{new Date(m.starts_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</div>
        <div className="ap-meet__time">{new Date(m.starts_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</div>
      </div>
      <div className="ap-meet__main">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <Link to={`/meetings/${m.id}`} className="ap-meet__title">{m.title}</Link>
          <StatusPill status={m.status} />
        </div>
        <div className="ap-meet__meta">
          <span className="d-inline-flex align-items-center gap-1"><span className="ap-nav-item__dot" style={{ background: project.color }} />{project.name}</span>
          <span><Clock3 size={13} /> {whenLabel(m.starts_at)} – {endTime(m)}</span>
          <span>Organizer: {organizer.mine ? 'You' : organizer.name}</span>
          {project.status === 'ARCHIVED' && <ProjectStatusBadge status="ARCHIVED" />}
        </div>
      </div>
      <div className="ap-meet__people"><PeopleStack people={people} /><span className="text-muted-2">{people.length} {people.length === 1 ? 'person' : 'people'}</span></div>
      <Link to={`/meetings/${m.id}`} className={`btn ${cta.primary ? 'btn-primary' : 'btn-outline-neutral'} d-inline-flex align-items-center gap-2 ap-meet__cta`}><cta.icon size={16} />{cta.label}</Link>
    </article>
  )
}

function MeetingsDemo() {
  const { me, ctx } = useMeetingCtx()
  const navigate = useNavigate()
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(null) // null | 'scheduled' | 'instant'
  const canCreate = canCreateMeeting(me)

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return accessibleMeetings(me, ctx).filter((m) => {
      const proj = ctx.projects.find((p) => p.id === m.project_id)
      return (!term || m.title.toLowerCase().includes(term) || proj.name.toLowerCase().includes(term)) &&
        (tab === 'all' || (tab === 'live' && m.status === 'LIVE') || (tab === 'upcoming' && m.status === 'SCHEDULED') || (tab === 'past' && m.status === 'ENDED'))
    })
  }, [me, ctx, tab, q])

  const live = list.filter((m) => m.status === 'LIVE')
  const upcoming = list.filter((m) => m.status === 'SCHEDULED').sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const past = list.filter((m) => m.status === 'ENDED').sort((a, b) => b.starts_at.localeCompare(a.starts_at))
  const section = (title, items) => items.length > 0 && (
    <section className="ap-meet-section" key={title}>
      <h2 className="ap-meet-section__title">{title} <span>{items.length}</span></h2>
      <div className="d-flex flex-column gap-2">{items.map((m) => <MeetingRow key={m.id} m={m} me={me} ctx={ctx} />)}</div>
    </section>
  )

  return (
    <>
      <PageHeader
        title="Meetings"
        subtitle={canCreate ? 'Start or schedule a video sync for your projects.' : 'Join the video syncs you’ve been invited to.'}
        actions={canCreate && (
          <>
            <button className="btn btn-outline-neutral d-inline-flex align-items-center gap-2" onClick={() => setCreating('instant')}><Zap size={16} />Instant meeting</button>
            <button className="btn btn-primary d-inline-flex align-items-center gap-2" onClick={() => setCreating('scheduled')}><CalendarPlus size={16} />New meeting</button>
          </>
        )}
      />
      <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-3">
        <div className="ap-segmented" role="group" aria-label="Filter meetings">
          {TABS.map(([k, l]) => <button key={k} className={`ap-segmented__btn ${tab === k ? 'is-active' : ''}`} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
        </div>
        <div className="ap-search ap-meet__search"><Search size={16} className="ap-search__icon" /><input className="form-control ap-search__input" placeholder="Search meetings" aria-label="Search meetings" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>

      {list.length === 0 ? (
        <div className="ap-card"><EmptyState icon={q || tab !== 'all' ? CalendarX2 : Video}
          title={q || tab !== 'all' ? 'No meetings match' : 'No meetings yet'}
          description={q || tab !== 'all' ? 'Try another filter or search.' : canCreate ? 'Start an instant meeting or schedule one for your team and clients.' : 'When the agency invites you to a meeting, it will appear here.'}
          action={canCreate && !q && tab === 'all' ? <button className="btn btn-primary" onClick={() => setCreating('instant')}>Start instant meeting</button> : null} /></div>
      ) : (
        <>{section('Live now', live)}{section('Upcoming', upcoming)}{section('Past', past)}</>
      )}

      {creating && <CreateMeetingModal open initialMode={creating} onClose={() => setCreating(null)} onCreated={(m) => { setCreating(null); navigate(`/meetings/${m.id}`) }} />}
    </>
  )
}

/**
 * Meetings are still a prototype that runs on sample data in the browser (no video, nothing saved in the database).
 * Real accounts therefore see a clear "coming soon" note instead of an empty or half-working screen.
 */
export default function MeetingsPage() {
  const real = useSessionStore((s) => s.mode === 'real')
  if (!real) return <MeetingsDemo />
  return (
    <>
      <PageHeader title="Meetings" subtitle="Video syncs for your projects." />
      <div className="ap-card p-4">
        <EmptyState icon={Video} title="Meetings are coming soon" description="Video meetings are not connected yet. For now, use Chat to talk with your team, and your Admin can schedule calls outside MOVA." />
      </div>
    </>
  )
}
