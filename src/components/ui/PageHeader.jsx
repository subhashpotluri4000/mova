import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

export default function PageHeader({ title, subtitle, actions, crumbs }) {
  return (
    <div className="ap-page-header">
      <div className="min-w-0">
        {crumbs && (
          <nav className="ap-page-header__crumbs" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <span key={i} className="d-inline-flex align-items-center gap-1">
                {c.to ? <Link to={c.to}>{c.label}</Link> : <span>{c.label}</span>}
                {i < crumbs.length - 1 && <ChevronRight size={12} />}
              </span>
            ))}
          </nav>
        )}
        <h1 className="ap-page-header__title">{title}</h1>
        {subtitle && <p className="ap-page-header__sub">{subtitle}</p>}
      </div>
      {actions && <div className="d-flex gap-2 flex-wrap">{actions}</div>}
    </div>
  )
}
