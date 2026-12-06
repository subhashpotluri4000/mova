import { useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { Mic, MicOff, Video, VideoOff, CalendarClock, Hourglass, ArrowLeft } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Avatar from '../../components/ui/Avatar'
import { Pill } from '../../components/ui/Badges'
import ForbiddenPage from '../../pages/ForbiddenPage'
import NotFoundPage from '../../pages/NotFoundPage'
import { useMeetingsStore } from '../../store/meetingsStore'
import { useUiStore } from '../../store/uiStore'
import { openMeeting, canStartMeeting, canJoinMeeting } from '../../lib/meetingRules'
import { StatusPill, whenLabel, endTime, useMeetingCtx, peopleOf } from './meetingBits'

/** Pre-join screen. Mic and camera here are just on/off switches for the simulation: no device is ever requested. */
export default function MeetingLobby() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { me, ctx } = useMeetingCtx()
  const start = useMeetingsStore((s) => s.start)
  const push = useUiStore((s) => s.pushToast)
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(false)

  const access = openMeeting(me, id, ctx)
  if (!access.meeting) return access.status === 403 ? <ForbiddenPage message="You aren’t invited to this meeting." /> : <NotFoundPage />
  const m = access.meeting
  const project = ctx.projects.find((p) => p.id === m.project_id)
  const { people, organizer } = peopleOf(m, me, ctx)
  const canJoin = canJoinMeeting(me, m, ctx)
  const canStart = canStartMeeting(me, m, ctx)
  const enter = () => navigate(`/meetings/${m.id}/room`, { state: { mic, cam } })
  const startAndEnter = () => {
    const r = start(m.id)
    if (!r.ok) return push({ title: 'Couldn’t start the meeting', body: r.error, tone: 'danger' })
    enter()
  }
  const note = m.status === 'ENDED' ? 'This meeting has ended.' : m.status === 'SCHEDULED' && !canStart ? 'Waiting for the host to start this meeting.' : project.status === 'ARCHIVED' ? 'This project is archived.' : null

  return (
    <>
      <PageHeader crumbs={[{ label: 'Meetings', to: '/meetings' }, { label: m.title }]} title={m.title} subtitle={`${project.name} · ${whenLabel(m.starts_at)} – ${endTime(m)}`} actions={<StatusPill status={m.status} />} />
      <div className="row g-3 ap-lobby">
        <div className="col-lg-7">
          <div className="ap-lobby__preview" aria-label="Camera preview (simulated)">
            {cam ? <div className="ap-lobby__cam"><Avatar user={me} size={96} /><span className="ap-lobby__badge">Camera on · simulated preview</span></div>
              : <div className="ap-lobby__cam is-off"><Avatar user={me} size={96} /><span className="ap-lobby__badge">Camera off</span></div>}
            <div className="ap-lobby__toggles">
              <button type="button" className={`ap-room__btn ${mic ? '' : 'is-off'}`} onClick={() => setMic(!mic)} aria-pressed={!mic} aria-label={mic ? 'Mute microphone' : 'Unmute microphone'} title={mic ? 'Microphone on' : 'Microphone off'}>{mic ? <Mic size={20} /> : <MicOff size={20} />}</button>
              <button type="button" className={`ap-room__btn ${cam ? '' : 'is-off'}`} onClick={() => setCam(!cam)} aria-pressed={!cam} aria-label={cam ? 'Turn camera off' : 'Turn camera on'} title={cam ? 'Camera on' : 'Camera off'}>{cam ? <Video size={20} /> : <VideoOff size={20} />}</button>
            </div>
          </div>
          <p className="text-faint mt-2 mb-0" style={{ fontSize: '0.78rem' }}>This is a simulation. MOVA never asks for your camera or microphone.</p>
        </div>
        <div className="col-lg-5">
          <div className="ap-card"><div className="ap-card__body d-flex flex-column gap-3">
            <div><div className="ap-chat__info-label">Project</div><div className="fw-semibold">{project.name}</div></div>
            <div><div className="ap-chat__info-label">Organizer</div><div>{organizer.mine ? 'You' : organizer.name}</div></div>
            {m.description && <div><div className="ap-chat__info-label">About</div><div className="text-muted-2">{m.description}</div></div>}
            <div>
              <div className="ap-chat__info-label">Participants · {people.length}</div>
              <ul className="ap-chat__people">
                {people.map((u) => (
                  <li key={u.id} className="ap-chat__person"><Avatar user={u} size={30} /><span className="fw-semibold text-truncate">{u.name}{u.id === me.id && <span className="text-muted-2 fw-normal"> (you)</span>}</span>{u.id === m.organizer_id && <Pill tone="primary" className="ms-auto">Host</Pill>}</li>
                ))}
              </ul>
            </div>
            {note && <div className="ap-lobby__note"><Hourglass size={15} /> {note}</div>}
            <div className="d-flex gap-2 flex-wrap">
              {canJoin && <button className="btn btn-primary flex-grow-1" onClick={enter}>Join Meeting</button>}
              {!canJoin && canStart && <button className="btn btn-primary flex-grow-1 d-inline-flex align-items-center justify-content-center gap-2" onClick={startAndEnter}><CalendarClock size={16} />Start &amp; join</button>}
              {!canJoin && !canStart && m.status !== 'ENDED' && <button className="btn btn-primary flex-grow-1" disabled>Join Meeting</button>}
              <Link to="/meetings" className="btn btn-outline-neutral d-inline-flex align-items-center gap-2"><ArrowLeft size={16} />{canJoin || canStart ? 'Cancel' : 'Back to meetings'}</Link>
            </div>
          </div></div>
        </div>
      </div>
    </>
  )
}
