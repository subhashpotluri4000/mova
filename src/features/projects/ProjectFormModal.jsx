import { useEffect, useMemo, useState } from 'react'
import { Boxes } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import Field from '../../components/ui/Field'
import Avatar from '../../components/ui/Avatar'
import { RoleBadge } from '../../components/ui/Badges'
import { useProjectsStore } from '../../store/projectsStore'
import { useUiStore } from '../../store/uiStore'
import { useCurrentUser } from '../../store/selectors'
import { clientCompanies, isEligibleMember, norm } from '../../lib/projectRules'
import { ROLES } from '../../lib/permissions'

const EMPTY = { name: '', description: '', type: 'CLIENT_WORK', client: '', status: 'ACTIVE' }

/**
 * Create (no `project`) or edit (with `project`) form. Admin-only — the caller
 * wraps it in <Can/> and the store re-checks the permission on submit.
 * Project type is fixed after creation: changing it could strand members.
 */
export default function ProjectFormModal({ open, onClose, project = null, onSaved }) {
  const isEdit = !!project
  const users = useProjectsStore((s) => s.users)
  const members = useProjectsStore((s) => s.members)
  const createProject = useProjectsStore((s) => s.createProject)
  const updateProject = useProjectsStore((s) => s.updateProject)
  const setProjectStatus = useProjectsStore((s) => s.setProjectStatus)
  const push = useUiStore((s) => s.pushToast)
  const me = useCurrentUser()

  const [values, setValues] = useState(EMPTY)
  const [memberIds, setMemberIds] = useState([])
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setValues(project ? { name: project.name, description: project.description, type: project.type, client: project.client ?? '', status: project.status } : EMPTY)
    setMemberIds([])
    setErrors({})
  }, [open, project])

  const set = (k) => (e) => { setValues((v) => ({ ...v, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined })) }
  const companies = useMemo(() => clientCompanies(users), [users])

  // People who could join this (draft) project, grouped by role
  const eligible = useMemo(
    () => users.filter((u) => u.id !== me.id && isEligibleMember(u, values)),
    [users, me.id, values],
  )
  const hasClientMembers = isEdit && members.some((m) => m.project_id === project.id && users.find((u) => u.id === m.user_id)?.role === ROLES.CLIENT)
  const clientMatches = users.filter((u) => u.role === ROLES.CLIENT && norm(u.company) === norm(values.client)).length

  const toggle = (id) => setMemberIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      if (isEdit) {
        const res = await updateProject(project.id, { name: values.name, description: values.description, client: values.client })
        if (!res.ok) return setErrors(res.errors ?? { _form: res.error })
        if (values.status !== project.status) {
          const st = await setProjectStatus(project.id, values.status)
          if (!st.ok) return setErrors({ _form: st.error })
        }
        push({ title: 'Project updated', body: values.name.trim(), tone: 'success' })
        onSaved?.(project)
      } else {
        const res = await createProject({ ...values, memberIds: memberIds.filter((id) => eligible.some((u) => u.id === id)) })
        if (!res.ok) return setErrors(res.errors ?? { _form: res.error })
        push({ title: 'Project created', body: `${res.project.name} is ready — it’s now in the project list and switcher.`, tone: 'success' })
        onSaved?.(res.project)
      }
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const groups = [
    { label: 'Admins', list: eligible.filter((u) => u.role === ROLES.ADMIN) },
    { label: 'Developers', list: eligible.filter((u) => u.role === ROLES.DEV) },
    { label: 'Clients', list: eligible.filter((u) => u.role === ROLES.CLIENT) },
  ].filter((g) => g.list.length)

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Edit project' : 'Create project'}
      subtitle={isEdit ? 'Update the details of this workspace.' : 'Each project is its own isolated workspace with its own team and channels.'}
      footer={
        <>
          <button type="button" className="btn btn-outline-neutral" onClick={onClose}>Cancel</button>
          <button type="submit" form="project-form" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create project'}</button>
        </>
      }
    >
      <form id="project-form" onSubmit={submit} noValidate className="row g-3">
        {errors._form && <div className="col-12"><div className="alert alert-danger py-2 mb-0">{errors._form}</div></div>}

        <Field className="col-12" label="Project name" required error={errors.name}>
          <input className="form-control" value={values.name} onChange={set('name')} placeholder="e.g. Orbit Booking Platform" maxLength={70} autoFocus />
        </Field>

        <Field className="col-12" label="Description" required error={errors.description} hint={`${values.description.length}/240`}>
          <textarea className="form-control" rows={3} value={values.description} onChange={set('description')} placeholder="What is this project about?" />
        </Field>

        <Field className="col-12 col-md-6" label="Project type" required error={errors.type} hint={isEdit ? 'The type can’t be changed after creation.' : undefined}>
          <select className="form-select" value={values.type} onChange={set('type')} disabled={isEdit}>
            <option value="CLIENT_WORK">Client Work</option>
            <option value="INTERNAL_SAAS">Internal SaaS</option>
          </select>
        </Field>

        <Field className="col-12 col-md-6" label="Status" required error={errors.status}>
          <select className="form-select" value={values.status} onChange={set('status')}>
            <option value="ACTIVE">Active</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </Field>

        {values.type === 'CLIENT_WORK' ? (
          <div className="col-12">
            <Field
              label="Client"
              required
              error={errors.client}
              hint={hasClientMembers ? 'This project has client members — remove them before changing the client.' : 'Pick an existing client or type a new company name.'}
            >
              <input className="form-control" list="client-options" value={values.client} onChange={set('client')} placeholder="Client company" disabled={hasClientMembers} />
            </Field>
            <datalist id="client-options">{companies.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
        ) : (
          <div className="col-12"><div className="ap-pill ap-pill--violet"><Boxes size={12} /> Internal SaaS project — no client</div></div>
        )}

        {!isEdit && (
          <div className="col-12">
            <label className="form-label fw-600 mb-1">Initial members</label>
            <div className="form-text mb-2">
              You’re added automatically.{' '}
              {values.type === 'CLIENT_WORK'
                ? clientMatches
                  ? 'Client contacts appear only for the selected client.'
                  : 'No client users are registered for this company yet.'
                : 'Client users can’t join internal projects.'}
            </div>
            <div className="ap-scroll-box">
              <label className="ap-check-row is-disabled">
                <input type="checkbox" className="form-check-input m-0" checked disabled readOnly />
                <span className="ap-person"><Avatar user={me} size={30} /><span className="ap-person__meta"><span className="fw-600 d-block" style={{ color: 'var(--ap-text)' }}>{me.name} (you)</span><span className="text-muted-2" style={{ fontSize: '0.78rem' }}>{me.title}</span></span></span>
                <span className="ms-auto"><RoleBadge role={me.role} /></span>
              </label>
              {groups.map((g) => (
                <div key={g.label}>
                  <div className="ap-group-label">{g.label}</div>
                  {g.list.map((u) => (
                    <label key={u.id} className="ap-check-row">
                      <input type="checkbox" className="form-check-input m-0" checked={memberIds.includes(u.id)} onChange={() => toggle(u.id)} />
                      <span className="ap-person"><Avatar user={u} size={30} /><span className="ap-person__meta"><span className="fw-600 d-block ap-truncate" style={{ color: 'var(--ap-text)' }}>{u.name}</span><span className="text-muted-2 ap-truncate d-block" style={{ fontSize: '0.78rem' }}>{u.company ?? u.title}</span></span></span>
                      <span className="ms-auto"><RoleBadge role={u.role} /></span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
            <div className="form-text">{memberIds.filter((id) => eligible.some((u) => u.id === id)).length + 1} selected</div>
          </div>
        )}
      </form>
    </Modal>
  )
}
