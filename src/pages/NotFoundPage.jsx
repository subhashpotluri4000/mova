import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

export default function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="ap-error">
      <div className="ap-error__code">404</div>
      <h2 className="mt-3">We can’t find that page</h2>
      <p className="mt-2">The link may be broken, or the page may have moved. Nothing has been lost — it just isn’t here.</p>
      <div className="d-flex gap-2 justify-content-center mt-4 flex-wrap">
        <Link to="/dashboard" className="btn btn-primary">Go to dashboard</Link>
        <button className="btn btn-outline-neutral d-inline-flex align-items-center gap-2" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} /> Go back
        </button>
      </div>
    </div>
  )
}
