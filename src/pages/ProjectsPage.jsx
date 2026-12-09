import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Search, FolderKanban, SearchX, Archive } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import { EmptyState, Tabs } from '../components/ui/Feedback'
import { ConfirmModal } from '../components/ui/Modal'
import { Can } from '../components/guards/guards'
import ProjectCard from '../features/projects/ProjectCard'
import ProjectFormModal from '../features/projects/ProjectFormModal'
import { useCurrentUser, useVisibleProjects, useVisibleTasks } from '../store/selectors'
import { useProjectsStore } from '../store/projectsStore'
import { useUiStore } from '../store/uiStore'
import { ACTIONS, can } from '../lib/permissions'
import { projectProgress } from '../lib/metrics'

const norm = (s) => (s ?? '').toLowerCase()

/**
 * Project listing. Admin sees every project; Developers and Clients only the
 * ones they were added to (useVisibleProjects enforces that). Filters live in
 * the URL (?q=&type=&status=&sort=) so views can be bookmarked and survive reloads.
 */
export default function ProjectsPage() {
  const user = useCurrentUser()
  const isAdmin = can(user.role, ACTIONS.PROVISION_PROJECTS)
  const pool = useVisibleProjects()
  const tasks = useVisibleTasks()
  const setProjectStatus = useProjectsStore((s) => s.setProjectStatus)
  const push = useUiStore((s) => s.pushToast)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const q = params.get('q') ?? ''
  const type = params.get('type') ?? 'ALL'
  const status = params.get('status') ?? 'ACTIVE'
  const sort = params.get('sort') ?? 'recent'
  // Functional update: always builds on the latest URL, never on a stale render
  const setParam = (patch) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        Object.entries(patch).forEach(([k, v]) => (v === '' || (k === 'type' && v === 'ALL') || (k === 'status' && v === 'ACTIVE') || (k === 'sort' && v === 'recent') ? next.delete(k) : next.set(k, v)))
        return next
      },
      { replace: true },
    )
  const clearFilters = () => setParams({}, { replace: true })

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [archiving, setArchiving] = useState(null)
  const [highlightId, setHighlightId] = useState(null)

  // Search + type narrow the pool; status is applied after so the tabs can show counts
  const matched = useMemo(
    () => pool.filter((p) => (type === 'ALL' || p.type === type) && [p.name, p.description, p.client, p.key].some((f) => norm(f).includes(norm(q.trim())))),
    [pool, type, q],
  )
  const counts = { ACTIVE: matched.filter((p) => p.status === 'ACTIVE').length, ARCHIVED: matched.filter((p) => p.status === 'ARCHIVED').length, ALL: matched.length }
  const list = useMemo(() => {
    const rows = status === 'ALL' ? matched : matched.filter((p) => p.status === status)
    const by = {
      recent: (a, b) => new Date(b.created_at) - new Date(a.created_at),
      name: (a, b) => a.name.localeCompare(b.name),
      progress: (a, b) => projectProgress(tasks, b.id).pct - projectProgress(tasks, a.id).pct,
    }
    return [...rows].sort(by[sort] ?? by.recent)
  }, [matched, status, sort, tasks])

  // After creating a project: show it (reset filters that would hide it), flash it, scroll to it
  const onSaved = (project) => {
    if (!project || editing) return
    setParams(project.status === 'ARCHIVED' ? { status: 'ARCHIVED' } : {}, { replace: true })
    setHighlightId(project.id)
  }
  useEffect(() => {
    if (!highlightId) return
    const t1 = setTimeout(() => document.getElementById(`project-card-${highlightId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
    const t2 = setTimeout(() => setHighlightId(null), 2600)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [highlightId])

  const confirmArchive = async () => {
    const r = await setProjectStatus(archiving.id, 'ARCHIVED')
    if (r.ok) push({ title: 'Project archived', body: `${archiving.name} was moved to Archived. Nothing was deleted.`, tone: 'info' })
    else push({ title: 'Couldn’t archive the project', body: r.error, tone: 'danger' })
    setArchiving(null)
  }
  const restore = async (p) => {
    const r = await setProjectStatus(p.id, 'ACTIVE')
    if (r.ok) push({ title: 'Project restored', body: `${p.name} is active again.`, tone: 'success' })
    else push({ title: 'Couldn’t restore the project', body: r.error, tone: 'danger' })
  }

  const filtersActive = q.trim() || type !== 'ALL'
  const activeTotal = pool.filter((p) => p.status === 'ACTIVE').length
  const archivedTotal = pool.length - activeTotal

  return (
    <>
      <PageHeader
        title="Projects"
        subtitle={isAdmin ? `${activeTotal} active · ${archivedTotal} archived across the workspace.` : `${pool.length} project${pool.length === 1 ? '' : 's'} you’ve been added to.`}
        actions={
          <Can action={ACTIONS.PROVISION_PROJECTS}>
            <button className="btn btn-primary d-inline-flex align-items-center gap-2" onClick={() => { setEditing(null); setFormOpen(true) }}><Plus size={17} /> New project</button>
          </Can>
        }
      />

      {pool.length > 0 && (
        <>
          <div className="ap-filters">
            <div className="ap-filters__search">
              <Search size={16} />
              <input className="form-control" placeholder="Search by name, client or description…" value={q} onChange={(e) => setParam({ q: e.target.value })} aria-label="Search projects" />
            </div>
            <select className="form-select" value={type} onChange={(e) => setParam({ type: e.target.value })} aria-label="Filter by project type">
              <option value="ALL">All types</option>
              <option value="CLIENT_WORK">Client Work</option>
              <option value="INTERNAL_SAAS">Internal SaaS</option>
            </select>
            <select className="form-select ms-md-auto" value={sort} onChange={(e) => setParam({ sort: e.target.value })} aria-label="Sort projects">
              <option value="recent">Recently created</option>
              <option value="name">Name A–Z</option>
              <option value="progress">Most complete</option>
            </select>
          </div>
          <div className="mb-3">
            <Tabs
              value={status}
              onChange={(v) => setParam({ status: v })}
              tabs={[
                { value: 'ACTIVE', label: 'Active', count: counts.ACTIVE },
                { value: 'ARCHIVED', label: 'Archived', count: counts.ARCHIVED },
                { value: 'ALL', label: 'All', count: counts.ALL },
              ]}
            />
          </div>
        </>
      )}

      {pool.length === 0 ? (
        <div className="ap-card">
          <EmptyState
            icon={FolderKanban}
            title={isAdmin ? 'No projects yet' : 'You haven’t been added to a project yet'}
            description={isAdmin ? 'Create your first project to start planning work with a team and a client.' : 'When an admin adds you to a project, it will show up here.'}
            action={isAdmin && <button className="btn btn-primary" onClick={() => { setEditing(null); setFormOpen(true) }}>Create a project</button>}
          />
        </div>
      ) : list.length === 0 ? (
        <div className="ap-card">
          {filtersActive ? (
            <EmptyState icon={SearchX} title="No projects match your filters" description="Try a different search term, or clear the filters to see everything." action={<button className="btn btn-outline-neutral" onClick={clearFilters}>Clear filters</button>} />
          ) : status === 'ARCHIVED' ? (
            <EmptyState icon={Archive} title="No archived projects" description="Archived projects keep all of their data and can be restored at any time." action={<button className="btn btn-outline-neutral" onClick={() => setParam({ status: 'ACTIVE' })}>View active projects</button>} />
          ) : (
            <EmptyState icon={FolderKanban} title="No active projects" description="Everything here is archived. Switch to the Archived tab to restore a project." action={<button className="btn btn-outline-neutral" onClick={() => setParam({ status: 'ARCHIVED' })}>View archived</button>} />
          )}
        </div>
      ) : (
        <div className="row g-3">
          {list.map((p) => (
            <div key={p.id} className="col-12 col-lg-6 col-xxl-4">
              <ProjectCard
                project={p}
                tasks={tasks}
                isAdmin={isAdmin}
                highlight={highlightId === p.id}
                onEdit={(proj) => { setEditing(proj); setFormOpen(true) }}
                onArchive={setArchiving}
                onRestore={restore}
                onOpenMembers={(proj) => navigate(`/projects/${proj.slug}/members`)}
              />
            </div>
          ))}
        </div>
      )}

      {isAdmin && (
        <>
          <ProjectFormModal open={formOpen} onClose={() => setFormOpen(false)} project={editing} onSaved={onSaved} />
          <ConfirmModal open={!!archiving} onClose={() => setArchiving(null)} onConfirm={confirmArchive} title={`Archive ${archiving?.name ?? 'project'}?`} confirmLabel="Archive project" tone="danger">
            It will be removed from the project switcher, sidebar and active counts. All tasks, members and history are kept, and you can restore it at any time.
          </ConfirmModal>
        </>
      )}
    </>
  )
}
