import { ChevronsUpDown, Layers, Check } from 'lucide-react'
import { useUiStore } from '../../store/uiStore'
import { useActiveProjects } from '../../store/selectors'
import { Dropdown, DropdownItem, DropdownHeading, DropdownSeparator } from '../ui/Dropdown'
import { projectTypeMeta } from '../../lib/constants'

export default function ProjectSwitcher() {
  const projects = useActiveProjects() // archived projects never appear here
  const activeId = useUiStore((s) => s.activeProjectId)
  const setActive = useUiStore((s) => s.setActiveProject)
  const active = projects.find((p) => p.id === activeId)

  return (
    <Dropdown
      align="start"
      panelStyle={{ minWidth: 280 }}
      trigger={() => (
        <button className="btn btn-outline-neutral d-flex align-items-center gap-2" style={{ height: 40, maxWidth: 240 }} aria-label="Switch project">
          {active ? <span className="ap-nav-item__dot" style={{ background: active.color, margin: 0 }} /> : <Layers size={16} />}
          <span className="ap-truncate fw-600" style={{ color: 'var(--ap-text)' }}>{active ? active.name : 'All projects'}</span>
          <ChevronsUpDown size={14} className="text-faint flex-shrink-0" />
        </button>
      )}
    >
      {(close) => (
        <>
          <DropdownHeading>Workspace scope</DropdownHeading>
          <DropdownItem icon={Layers} active={!active} onClick={() => { setActive('all'); close() }}>All projects</DropdownItem>
          <DropdownSeparator />
          <DropdownHeading>Active projects you can access</DropdownHeading>
          {projects.map((p) => (
            <DropdownItem key={p.id} active={active?.id === p.id} onClick={() => { setActive(p.id); close() }}>
              <span className="d-flex align-items-center gap-2">
                <span className="ap-nav-item__dot" style={{ background: p.color, margin: 0 }} />
                <span className="ap-truncate">{p.name}</span>
              </span>
              <span className="text-faint" style={{ fontSize: '0.7rem' }}>{projectTypeMeta(p.type).label}</span>
              {active?.id === p.id && <Check size={14} />}
            </DropdownItem>
          ))}
        </>
      )}
    </Dropdown>
  )
}
