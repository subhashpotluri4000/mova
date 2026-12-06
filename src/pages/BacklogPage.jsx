import PageHeader from '../components/ui/PageHeader'
import BacklogView from '../features/tasks/BacklogView'

/** Workspace-wide backlog across every active project you can open (filter by project, priority, type, assignee). */
export default function BacklogPage() {
  return (
    <>
      <PageHeader title="Backlog" subtitle="Everything waiting to be planned, across your active projects." />
      <BacklogView />
    </>
  )
}
