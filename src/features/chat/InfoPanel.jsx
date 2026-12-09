import { Link } from 'react-router-dom'
import { X, FolderKanban, Lock, Megaphone } from 'lucide-react'
import { PresenceAvatar } from './chatBits'
import { RoleBadge, Pill, ProjectStatusBadge } from '../../components/ui/Badges'
import { ROLES, ROLE_LABELS } from '../../lib/permissions'
import { useChatStore } from '../../store/chatStore'

const ROLE_DOT = { ADMIN: '#7c3aed', DEV: '#2563eb', CLIENT: '#d97706' }
const PRESENCE_LABEL = { online: 'Online', away: 'Away', offline: 'Offline' }

function Person({ user, lead, viewer }) {
  const presence = useChatStore((s) => s.presence[user.id] ?? user.presence)
  return (
    <li className="ap-chat__person">
      <PresenceAvatar user={user} size={32} />
      <span className="min-w-0 flex-grow-1">
        <span className="d-flex align-items-center gap-2 min-w-0">
          <span className="fw-semibold text-truncate">{user.name}{user.id === viewer.id && <span className="text-muted-2 fw-normal"> (you)</span>}</span>
          <span className="flex-shrink-0 d-inline-block" role="img" aria-label={ROLE_LABELS[user.role]} title={ROLE_LABELS[user.role]} style={{ width: 9, height: 9, borderRadius: '50%', background: ROLE_DOT[user.role] ?? '#64748b', cursor: 'help' }} />
        </span>
        <span className="d-block text-muted-2" style={{ fontSize: '0.74rem' }}>{ROLE_LABELS[user.role]}{PRESENCE_LABEL[presence] ? ` · ${PRESENCE_LABEL[presence]}` : ''}</span>
      </span>
      {lead && <span className="flex-shrink-0" style={{ whiteSpace: 'nowrap' }}><Pill tone="primary">Project Lead</Pill></span>}
    </li>
  )
}

/**
 * Right panel: about, project info, people. `people` is prepared by ChatPage under the same rules as the rest of
 * the page, so a client only ever receives their Project Lead and their own company's people here.
 */
export default function InfoPanel({ conv, other, project, people, leadId, viewer, onClose, projectHref }) {
  return (
    <aside className="ap-chat__info" aria-label="Conversation details">
      <div className="ap-chat__info-head">
        <h3>Details</h3>
        <button className="ap-icon-btn" onClick={onClose} aria-label="Close details"><X size={18} /></button>
      </div>
      <div className="ap-chat__info-body">
        {conv.type === 'dm' ? (
          <div className="text-center">
            <div className="d-inline-block"><PresenceAvatar user={other} size={64} /></div>
            <div className="fw-semibold mt-2">{other.name}</div>
            <div className="text-muted-2">{other.title}</div>
            <div className="mt-2">{viewer.role === ROLES.CLIENT ? <Pill tone="primary">Project Lead</Pill> : <RoleBadge role={other.role} />}</div>
          </div>
        ) : (
          <section>
            <div className="ap-chat__info-label">About</div>
            <div className="d-flex align-items-center gap-2 fw-semibold">{conv.kind === 'internal' ? <Lock size={15} /> : <Megaphone size={15} />}{conv.name}</div>
            <p className="text-muted-2 mt-1 mb-0">{conv.description}</p>
            {conv.kind === 'internal' && <p className="text-faint mt-2 mb-0" style={{ fontSize: '0.78rem' }}>Not visible to clients.</p>}
            {conv.archived && <p className="text-faint mt-2 mb-0" style={{ fontSize: '0.78rem' }}>This project is archived, so the channel is read-only.</p>}
          </section>
        )}

        {project && (
          <section>
            <div className="ap-chat__info-label">Project</div>
            <div className="ap-chat__proj">
              <div className="d-flex align-items-center gap-2 min-w-0">
                <FolderKanban size={16} className="flex-shrink-0" />
                <span className="fw-semibold text-truncate">{project.name}</span>
                <span className="text-muted-2 flex-shrink-0">{project.key}</span>
              </div>
              <div className="d-flex align-items-center justify-content-between mt-2 gap-2">
                <ProjectStatusBadge status={project.status} />
                {projectHref && <Link to={projectHref} className="small fw-semibold">Open project</Link>}
              </div>
            </div>
          </section>
        )}

        {conv.type === 'channel' && (
          <section>
            <div className="ap-chat__info-label">{viewer.role === ROLES.CLIENT ? 'People' : `Members · ${people.length}`}</div>
            <ul className="ap-chat__people">
              {people.map((u) => <Person key={u.id} user={u} lead={u.id === leadId} viewer={viewer} />)}
            </ul>
          </section>
        )}
      </div>
    </aside>
  )
}
