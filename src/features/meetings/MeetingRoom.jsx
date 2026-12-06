import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Mic, MicOff, Video, VideoOff, MonitorUp, MonitorOff, Users, MessageSquare, Info, PhoneOff, Crown, X, Send } from 'lucide-react'
import { createPortal } from 'react-dom'
import { format } from 'date-fns'
import Avatar from '../../components/ui/Avatar'
import { Pill } from '../../components/ui/Badges'
import ForbiddenPage from '../../pages/ForbiddenPage'
import NotFoundPage from '../../pages/NotFoundPage'
import { useMeetingsStore } from '../../store/meetingsStore'
import { useUiStore } from '../../store/uiStore'
import { openMeeting, canJoinMeeting, canEndMeeting } from '../../lib/meetingRules'
import { senderView, leadOf, MESSAGE_MAX } from '../../lib/chatRules'
import { StatusPill, whenLabel, endTime, useMeetingCtx, peopleOf } from './meetingBits'

const rnd = (a, b) => a + Math.random() * (b - a)
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const SIM_LINES = ['Sounds good to me.', 'Thanks, that’s helpful.', 'Can everyone see the screen?', 'Agreed. Let’s note that down.', 'Good point, let me check.']
const TEAM = { id: 'team', name: 'Project team', color: '#64748b' }

function Tile({ user, label, host, mic, cam, speaking, you }) {
  return (
    <div className={`ap-room__tile ${cam ? 'is-cam' : ''} ${speaking ? 'is-speaking' : ''}`} data-participant={user.id} style={cam ? { '--tile': user.color } : undefined}>
      <div className="ap-room__avatar"><Avatar user={user} size={72} /></div>
      {cam && <span className="ap-room__livechip">Camera on</span>}
      <div className="ap-room__name">
        <span className="text-truncate">{label}{you ? ' (You)' : ''}</span>
        {host && <Crown size={13} aria-label="Host" />}
        {mic ? (speaking ? <span className="ap-room__eq" aria-label="Speaking"><i /><i /><i /></span> : <Mic size={14} aria-label="Microphone on" />) : <MicOff size={14} className="is-off" aria-label="Muted" />}
      </div>
    </div>
  )
}

const Ctl = ({ on, off, icon: Icon, label, onClick, pressed, danger }) => (
  <button type="button" className={`ap-room__btn ${off ? 'is-off' : ''} ${on ? 'is-on' : ''} ${danger ? 'is-danger' : ''}`} onClick={onClick} aria-label={label} aria-pressed={pressed} title={label}>
    <Icon size={20} /><span className="ap-room__btn-label">{label}</span>
  </button>
)

