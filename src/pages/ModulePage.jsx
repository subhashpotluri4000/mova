import { Link } from 'react-router-dom'
import { Check, Minus, Filter, Layers } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import Card from '../components/ui/Card'
import { Pill } from '../components/ui/Badges'
import { useRole } from '../store/selectors'
import { matrixValue, MATRIX_ROWS, ROLE_LABELS } from '../lib/permissions'

/**
 * Route target for modules that ship in later phases. The route, guard,
 * navigation and permissions are real today; the module body arrives in its
 * phase. It shows exactly what the current role will (and won't) be able to do.
 */
export default function ModulePage({ info, crumbs, title, subtitle, extraHeader, hideHeader = false }) {
  const role = useRole()
  const Icon = info.icon
  return (
    <>
      {hideHeader ? (
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
          <p className="mb-0 text-muted-2">{info.summary}</p>
          <Pill tone="primary" icon={Layers}>Module {info.module}</Pill>
        </div>
      ) : (
        <PageHeader
          crumbs={crumbs}
          title={title ?? info.title ?? info.label}
          subtitle={subtitle ?? info.summary}
          actions={<Pill tone="primary" icon={Layers}>Module {info.module}</Pill>}
        />
      )}
      {extraHeader}
      <div className="row g-3">
        <div className="col-12 col-lg-7">
          <Card title={`Arrives in Phase ${info.phase}`} subtitle="Planned scope for this screen">
            <div className="d-flex gap-3 align-items-start">
              <div className="ap-stat__icon flex-shrink-0" style={{ width: 44, height: 44, borderRadius: 14 }}><Icon size={22} /></div>
              <ul className="mb-0 ps-3 d-flex flex-column gap-2">
                {info.coming.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </div>
          </Card>
        </div>
        <div className="col-12 col-lg-5">
          <Card title="Your access here" subtitle={`As ${ROLE_LABELS[role]} — from the access matrix`} flush>
            {info.access.map((action) => {
              const v = matrixValue(role, action)
              const label = MATRIX_ROWS.find((r) => r.action === action)?.label
              return (
                <div key={action} className="ap-row">
                  <span className="flex-grow-1">{label}</span>
                  {v === 'scoped' ? <Pill tone="warning" icon={Filter}>Scoped</Pill> : v ? <Pill tone="success" icon={Check}>Allowed</Pill> : <Pill icon={Minus}>No access</Pill>}
                </div>
              )
            })}
          </Card>
          <div className="mt-3"><Link to="/dashboard" className="btn btn-outline-neutral btn-sm">Back to dashboard</Link></div>
        </div>
      </div>
    </>
  )
}
