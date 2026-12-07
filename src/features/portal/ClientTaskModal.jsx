import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, FolderKanban, CheckCircle2, MessageSquareWarning, Send, FileCheck2, History } from 'lucide-react'
import Modal, { ConfirmModal } from '../../components/ui/Modal'
import Field from '../../components/ui/Field'
import { EmptyState } from '../../components/ui/Feedback'
import { PhasePill, AttachmentList, ClientFeed } from './PortalBits'
import { DueChip } from '../tasks/TaskBits'
import { useTasksStore } from '../../store/tasksStore'
import { useProjectsStore } from '../../store/projectsStore'
import { useUiStore } from '../../store/uiStore'
import { useCan, useCurrentUser } from '../../store/selectors'
import { ACTIONS } from '../../lib/permissions'
import { CLIENT_PHASE_HELP, toClientPhase } from '../../lib/constants'
import { canDecide, phaseMeta, statusTarget, validateFeedback, FEEDBACK_MAX } from '../../lib/clientPortal'
import { timeAgo, shortDate } from '../../lib/format'

const Fact = ({ icon: Icon, label, children }) => (
  <div className="ap-fact"><dt><Icon size={13} /> {label}</dt><dd>{children}</dd></div>
)

/**
 * What a client may read about ONE deliverable: title, client-facing description, status in plain words,
 * due date, client-safe updates and their own feedback history. No tags, priorities, assignees, internal
 * description, comments, time logs or internal history.
 */
