import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, FileCheck2, MessageSquare, ListChecks, Video, PartyPopper, CheckCheck, BellOff, Check } from 'lucide-react'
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
  const navigate = useNavigate()

  // Where a notification takes you when you click it
  const destination = (n) => {
    if (n.type === 'CHAT' && n.ref) return `/chat/${n.ref}`
    const p = projects.find((x) => x.id === n.project_id)
    if (!p) return null
    return user.role === 'CLIENT' ? `/portal/${p.slug}` : `/projects/${p.slug}/board`
  }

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
      {(close) => (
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
                const to = destination(n)
                const open = () => { markRead(n.id); if (to) { close(); navigate(to) } }
                return (
                  <div key={n.id} role="menuitem" tabIndex={0} className="ap-dd__item rounded-0 align-items-start" style={{ padding: '0.85rem 1rem', borderTop: '1px solid var(--ap-border)', cursor: 'pointer' }}
                    onClick={open} onKeyDown={(e) => { if (e.key === 'Enter') open() }}>
                    <span className="ap-stat__icon flex-shrink-0" style={{ width: 32, height: 32 }}><Icon size={16} /></span>
                    <span className="flex-grow-1" style={{ minWidth: 0 }}>
                      <span className="d-block fw-600" style={{ color: 'var(--ap-text)' }}>{n.title}</span>
                      <span className="d-block text-muted-2" style={{ fontSize: '0.8rem', whiteSpace: 'normal' }}>{n.body}</span>
                      <span className="d-flex align-items-center justify-content-between mt-1">
                        <span className="text-faint" style={{ fontSize: '0.72rem' }}>{timeAgo(n.at)}</span>
                        {!n.read && (
                          <button type="button" className="btn btn-ghost btn-sm d-inline-flex align-items-center gap-1 py-0" style={{ fontSize: '0.72rem' }}
                            onClick={(e) => { e.stopPropagation(); markRead(n.id) }}>
                            <Check size={12} /> Mark as read
                          </button>
                        )}
                      </span>
                    </span>
                    {!n.read && <span className="ap-pill__dot mt-2 flex-shrink-0" style={{ width: 8, height: 8, background: 'var(--ap-primary)', borderRadius: '50%' }} />}
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </Dropdown>
  )
}
