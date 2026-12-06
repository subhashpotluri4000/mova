import { useMemo, useState } from 'react'
import { format, addHours } from 'date-fns'
import Modal from '../../components/ui/Modal'
import Field from '../../components/ui/Field'
import { Pill, RoleBadge } from '../../components/ui/Badges'
import Avatar from '../../components/ui/Avatar'
import { useMeetingsStore } from '../../store/meetingsStore'
import { useUiStore } from '../../store/uiStore'
import { meetingProjects, inviteable, TITLE_MAX, DESC_MAX } from '../../lib/meetingRules'
import { ROLES } from '../../lib/permissions'
import { useMeetingCtx } from './meetingBits'

const local = (d) => format(d, "yyyy-MM-dd'T'HH:mm")

/** Create a meeting. People you can invite come from meetingRules.inviteable, so nothing else is offered. */
export default function CreateMeetingModal({ open, onClose, onCreated, initialMode = 'scheduled' }) {
  const { me, ctx } = useMeetingCtx()
  const create = useMeetingsStore((s) => s.create)
  const push = useUiStore((s) => s.pushToast)
  const projects = useMemo(() => meetingProjects(me, ctx), [me, ctx])
  const [v, setV] = useState({ mode: initialMode, title: '', project_id: projects[0]?.id ?? '', description: '', starts_at: local(addHours(new Date(), 1)), duration_min: 30, participant_ids: [] })
  const [errors, setErrors] = useState({})
  const project = projects.find((p) => p.id === v.project_id)
  const people = useMemo(() => inviteable(me, project, ctx), [me, project, ctx])
  const set = (k, val) => setV((x) => ({ ...x, [k]: val }))
  const toggle = (id) => set('participant_ids', v.participant_ids.includes(id) ? v.participant_ids.filter((x) => x !== id) : [...v.participant_ids, id])

  const submit = (e) => {
    e.preventDefault()
    const res = create(v)
    if (!res.ok) { setErrors(res.errors ?? {}); if (!res.errors) push({ title: 'Couldn’t create the meeting', body: res.error, tone: 'danger' }); return }
    push({ title: v.mode === 'instant' ? 'Instant meeting ready' : 'Meeting scheduled', body: res.meeting.title, tone: 'success' })
    onCreated(res.meeting)
  }

  return (
    <Modal open={open} onClose={onClose} title="New meeting" subtitle="Simulated video sync. No camera or microphone is used."
      footer={<><button type="button" className="btn btn-outline-neutral" onClick={onClose}>Cancel</button><button type="submit" form="meeting-form" className="btn btn-primary">{v.mode === 'instant' ? 'Start meeting' : 'Schedule meeting'}</button></>}>
      <form id="meeting-form" onSubmit={submit} noValidate className="row g-3">
        <div className="col-12">
          <div className="ap-segmented" role="group" aria-label="Meeting type">
            <button type="button" className={`ap-segmented__btn ${v.mode === 'instant' ? 'is-active' : ''}`} aria-pressed={v.mode === 'instant'} onClick={() => set('mode', 'instant')}>Instant meeting</button>
            <button type="button" className={`ap-segmented__btn ${v.mode === 'scheduled' ? 'is-active' : ''}`} aria-pressed={v.mode === 'scheduled'} onClick={() => set('mode', 'scheduled')}>Schedule for later</button>
          </div>
        </div>
        <div className="col-12"><Field label="Meeting title" required error={errors.title}><input className="form-control" value={v.title} maxLength={TITLE_MAX + 20} placeholder="e.g. Sprint demo" onChange={(e) => set('title', e.target.value)} autoFocus /></Field></div>
        <div className="col-12"><Field label="Project" required error={errors.project_id}>
          <select className="form-select" value={v.project_id} onChange={(e) => { set('project_id', e.target.value); set('participant_ids', []) }}>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></Field></div>
        {v.mode === 'scheduled' && (
          <>
            <div className="col-sm-7"><Field label="Date and time" required error={errors.starts_at}><input type="datetime-local" className="form-control" value={v.starts_at} min={local(new Date())} onChange={(e) => set('starts_at', e.target.value)} /></Field></div>
            <div className="col-sm-5"><Field label="Length"><select className="form-select" value={v.duration_min} onChange={(e) => set('duration_min', e.target.value)}>{[15, 30, 45, 60, 90].map((n) => <option key={n} value={n}>{n} min</option>)}</select></Field></div>
          </>
        )}
        <div className="col-12"><Field label="Description" error={errors.description} hint={`${v.description.length}/${DESC_MAX}`}><textarea className="form-control" rows={2} value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="What is this meeting for?" /></Field></div>
        <div className="col-12">
          <div className="form-label fw-600 mb-1">Participants</div>
          {errors.participant_ids && <div className="invalid-feedback d-block mb-1">{errors.participant_ids}</div>}
          {people.length === 0 ? <div className="text-muted-2">No one else is on this project yet.</div> : (
            <div className="ap-meet__invite" role="group" aria-label="Invite participants">
              {people.map((u) => (
                <label key={u.id} className="ap-meet__invitee">
                  <input type="checkbox" className="form-check-input" checked={v.participant_ids.includes(u.id)} onChange={() => toggle(u.id)} />
                  <Avatar user={u} size={28} />
                  <span className="min-w-0 flex-grow-1"><span className="d-block fw-semibold text-truncate">{u.name}</span><span className="d-block text-muted-2 text-truncate" style={{ fontSize: '0.74rem' }}>{u.title}</span></span>
                  {me.role === ROLES.CLIENT ? <Pill tone="primary">Project Lead</Pill> : <RoleBadge role={u.role} />}
                </label>
              ))}
            </div>
          )}
          <div className="form-text">You are added as the organizer.</div>
        </div>
      </form>
    </Modal>
  )
}
