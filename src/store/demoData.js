// "Reset demo data": throw away the browser's saved copy and put the original mock dataset back.
// (Sign-in and sidebar preferences are left alone.)
import { PROJECTS, PROJECT_MEMBERS } from '../mock/projects'
import { ACTIVITY } from '../mock/activity'
import { TASKS, SPRINTS, TIME_LOGS } from '../mock/tasks'
import { clearAllSaved } from '../lib/demoStorage'
import { useProjectsStore } from './projectsStore'
import { useTasksStore } from './tasksStore'
import { useUiStore } from './uiStore'
import { useNotificationsStore } from './notificationsStore'
import { NOTIFICATIONS } from '../mock/activity'
import { resetChat } from './chatStore'
import { resetMeetings } from './meetingsStore'

export function resetDemoData() {
  clearAllSaved()
  useProjectsStore.setState({ projects: PROJECTS, members: PROJECT_MEMBERS })
  useTasksStore.setState({ activity: ACTIVITY, tasks: TASKS, sprints: SPRINTS, timeLogs: TIME_LOGS, counters: {} })
  useNotificationsStore.setState({ items: NOTIFICATIONS })
  resetChat()
  resetMeetings()
  useUiStore.getState().setActiveProject('all')
  clearAllSaved() // the setState calls above re-saved the defaults; leave storage empty so a fresh start loads the mock data
}
