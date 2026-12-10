import CountUp from './CountUp'

export default function Card({ title, subtitle, action, children, className = '', bodyClassName = 'ap-card__body', flush = false, interactive = false }) {
  return (
    <section className={`ap-card ${interactive ? 'ap-card--interactive' : ''} ${className}`}>
      {(title || action) && (
        <header className="ap-card__head">
          <div className="min-w-0">
            {title && <h3 className="ap-card__title">{title}</h3>}
            {subtitle && <div className="ap-card__sub">{subtitle}</div>}
          </div>
          {action}
        </header>
      )}
      {flush ? <div className="pt-2">{children}</div> : <div className={bodyClassName}>{children}</div>}
    </section>
  )
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'primary' }) {
  return (
    <div className="ap-card ap-stat">
      <div className="ap-stat__top">
        <span className="ap-stat__label">{label}</span>
        {Icon && (
          <span className={`ap-stat__icon ${tone !== 'primary' ? `ap-stat__icon--${tone}` : ''}`}>
            <Icon size={17} />
          </span>
        )}
      </div>
      <div className="ap-stat__value"><CountUp value={value} /></div>
      {hint && <div className="ap-stat__hint">{hint}</div>}
    </div>
  )
}