/** The call screen: a dark, full-screen room. Every attendee other than you is simulated by timers. */
export default function MeetingRoom() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { me, ctx } = useMeetingCtx()
  const messages = useMeetingsStore((s) => s.messages)
  const sendMessage = useMeetingsStore((s) => s.sendMessage)
  const simulateMessage = useMeetingsStore((s) => s.simulateMessage)
  const end = useMeetingsStore((s) => s.end)
  const push = useUiStore((s) => s.pushToast)

  const [mic, setMic] = useState(location.state?.mic ?? true)
  const [cam, setCam] = useState(location.state?.cam ?? false)
  const [share, setShare] = useState(false)
  const [panel, setPanel] = useState(null) // 'participants' | 'chat' | 'info' | null
  const [roster, setRoster] = useState({}) // id -> { present, mic, cam }
  const [speakingId, setSpeakingId] = useState(null)
  const [elapsed, setElapsed] = useState(0)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const logRef = useRef(null)
  // keep toasts clear of the control bar while the room is open
  useEffect(() => { document.body.classList.add('ap-in-room'); return () => document.body.classList.remove('ap-in-room') }, [])
  const leaving = useRef(false)
  const micRef = useRef(mic)
  micRef.current = mic

  const access = openMeeting(me, id, ctx)
  const m = access.meeting
  const joinable = !!m && canJoinMeeting(me, m, ctx)
  const lead = m ? leadOf(m.project_id, ctx) : null
  // Everyone else this viewer may see. Hidden staff (for a client) are simply never part of the room.
  const others = useMemo(() => (m ? peopleOf(m, me, ctx).people.filter((u) => u.id !== me.id) : []), [m, me, ctx])
  const othersKey = others.map((u) => u.id).join(',')

  // Simulated attendees: the host is already in, the rest join one by one; now and then someone drops out and returns.
  useEffect(() => {
    if (!joinable) return undefined
    const timers = []
    const initial = {}
    others.forEach((u) => { initial[u.id] = { present: u.id === m.organizer_id, mic: Math.random() > 0.35, cam: Math.random() > 0.55 } })
    setRoster(initial)
    others.filter((u) => u.id !== m.organizer_id).forEach((u, i) => {
      timers.push(setTimeout(() => { setRoster((r) => ({ ...r, [u.id]: { ...r[u.id], present: true } })); push({ title: `${u.name} joined`, tone: 'info' }) }, 1500 + i * rnd(1800, 3200)))
    })
    const churn = setInterval(() => {
      const movable = others.filter((u) => u.id !== m.organizer_id)
      if (!movable.length) return
      const u = pick(movable)
      setRoster((r) => {
        const cur = r[u.id]; if (!cur) return r
        if (cur.present) { push({ title: `${u.name} left`, tone: 'info' }); return { ...r, [u.id]: { ...cur, present: false } } }
        push({ title: `${u.name} joined`, tone: 'info' }); return { ...r, [u.id]: { ...cur, present: true } }
      })
    }, 14000)
    const talk = setInterval(() => {
      setRoster((r) => { const live = Object.entries(r).filter(([, s]) => s.present && s.mic).map(([k]) => k); if (micRef.current) live.push('me'); setSpeakingId(live.length && Math.random() > 0.25 ? pick(live) : null); return r })
    }, 1600)
    const clock = setInterval(() => setElapsed((n) => n + 1), 1000)
    return () => { timers.forEach(clearTimeout); clearInterval(churn); clearInterval(talk); clearInterval(clock) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joinable, m?.id, othersKey])

  const chat = useMemo(() => messages.filter((x) => x.meeting_id === id), [messages, id])
  useEffect(() => { const el = logRef.current; if (el) el.scrollTop = el.scrollHeight }, [chat.length, panel])

  if (!m) return access.status === 403 ? <ForbiddenPage message="You aren’t invited to this meeting." /> : <NotFoundPage />
  if (!joinable) return leaving.current ? null : <Navigate to={`/meetings/${id}`} replace />

  const present = others.filter((u) => roster[u.id]?.present)
  const absent = others.filter((u) => !roster[u.id]?.present)
  const tiles = [{ user: me, label: me.name, mic, cam, host: m.organizer_id === me.id, you: true, speaking: mic && speakingId === 'me' }, ...present.map((u) => ({ user: u, label: u.name, mic: roster[u.id].mic, cam: roster[u.id].cam, host: u.id === m.organizer_id, speaking: roster[u.id].mic && speakingId === u.id }))]
  const n = tiles.length
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4

  const leave = () => { push({ title: 'You left the meeting', body: m.title, tone: 'info' }); navigate('/meetings') }
  const endAll = () => {
    if (!canEndMeeting(me, m)) return push({ title: 'Couldn’t end the meeting', body: 'You don’t have permission to do that.', tone: 'danger' })
    leaving.current = true
    navigate('/meetings') // leave first, so the room doesn't bounce to the lobby when the meeting flips to ENDED
    const r = end(m.id)
    push(r.ok ? { title: 'Meeting ended for everyone', body: m.title, tone: 'success' } : { title: 'Couldn’t end the meeting', body: r.error, tone: 'danger' })
  }
  const toggleShare = () => { setShare((v) => !v); push({ title: share ? 'Screen sharing stopped' : 'You’re sharing your screen (simulated)', tone: 'info' }) }
  const togglePanel = (k) => setPanel((p) => (p === k ? null : k))
  const submit = (e) => {
    e.preventDefault()
    const r = sendMessage(m.id, draft)
    if (!r.ok) return setError(r.error)
    setDraft(''); setError('')
    const replier = pick(present.filter((u) => u.id !== me.id).concat([]))
    if (replier) setTimeout(() => simulateMessage(m.id, replier.id, pick(SIM_LINES)), rnd(1400, 2600))
  }

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0'), ss = String(elapsed % 60).padStart(2, '0')
  const who = (msg) => senderView(ctx.users.find((u) => u.id === msg.sender_id), me, lead?.id)
  const { people: visible, organizer } = peopleOf(m, me, ctx)
  const projectName = ctx.projects.find((p) => p.id === m.project_id)?.name

  // Portal to <body>: the room must sit above the app shell (sidebar, mobile tab bar), not inside it.
  return createPortal(
    <div className="ap-room" role="region" aria-label={`Meeting room: ${m.title}`}>
      <header className="ap-room__top">
        <div className="min-w-0"><div className="ap-room__title text-truncate">{m.title}</div><div className="ap-room__sub text-truncate">{projectName} · {mm}:{ss}</div></div>
        <span className="ms-auto d-flex align-items-center gap-2"><StatusPill status="LIVE" /><span className="ap-room__count"><Users size={14} /> {n}</span></span>
      </header>

      <div className="ap-room__body">
        <div className="ap-room__stage">
          {share && (
            <div className="ap-room__share" role="status">
              <div className="ap-room__slide"><span /><span /><span /><span /></div>
              <div className="ap-room__sharebar"><MonitorUp size={15} /> You’re sharing your screen (simulated)<button className="btn btn-sm btn-light ms-auto" onClick={toggleShare}>Stop sharing</button></div>
            </div>
          )}
          <div className={`ap-room__grid ${share ? 'has-share' : ''}`} style={{ '--cols': cols }} data-count={n}>
            {tiles.map((t) => <Tile key={t.user.id} {...t} />)}
          </div>
        </div>

        {panel && (
          <aside className="ap-room__panel" aria-label={panel === 'participants' ? 'Participants' : panel === 'chat' ? 'Meeting chat' : 'Meeting information'}>
            <div className="ap-room__panel-head"><h3>{panel === 'participants' ? `Participants (${n})` : panel === 'chat' ? 'Meeting chat' : 'Meeting information'}</h3><button className="ap-room__x" onClick={() => setPanel(null)} aria-label="Close panel"><X size={18} /></button></div>

            {panel === 'participants' && (
              <div className="ap-room__panel-body">
                <ul className="ap-room__plist">
                  {tiles.map((t) => (
                    <li key={t.user.id}>
                      <Avatar user={t.user} size={32} />
                      <span className="min-w-0"><span className="d-block text-truncate fw-semibold">{t.user.name}{t.you && ' (You)'}</span>{t.host && <span className="ap-room__host"><Crown size={11} /> Host</span>}</span>
                      <span className="ms-auto d-flex gap-2 flex-shrink-0">
                        <span title={t.mic ? 'Microphone on' : 'Muted'} className={t.mic ? '' : 'is-off'}>{t.mic ? <Mic size={16} /> : <MicOff size={16} />}</span>
                        <span title={t.cam ? 'Camera on' : 'Camera off'} className={t.cam ? '' : 'is-off'}>{t.cam ? <Video size={16} /> : <VideoOff size={16} />}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                {absent.length > 0 && (<><div className="ap-room__label">Invited · not in the room</div>
                  <ul className="ap-room__plist is-dim">{absent.map((u) => <li key={u.id}><Avatar user={u} size={32} /><span className="text-truncate">{u.name}</span></li>)}</ul></>)}
              </div>
            )}

            {panel === 'chat' && (
              <>
                <div className="ap-room__panel-body ap-room__log" ref={logRef} role="log" aria-live="polite">
                  {chat.length === 0 && <div className="ap-room__muted">No messages yet. This chat is only for this meeting.</div>}
                  {chat.map((x) => { const v = who(x); return (
                    <div key={x.id} className={`ap-room__msg ${v.mine ? 'is-mine' : ''}`}>
                      <Avatar user={v.user ?? TEAM} size={28} />
                      <div className="min-w-0"><div className="ap-room__msg-meta"><b>{v.name}</b><time dateTime={x.at}>{format(new Date(x.at), 'h:mm a')}</time></div><p>{x.body}</p></div>
                    </div>) })}
                </div>
                <form className="ap-room__compose" onSubmit={submit}>
                  {error && <div className="ap-room__err" role="alert">{error}</div>}
                  <div className="d-flex gap-2">
                    <input className="form-control" aria-label="Meeting chat message" placeholder="Message everyone" value={draft} maxLength={MESSAGE_MAX + 100} onChange={(e) => { setDraft(e.target.value); setError('') }} />
                    <button className="btn btn-primary" type="submit" aria-label="Send meeting message"><Send size={16} /></button>
                  </div>
                </form>
              </>
            )}

            {panel === 'info' && (
              <div className="ap-room__panel-body">
                <dl className="ap-room__info">
                  <dt>Title</dt><dd>{m.title}</dd>
                  <dt>Project</dt><dd>{projectName}</dd>
                  <dt>Organizer</dt><dd>{organizer.mine ? 'You' : organizer.name}</dd>
                  <dt>When</dt><dd>{whenLabel(m.starts_at)} – {endTime(m)}</dd>
                  {m.description && (<><dt>About</dt><dd>{m.description}</dd></>)}
                  <dt>Invited</dt><dd>{visible.length} {visible.length === 1 ? 'person' : 'people'}</dd>
                </dl>
                {canEndMeeting(me, m) && <button className="btn btn-danger w-100 mt-3" onClick={endAll}>End meeting for everyone</button>}
              </div>
            )}
          </aside>
        )}
      </div>

      <footer className="ap-room__bar" role="toolbar" aria-label="Meeting controls">
        <Ctl icon={mic ? Mic : MicOff} label={mic ? 'Mute' : 'Unmute'} off={!mic} pressed={!mic} onClick={() => setMic(!mic)} />
        <Ctl icon={cam ? Video : VideoOff} label={cam ? 'Stop video' : 'Start video'} off={!cam} pressed={!cam} onClick={() => setCam(!cam)} />
        <Ctl icon={share ? MonitorOff : MonitorUp} label={share ? 'Stop share' : 'Share screen'} on={share} pressed={share} onClick={toggleShare} />
        <Ctl icon={Users} label="Participants" on={panel === 'participants'} pressed={panel === 'participants'} onClick={() => togglePanel('participants')} />
        <Ctl icon={MessageSquare} label="Chat" on={panel === 'chat'} pressed={panel === 'chat'} onClick={() => togglePanel('chat')} />
        <Ctl icon={Info} label="Info" on={panel === 'info'} pressed={panel === 'info'} onClick={() => togglePanel('info')} />
        <Ctl icon={PhoneOff} label="Leave Meeting" danger onClick={leave} />
      </footer>
    </div>,
    document.body,
  )
}
