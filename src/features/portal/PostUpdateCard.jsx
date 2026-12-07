import { useState } from 'react'
import { Megaphone } from 'lucide-react'
import Card from '../../components/ui/Card'
import Field from '../../components/ui/Field'
import { useTasksStore } from '../../store/tasksStore'
import { useUiStore } from '../../store/uiStore'
import { UPDATE_MAX } from '../../lib/clientPortal'

/** Staff post a short update that appears in the client's activity feed (Admin and Developer only; the store re-checks). */
export default function PostUpdateCard({ project }) {
  const postProjectUpdate = useTasksStore((s) => s.postProjectUpdate)
  const push = useUiStore((s) => s.pushToast)
  const [text, setText] = useState('')
  const [error, setError] = useState(null)
  if (project.type !== 'CLIENT_WORK' || project.status !== 'ACTIVE') return null

  const submit = async (e) => {
    e.preventDefault()
    const r = await postProjectUpdate(project.id, text)
    if (!r.ok) {
      if (r.errors?.text) return setError(r.errors.text)
      return push({ title: 'Couldn’t post the update', body: r.error, tone: 'danger' })
    }
    setText(''); setError(null)
    push({ title: 'Update posted', body: `${project.client ?? 'The client'} will see it in their activity feed.`, tone: 'success' })
  }

  return (
    <Card title="Update the client" subtitle="Shown in the client’s activity feed">
      <form onSubmit={submit} noValidate aria-label="Post client update">
        <Field label="Short update" error={error}>
          <textarea className="form-control" rows={2} maxLength={UPDATE_MAX} value={text} placeholder="e.g. Checkout preview is live on staging." onChange={(e) => { setText(e.target.value); if (error) setError(null) }} />
        </Field>
        <button type="submit" className="btn btn-primary btn-sm mt-2 d-inline-flex align-items-center gap-2"><Megaphone size={14} /> Post update</button>
      </form>
    </Card>
  )
}
