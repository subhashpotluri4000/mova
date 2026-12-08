import { useMemo, useState } from 'react'
import { Bell, FileCheck2, MessageSquare, ListChecks, Video, PartyPopper, CheckCheck, BellOff } from 'lucide-react'
import { useNotificationsStore } from '../../store/notificationsStore'
import { useCurrentUser, useVisibleProjects } from '../../store/selectors'
import { Dropdown } from '../ui/Dropdown'
import { Tabs, EmptyState } from '../ui/Feedback'
import { timeAgo } from '../../lib/format'

const ICONS = { UAT: FileCheck2, CHAT: MessageSquare, TASK: ListChecks, MEETING: Video, APPROVAL: PartyPopper }

export default function NotificationsMenu() {
  const user = useCurrentUser()
  const projects = useVisibleProjects()
  const items = useNotificationsStore((s) => s.items)
  const markRead = useNotificationsStore((s) => s.markRead)
  const markAllRead = useNotificationsStore((s) => s.markAllRead)
  const [tab, setTab] = useState('all')

  // Only notifications for this role, in projects this user may access
  const mine = useMemo(() => {
    const ids = new Set(projects.map((p) => p.id))
    return items.filter((n) => (n.audience ? n.audience.includes(user.role) : true) && (!n.project_id || ids.has(n.project_id))).sort((a, b) => new Date(b.at) - new Date(a.at))
  }, [items, user.role, projects])
  const unread = mine.filter((n) => !n.read)
  const shown = tab === 'unread' ? unread : mine

  return (
    <Dropdown
      panelStyle={{ width: 380, maxWidth: 'calc(100vw - 2rem)', padding: 0 }}
      trigger={() => (
        <button className="ap-icon-btn" aria-label={`Notifications${unread.length ? `, ${unread.length} unread` : ''}`}>
          <Bell size={19} />
          {unread.length > 0 && <span className="ap-icon-btn__badge">{unread.length}</span>}
        </button>
      )}
    >
      {() => (
        <div>
          <div className="d-flex align-items-center justify-content-between px-3 pt-3">
            <h3 className="mb-0 fs-6">Notifications</h3>
            <button className="btn btn-ghost btn-sm d-inline-flex align-items-center gap-1" disabled={!unread.length} onClick={() => markAllRead(unread.map((n) => n.id))}>
              <CheckCheck size={14} /> Mark all read
            </button>
          </div>
          <div className="px-3 mt-2">
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'all', label: 'All', count: mine.length }, { value: 'unread', label: 'Unread', count: unread.length }]} />
          </div>
          <div style={{ maxHeight: 380, overflowY: 'auto' }}>
            {shown.length === 0 ? (
              <EmptyState icon={BellOff} title="You're all caught up" description="New approvals, mentions and invites will show up here." />
            ) : (
              shown.map((n) => {
                const Icon = ICONS[n.type] ?? Bell
                return (
                  <button key={n.id} className="ap-dd__item rounded-0 align-items-start" style={{ padding: '0.85rem 1rem', borderTop: '1px solid var(--ap-border)' }} onClick={() => markRead(n.id)}>
                    <span className="ap-stat__icon flex-shrink-0" style={{ width: 32, height: 32 }}><Icon size={16} /></span>
                    <span className="flex-grow-1" style={{ minWidth: 0 }}>
                      <span className="d-block fw-600" style={{ color: 'var(--ap-text)' }}>{n.title}</span>
                      <span className="d-block text-muted-2" style={{ fontSize: '0.8rem', whiteSpace: 'normal' }}>{n.body}</span>
                      <span className="d-block text-faint mt-1" style={{ fontSize: '0.72rem' }}>{timeAgo(n.at)}</span>
                    </span>
                    {!n.read && <span className="ap-pill__dot mt-2 flex-shrink-0" style={{ width: 8, height: 8, background: 'var(--ap-primary)', borderRadius: '50%' }} />}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </Dropdown>
  )
}
