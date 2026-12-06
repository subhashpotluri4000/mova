import { PhasePill } from '../../features/portal/PortalBits'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, FolderKanban, CheckSquare } from 'lucide-react'
import { useVisibleProjects, useCurrentUser } from '../../store/selectors'
import { useTasksStore } from '../../store/tasksStore'
import { DropdownItem, DropdownHeading } from '../ui/Dropdown'
import { StatusBadge } from '../ui/Badges'

/** Searches only what the current role may see (client: visible tasks only). */
export default function GlobalSearch() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const inputRef = useRef(null)
  const navigate = useNavigate()
  const user = useCurrentUser()
  const projects = useVisibleProjects()
  const tasks = useTasksStore((s) => s.tasks)

  const results = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return { projects: [], tasks: [] }
    const ids = new Set(projects.map((p) => p.id))
    return {
      projects: projects.filter((p) => p.name.toLowerCase().includes(term)).slice(0, 4),
      tasks: tasks
        .filter((t) => ids.has(t.project_id) && (user.role !== 'CLIENT' || t.is_visible_to_client))
        .filter((t) => t.title.toLowerCase().includes(term) || t.key.toLowerCase().includes(term))
        .slice(0, 5),
    }
  }, [q, projects, tasks, user.role])

  useEffect(() => {
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
      if (e.key === 'Escape') { setOpen(false); inputRef.current?.blur() }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [])

  // Staff jump straight to the task on its board; clients open the deliverable in their portal.
  const go = (slug, key) => { navigate(!key ? `/projects/${slug}/overview` : user.role !== 'CLIENT' ? `/projects/${slug}/board?task=${key}` : `/portal/${slug}?task=${key}`); setOpen(false); setQ('') }
  const empty = q.trim() && !results.projects.length && !results.tasks.length

  return (
    <div className="ap-search" ref={ref}>
      <Search size={16} className="ap-search__icon" />
      <input ref={inputRef} className="form-control ap-search__input" placeholder="Search projects and tasks…" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} aria-label="Search" />
      <span className="ap-search__kbd ap-hide-mobile"><kbd className="ap-kbd">⌘K</kbd></span>
      {open && q.trim() && (
        <div className="ap-search__panel">
          {results.projects.length > 0 && <DropdownHeading>Projects</DropdownHeading>}
          {results.projects.map((p) => (
            <DropdownItem key={p.id} icon={FolderKanban} onClick={() => go(p.slug)}>{p.name}</DropdownItem>
          ))}
          {results.tasks.length > 0 && <DropdownHeading>Tasks</DropdownHeading>}
          {results.tasks.map((t) => (
            <DropdownItem key={t.id} icon={CheckSquare} onClick={() => go(projects.find((p) => p.id === t.project_id).slug, t.key)}>
              <span className="text-faint me-2 tabular">{t.key}</span>{t.title}
              <span className="ms-2">{user.role === 'CLIENT' ? <PhasePill status={t.status} /> : <StatusBadge status={t.status} />}</span>
            </DropdownItem>
          ))}
          {empty && <div className="p-3 text-center text-muted-2">No matches in the projects you can access.</div>}
        </div>
      )}
    </div>
  )
}
