import { getInitials } from '../../lib/format'

export default function Avatar({ user, size = 32, presence = false }) {
  if (!user) return null
  return (
    <span
      className="ap-avatar"
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.38), background: user.color }}
      title={user.name}
      aria-label={user.name}
    >
      {getInitials(user.name)}
      {presence && user.presence && <span className={`ap-presence ap-presence--${user.presence}`} />}
    </span>
  )
}

export function AvatarGroup({ users, max = 4, size = 26 }) {
  const shown = users.slice(0, max)
  const extra = users.length - shown.length
  return (
    <span className="ap-avatar-group">
      {shown.map((u) => (
        <Avatar key={u.id} user={u} size={size} />
      ))}
      {extra > 0 && (
        <span className="ap-avatar ap-avatar-group__more" style={{ width: size, height: size, fontSize: size * 0.36 }}>
          +{extra}
        </span>
      )}
    </span>
  )
}