export function ClientTaskModal({ task, project, onClose }) {
  const push = useUiStore((s) => s.pushToast)
  const approveTask = useTasksStore((s) => s.approveTask)
  const requestChanges = useTasksStore((s) => s.requestChanges)
  const allActivity = useTasksStore((s) => s.activity)
  const members = useProjectsStore((s) => s.members)
  const users = useProjectsStore((s) => s.users)
  const me = useCurrentUser()
  const mayDecide = useCan(ACTIONS.SUBMIT_UAT_DECISION)
  const [confirming, setConfirming] = useState(false)
  const [changing, setChanging] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [fbError, setFbError] = useState(null)

  const phase = phaseMeta(task.status)
  const inReview = canDecide(task, project)
  const entries = useMemo(() => allActivity.filter((a) => a.visible_to_client && a.task_key === task.key && a.project_id === task.project_id), [allActivity, task.key, task.project_id])
  const decisions = entries.filter((a) => a.kind === 'CHANGES_REQUESTED' || a.kind === 'APPROVED')
  const updates = entries.filter((a) => a.kind !== 'CHANGES_REQUESTED' && a.kind !== 'APPROVED')
  const submitted = inReview ? entries.find((a) => statusTarget(a) === 'UAT') : null
  const lead = users.find((u) => u.id === members.find((m) => m.project_id === project.id && m.is_project_lead)?.user_id)

  const approve = async () => {
    const r = await approveTask(task.id)
    setConfirming(false)
    if (!r.ok) return push({ title: 'Couldn’t approve this deliverable', body: r.error, tone: 'danger' })
    push({ title: 'Deliverable approved', body: `“${task.title}” is now approved. Thank you!`, tone: 'success' })
  }
  const submitChanges = async (e) => {
    e.preventDefault()
    const err = validateFeedback(feedback)
    if (err) return setFbError(err)
    const r = await requestChanges(task.id, feedback)
    if (!r.ok) {
      if (r.errors?.feedback) return setFbError(r.errors.feedback)
      return push({ title: 'Couldn’t send your feedback', body: r.error, tone: 'danger' })
    }
    setChanging(false); setFeedback(''); setFbError(null)
    push({ title: 'Changes requested', body: `We’ve sent your feedback on “${task.title}” to the team. It’s back in progress.`, tone: 'success' })
  }

  return (
    <>
      <Modal open onClose={onClose} title={task.title} subtitle={`${project.name} · ${task.key}`} size="lg">
        <div className="d-flex flex-column gap-4" data-testid="client-task">
          <dl className="ap-facts mb-0">
            <Fact icon={FileCheck2} label="Status"><PhasePill status={task.status} /></Fact>
            <Fact icon={FolderKanban} label="Project">{project.name}</Fact>
            <Fact icon={CalendarDays} label="Due">{task.due_date && phase.value !== 'APPROVED' ? <DueChip task={task} /> : <span className="text-muted-2">{phase.value === 'APPROVED' && task.approved_at ? `Approved ${shortDate(task.approved_at)}` : 'No due date'}</span>}</Fact>
          </dl>

          <section>
            <h3 className="ap-sec-title">About this deliverable</h3>
            <p className="mb-0" style={{ color: 'var(--ap-text-2)', whiteSpace: 'pre-wrap' }}>{task.client_description || 'More details will be shared here as the work progresses.'}</p>
            <AttachmentList items={task.client_attachments} />
          </section>

          {inReview ? (
            <section className="ap-review" data-testid="review-panel">
              <h3 className="ap-sec-title mb-1">Ready for your review</h3>
              <p className="text-muted-2 mb-3">
                Submitted for review {timeAgo(submitted?.at ?? task.updated_at)}{lead ? <> by your Project Lead, {lead.name.split(' ')[0]}</> : <> by the project team</>}. Please check it and let us know.
              </p>
              {mayDecide ? (
                <div className="d-flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary d-inline-flex align-items-center gap-2" onClick={() => setConfirming(true)}><CheckCircle2 size={16} /> Approve</button>
                  <button type="button" className="btn btn-outline-neutral d-inline-flex align-items-center gap-2" onClick={() => { setFbError(null); setChanging(true) }}><MessageSquareWarning size={16} /> Request changes</button>
                </div>
              ) : <div className="text-muted-2">Only the client can approve or request changes.</div>}
            </section>
          ) : (
            <p className="text-muted-2 mb-0" data-testid="phase-help"><b>{phase.label}:</b> {CLIENT_PHASE_HELP[phase.value]}</p>
          )}

          <section>
            <h3 className="ap-sec-title d-flex align-items-center gap-2"><MessageSquareWarning size={15} /> Feedback history</h3>
            {decisions.length === 0 ? <div className="text-muted-2" data-testid="no-feedback">No feedback yet.</div> : <div data-testid="feedback-history"><ClientFeed activity={decisions} limit={20} /></div>}
          </section>

          <section>
            <h3 className="ap-sec-title d-flex align-items-center gap-2"><History size={15} /> Updates</h3>
            {updates.length === 0 ? <EmptyState title="No updates yet" description="We’ll post progress on this deliverable here." /> : <ClientFeed activity={updates} limit={20} />}
          </section>
        </div>
      </Modal>

      <ConfirmModal open={confirming} onClose={() => setConfirming(false)} onConfirm={approve} title="Approve this deliverable?" confirmLabel="Yes, approve">
        You’re approving <b>“{task.title}”</b>. It will be marked as <b>Approved</b> and the team will treat it as finished.
      </ConfirmModal>

      <Modal
        open={changing}
        onClose={() => setChanging(false)}
        title="Request changes"
        subtitle={`Tell the team what to change on “${task.title}”.`}
        footer={<>
          <button type="button" className="btn btn-outline-neutral" onClick={() => setChanging(false)}>Cancel</button>
          <button type="submit" form="client-feedback-form" className="btn btn-primary d-inline-flex align-items-center gap-2"><Send size={15} /> Send feedback</button>
        </>}
      >
        <form id="client-feedback-form" onSubmit={submitChanges} noValidate aria-label="Request changes">
          <Field label="Your feedback" required error={fbError} hint="Be as specific as you can. The team will see this note.">
            <textarea className="form-control" rows={5} maxLength={FEEDBACK_MAX} value={feedback} autoFocus placeholder="e.g. The delivery step is confusing. Can we show the shipping cost earlier?" onChange={(e) => { setFeedback(e.target.value); if (fbError) setFbError(null) }} />
          </Field>
        </form>
      </Modal>
    </>
  )
}

/**
 * Opens the deliverable named in `?task=KEY` on the portal page. It only looks at CLIENT-VISIBLE tasks of THIS project, so
 * a hidden task, a task from another project and a made-up key all give the same neutral message.
 */
export function ClientTaskHost({ project, tasks }) {
  const [params, setParams] = useSearchParams()
  const key = params.get('task')
  if (!key) return null
  const close = () => setParams((prev) => { const n = new URLSearchParams(prev); n.delete('task'); return n }, { replace: true })
  const task = tasks.find((t) => t.key === key && t.project_id === project.id && t.is_visible_to_client)
  if (!task) {
    return (
      <Modal open onClose={close} title="Deliverable not available" footer={<button className="btn btn-primary" onClick={close}>OK</button>}>
        <p className="mb-0 text-muted-2" data-testid="deliverable-missing">We couldn’t find that deliverable in this project. It may have been moved or isn’t shared with you.</p>
      </Modal>
    )
  }
  return <ClientTaskModal key={task.id} task={task} project={project} onClose={close} />
}

export const phaseOf = (task) => toClientPhase(task.status)
