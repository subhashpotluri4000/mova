import { useState } from 'react'
import { Search } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import { RoleBadge, Pill } from '../../components/ui/Badges'
import { EmptyState } from '../../components/ui/Feedback'
import { PresenceAvatar } from './chatBits'
import { ROLES } from '../../lib/permissions'

/** Pick someone you are allowed to message. `peers` comes from chatRules.dmPeers, so nothing else can appear here. */
export default function NewMessageModal({ open, onClose, peers, me, leadIds, onPick }) {
  const [q, setQ] = useState('')
  const shown = peers.filter((u) => u.name.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <Modal open={open} onClose={onClose} title="New message" subtitle={me.role === ROLES.CLIENT ? 'You can message your Project Lead.' : 'Message a teammate you share a project with, or a client you lead.'}>
      {peers.length > 5 && (
        <div className="ap-search mb-3">
          <Search size={16} className="ap-search__icon" />
          <input className="form-control ap-search__input" placeholder="Search people" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        </div>
      )}
      {shown.length === 0 ? (
        <EmptyState title="No one to message" description="There is nobody you can start a direct message with right now." />
      ) : (
        <div className="d-flex flex-column gap-1">
          {shown.map((u) => (
            <button key={u.id} type="button" className="ap-chat__peer" onClick={() => onPick(u.id)}>
              <PresenceAvatar user={u} size={36} />
              <span className="min-w-0 text-start">
                <span className="d-block fw-semibold text-truncate">{u.name}</span>
                <span className="d-block text-muted-2 text-truncate" style={{ fontSize: '0.78rem' }}>{u.title}</span>
              </span>
              <span className="ms-auto flex-shrink-0">{me.role === ROLES.CLIENT ? <Pill tone="primary">Project Lead</Pill> : <RoleBadge role={u.role} />}</span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  )
}
