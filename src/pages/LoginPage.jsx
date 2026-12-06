import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { MovaLogo, MovaWordmark } from '../components/brand/Brand'
import { ShieldCheck, Code2, Briefcase, Check, KanbanSquare, MessagesSquare, Video, Lock, ArrowRight } from 'lucide-react'
import { useSessionStore } from '../store/sessionStore'
import { useProjectsStore } from '../store/projectsStore'
import { useUiStore } from '../store/uiStore'
import { PERSONAS, PERSONA_BLURBS } from '../mock/users'
import { ROLE_LABELS } from '../lib/permissions'
import Avatar from '../components/ui/Avatar'
import { ToastHost } from '../components/ui/Feedback'

const ICONS = { ADMIN: ShieldCheck, DEV: Code2, CLIENT: Briefcase }

export default function LoginPage() {
  const signedIn = useSessionStore((s) => s.userId)
  const signIn = useSessionStore((s) => s.signIn)
  const users = useProjectsStore((s) => s.users)
  const push = useUiStore((s) => s.pushToast)
  const [role, setRole] = useState('ADMIN')
  const navigate = useNavigate()
  const location = useLocation()

  if (signedIn) return <Navigate to="/dashboard" replace />

  const persona = users.find((u) => u.id === PERSONAS[role])
  const submit = (e) => {
    e.preventDefault()
    signIn(persona.id)
    push({ title: `Welcome, ${persona.name.split(' ')[0]}`, body: `Signed in as ${ROLE_LABELS[role]} (demo)`, tone: 'success' })
    navigate(location.state?.from ?? '/dashboard', { replace: true })
  }

  return (
    <div className="ap-login">
      <aside className="ap-login__hero">
        <div className="d-flex align-items-center gap-2">
          <MovaLogo />
          <MovaWordmark light size="1.3rem" />
        </div>
        <div>
          <h1>One workspace for the agency and its clients.</h1>
          <p className="mt-3 mb-4">Plan sprints, ship work, and keep clients in the loop — without leaking internal dev chatter.</p>
          <div className="ap-login__feature"><KanbanSquare size={18} /> Agile boards from backlog to deployment</div>
          <div className="ap-login__feature"><Lock size={18} /> A scoped client portal with approval gates</div>
          <div className="ap-login__feature"><MessagesSquare size={18} /> Internal and client-facing chat channels</div>
          <div className="ap-login__feature"><Video size={18} /> Browser-based video syncs and demos</div>
        </div>
        <div style={{ fontSize: '0.8rem', color: '#a5b4fc' }}>Frontend prototype · all data is mocked</div>
      </aside>

      <main className="ap-login__panel">
        <form className="ap-login__card" onSubmit={submit}>
          <div className="ap-login__logo-mobile ap-hide-desktop d-flex align-items-center gap-2 mb-4">
            <MovaLogo />
            <MovaWordmark size="1.3rem" />
          </div>
          <h2 className="mb-1" style={{ fontSize: '1.5rem' }}>Sign in to the demo</h2>
          <p className="text-muted-2 mb-4">Pick a role to explore. There’s no real authentication — you can switch roles anytime from the top bar.</p>

          {Object.keys(PERSONAS).map((r) => {
            const u = users.find((x) => x.id === PERSONAS[r])
            const Icon = ICONS[r]
            const selected = role === r
            return (
              <button type="button" key={r} className={`ap-persona ${selected ? 'is-selected' : ''}`} onClick={() => setRole(r)} aria-pressed={selected}>
                <Avatar user={u} size={42} />
                <span className="min-w-0">
                  <span className="d-flex align-items-center gap-2 fw-600" style={{ color: 'var(--ap-text)' }}><Icon size={15} />{ROLE_LABELS[r]}</span>
                  <span className="d-block text-muted-2" style={{ fontSize: '0.8rem' }}>{u.name} · {u.company ?? u.title}</span>
                  <span className="d-block text-faint" style={{ fontSize: '0.76rem' }}>{PERSONA_BLURBS[r]}</span>
                </span>
                <span className="ap-persona__radio">{selected && <Check size={12} strokeWidth={3} />}</span>
              </button>
            )
          })}

          <div className="row g-2 mt-2">
            <div className="col-12">
              <label className="form-label fw-600 mb-1" htmlFor="email">Email</label>
              <input id="email" className="form-control" value={persona.email} readOnly />
            </div>
            <div className="col-12">
              <label className="form-label fw-600 mb-1" htmlFor="pw">Password</label>
              <input id="pw" type="password" className="form-control" value="demo-password" readOnly />
            </div>
          </div>

          <button type="submit" className="btn btn-primary w-100 mt-4 py-2 d-flex align-items-center justify-content-center gap-2">
            Continue as {persona.name.split(' ')[0]} <ArrowRight size={16} />
          </button>
        </form>
      </main>
      <ToastHost />
    </div>
  )
}
