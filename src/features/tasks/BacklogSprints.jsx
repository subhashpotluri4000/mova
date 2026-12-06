import { useSearchParams } from 'react-router-dom'
import { Tabs } from '../../components/ui/Feedback'
import BacklogView from './BacklogView'
import SprintsView from './SprintsView'
import { ProjectCrumbs } from '../projects/ProjectHeader'
import ProjectHeader from '../projects/ProjectHeader'
import { useVisibleSprints, useVisibleTasks } from '../../store/selectors'

/** The "Backlog & Sprints" project tab: two views, switched with ?view=backlog|sprints. */
export default function BacklogSprints({ project }) {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'sprints' ? 'sprints' : 'backlog'
  const sprints = useVisibleSprints().filter((s) => s.project_id === project.id)
  const backlog = useVisibleTasks().filter((t) => t.project_id === project.id && t.status === 'BACKLOG')
  const setView = (v) => setParams((prev) => { const n = new URLSearchParams(prev); n.set('view', v); n.delete('task'); return n }, { replace: true })
  return (
    <>
      <ProjectCrumbs project={project} label="Backlog & Sprints" />
      <ProjectHeader project={project} />
      <div className="mb-3">
        <Tabs value={view} onChange={setView} tabs={[{ value: 'backlog', label: 'Backlog', count: backlog.length }, { value: 'sprints', label: 'Sprints', count: sprints.length }]} />
      </div>
      {view === 'backlog' ? <BacklogView project={project} /> : <SprintsView project={project} />}
    </>
  )
}
