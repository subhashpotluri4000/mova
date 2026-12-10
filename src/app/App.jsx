import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import AppShell from '../components/layout/AppShell'
import { RequireAuth, RequireAccess } from '../components/guards/guards'
import { ACTIONS } from '../lib/permissions'
import { MODULES } from '../pages/moduleInfo'
import LoginPage from '../pages/LoginPage'
import DashboardPage from '../pages/DashboardPage'
import ModulePage from '../pages/ModulePage'
import ProjectSectionPage from '../pages/ProjectSectionPage'
import ProjectsPage from '../pages/ProjectsPage'
import MyTasksPage from '../pages/MyTasksPage'
import BacklogPage from '../pages/BacklogPage'
import TimeReportsPage from '../pages/TimeReportsPage'
import MembersDirectoryPage from '../pages/MembersDirectoryPage'
import ActivityPage from '../pages/ActivityPage'
import ChatPage from '../features/chat/ChatPage'
import MeetingsPage from '../features/meetings/MeetingsPage'
import MeetingLobby from '../features/meetings/MeetingLobby'
import MeetingRoom from '../features/meetings/MeetingRoom'
import SettingsPage from '../pages/SettingsPage'
import ForbiddenPage from '../pages/ForbiddenPage'
import NotFoundPage from '../pages/NotFoundPage'

const Module = ({ id }) => <ModulePage info={MODULES[id]} />

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<RequireAuth><AppShell /></RequireAuth>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />

          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:slug" element={<ProjectSectionPage />} />
          <Route path="/projects/:slug/:section" element={<ProjectSectionPage />} />
          <Route path="/portal/:slug" element={<ProjectSectionPage portal />} />

          <Route path="/my-tasks" element={<RequireAccess action={ACTIONS.MANAGE_TASKS}><MyTasksPage /></RequireAccess>} />
          <Route path="/backlog" element={<RequireAccess action={ACTIONS.MANAGE_TASKS}><BacklogPage /></RequireAccess>} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/chat/:convId" element={<ChatPage />} />
          <Route path="/meetings" element={<RequireAccess action={ACTIONS.VIDEO_JOIN}><MeetingsPage /></RequireAccess>} />
          <Route path="/meetings/:id" element={<RequireAccess action={ACTIONS.VIDEO_JOIN}><MeetingLobby /></RequireAccess>} />
          <Route path="/meetings/:id/room" element={<RequireAccess action={ACTIONS.VIDEO_JOIN}><MeetingRoom /></RequireAccess>} />
          <Route path="/reports/time" element={<RequireAccess action={ACTIONS.VIEW_BILLABLE_REPORTS}><TimeReportsPage /></RequireAccess>} />
          <Route path="/activity" element={<RequireAccess action={ACTIONS.PROVISION_PROJECTS}><ActivityPage /></RequireAccess>} />
          <Route path="/members" element={<RequireAccess action={ACTIONS.PROVISION_PROJECTS}><MembersDirectoryPage /></RequireAccess>} />

          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/403" element={<ForbiddenPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
