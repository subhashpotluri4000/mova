import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, SquarePen, SearchX } from 'lucide-react'
import { PresenceAvatar, ChannelIcon } from './chatBits'
import { timeAgo } from '../../lib/format'

/** Left panel: search, channels, direct messages. `rows` are already limited to what this user may open. */
export default function ConversationList({ rows, activeId, onNew, canNew }) {
  const [q, setQ] = useState('')
  const term = q.trim().toLowerCase()
  const match = (r) => !term || [r.conv.name, r.conv.description, r.conv.project?.name, r.hay].some((s) => s?.toLowerCase().includes(term))
  const shown = rows.filter(match)
  const channels = shown.filter((r) => r.conv.type === 'channel')
  const dms = shown.filter((r) => r.conv.type === 'dm')
  // Channels grouped under their project (Internal first, then Updates). Projects keep the order of their latest activity.
  const projects = []
  channels.forEach((r) => {
    let g = projects.find((x) => x.project.id === r.conv.project.id)
    if (!g) { g = { project: r.conv.project, rows: [] }; projects.push(g) }
    g.rows.push(r)
  })
  projects.forEach((g) => g.rows.sort((a, b) => (a.conv.kind === 'internal' ? 0 : 1) - (b.conv.kind === 'internal' ? 0 : 1)))

  const LABEL = { internal: 'Internal', updates: 'Updates' }
  const Row = ({ r, grouped }) => (
    <Link to={`/chat/${r.conv.id}`} className={`ap-chat__row ${r.conv.id === activeId ? 'is-active' : ''} ${r.unread ? 'is-unread' : ''}`} aria-current={r.conv.id === activeId ? 'page' : undefined}>
      {r.conv.type === 'dm' ? <PresenceAvatar user={r.other} size={38} /> : <ChannelIcon conv={r.conv} />}
      <span className="ap-chat__row-main">
        <span className="ap-chat__row-top">
          <span className="ap-chat__row-name">{grouped ? (LABEL[r.conv.kind] ?? r.conv.name) : r.conv.name}</span>
          <span className="ap-chat__row-time">{r.last ? timeAgo(r.last.at) : ''}</span>
        </span>
        <span className="ap-chat__row-bottom">
          <span className="ap-chat__row-preview">
            {r.conv.type === 'channel' && !grouped && <em>{r.conv.project.name} · </em>}
            {r.last ? `${r.last.who ? `${r.last.who}: ` : ''}${r.last.body}` : 'No messages yet'}
          </span>
          {r.unread > 0 && <span className="ap-chat__badge" aria-label={`${r.unread} unread`}>{r.unread}</span>}
        </span>
      </span>
    </Link>
  )

  return (
    <div className="ap-chat__list">
      <div className="ap-chat__list-head">
        <h2>Messages</h2>
        {canNew && <button className="ap-icon-btn" onClick={onNew} aria-label="New message" title="New message"><SquarePen size={18} /></button>}
      </div>
      <div className="ap-search ap-chat__search">
        <Search size={16} className="ap-search__icon" />
        <input className="form-control ap-search__input" placeholder="Search conversations" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search conversations" />
      </div>
      <div className="ap-chat__list-scroll">
        {shown.length === 0 && (
          <div className="ap-chat__none"><SearchX size={20} /><span>{term ? `No conversations match “${q.trim()}”.` : 'No conversations yet.'}</span></div>
        )}
        {projects.length > 0 && <div className="ap-chat__group">Projects</div>}
        {projects.map((g) => (
          <div key={g.project.id} className="ap-chat__project">
            <div className="ap-chat__project-name" title={g.project.name}>
              <span className="ap-chat__project-dot" style={{ background: g.project.color }} aria-hidden="true" />
              <span className="ap-truncate">{g.project.name}</span>
            </div>
            <div className="ap-chat__project-rows">
              {g.rows.map((r) => <Row key={r.conv.id} r={r} grouped />)}
            </div>
          </div>
        ))}
        {(dms.length > 0 || (!term && canNew)) && <div className="ap-chat__group">Direct messages</div>}
        {dms.map((r) => <Row key={r.conv.id} r={r} />)}
        {!term && dms.length === 0 && <div className="ap-chat__none ap-chat__none--soft">No direct messages yet. Use the compose button to start one.</div>}
      </div>
    </div>
  )
}
