import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { MovaWordmark } from '../components/brand/Brand'
import { ShieldCheck, Code2, Briefcase, ArrowRight, Eye, EyeOff, CheckCircle2, BadgeCheck } from 'lucide-react'
import { useSessionStore } from '../store/sessionStore'
import { useProjectsStore } from '../store/projectsStore'
import { useUiStore } from '../store/uiStore'
import { PERSONAS, PERSONA_BLURBS } from '../mock/users'
import { signInWithEmail, signUpWithEmail } from '../lib/auth'
import { ROLE_LABELS } from '../lib/permissions'
import Avatar from '../components/ui/Avatar'
import { ToastHost } from '../components/ui/Feedback'

const SHOW_DEMO = false // testing phase: friends only use real accounts, so the sample-data demo is hidden
const ICONS = { ADMIN: ShieldCheck, DEV: Code2, CLIENT: Briefcase }

export default function LoginPage() {
  const signedIn = useSessionStore((s) => s.userId)
  const signInDemo = useSessionStore((s) => s.signIn)
  const users = useProjectsStore((s) => s.users)
  const push = useUiStore((s) => s.pushToast)
  const location = useLocation()
  const [tab, setTab] = useState('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  if (signedIn) return <Navigate to={location.state?.from ?? '/dashboard'} replace />

  const isSignUp = tab === 'signup'

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    if (isSignUp && name.trim().length < 2) return setError('Please enter your name.')
    if (!email.trim()) return setError('Please enter your email.')
    if (isSignUp && password.length < 8) return setError('Choose a password with at least 8 characters.')
    if (!password) return setError('Please enter your password.')
    setBusy(true)
    const res = isSignUp
      ? await signUpWithEmail(name.trim(), email.trim(), password)
      : await signInWithEmail(email.trim(), password)
    setBusy(false)
    if (!res.ok) return setError(res.error)
    if (res.needsConfirm) {
      setTab('signin')
      setPassword('')
      setNotice('Account created. We sent you an email: click the link in it, then sign in here.')
    }
    // On success the session store updates and this page redirects to the dashboard by itself.
  }

  const startDemo = (r) => {
    const u = users.find((x) => x.id === PERSONAS[r])
    signInDemo(u.id)
    push({ title: `Welcome, ${u.name.split(' ')[0]}`, body: `Demo mode: ${ROLE_LABELS[r]} (sample data, no real account)`, tone: 'success' })
  }

  return (
    <div className="ap-login" data-theme="dark" data-bs-theme="dark">
      <aside className="ap-login__hero">
        <div className="ap-login__brand"><MovaWordmark onDark height={46} /></div>
        <div>
          <h1>Where your projects <em>move forward.</em></h1>
          <p className="mt-3 mb-0">Your team and your clients, on one live workspace.</p>
        </div>
        <div className="ap-login__foot">Test version · please don’t use a real password or private information</div>

        {/* Floating "live" cards: decoration only, they show what MOVA does */}
        <div className="ap-float" aria-hidden="true">
          <div className="ap-float__card ap-float__card--1">
            <span className="ap-float__icon is-green"><CheckCircle2 size={16} /></span>
            <span><b>Task moved to Done</b><small>LUM-12 · Checkout redesign</small></span>
          </div>
          <div className="ap-float__card ap-float__card--2">
            <span className="ap-float__icon is-blue"><BadgeCheck size={16} /></span>
            <span><b>Client approved</b><small>Northwind · Driver app v2</small></span>
          </div>
          <div className="ap-float__card ap-float__card--3">
            <span className="ap-float__row"><b>Sprint 4</b><small>82%</small></span>
            <span className="ap-float__bar"><i style={{ width: '82%' }} /></span>
          </div>
          <div className="ap-float__card ap-float__card--4">
            <span className="ap-float__avatar">DT</span>
            <span><b>Dev team</b><small>Deployed to staging. Ready for review.</small></span>
          </div>
        </div>
      </aside>

      <main className="ap-login__panel">
        <form className="ap-login__card" onSubmit={submit} noValidate>
          <div className="ap-login__logo-mobile ap-hide-desktop mb-4">
            <MovaWordmark onDark height={34} />
          </div>
          <h2 className="mb-1" style={{ fontSize: '1.5rem' }}>{isSignUp ? 'Create your account' : 'Sign in to MOVA'}</h2>
          <p className="text-muted-2 mb-3">
            {isSignUp ? 'You will see nothing until an admin gives you a role. After you sign up, message the person who invited you with your email.' : 'Use your MOVA account.'}
          </p>

          <div className="ap-segmented mb-3" role="group" aria-label="Sign in or create account">
            <button type="button" className={`ap-segmented__btn ${!isSignUp ? 'is-active' : ''}`} onClick={() => { setTab('signin'); setError(''); setNotice('') }} aria-pressed={!isSignUp}>Sign in</button>
            <button type="button" className={`ap-segmented__btn ${isSignUp ? 'is-active' : ''}`} onClick={() => { setTab('signup'); setError(''); setNotice('') }} aria-pressed={isSignUp}>Create account</button>
          </div>

          {notice && <div className="alert alert-success py-2" role="status">{notice}</div>}
          {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

          <div className="row g-2">
            {isSignUp && (
              <div className="col-12">
                <label className="form-label fw-600 mb-1" htmlFor="name">Your name</label>
                <input id="name" className="form-control" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </div>
            )}
            <div className="col-12">
              <label className="form-label fw-600 mb-1" htmlFor="email">Email</label>
              <input id="email" type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            <div className="col-12">
              <label className="form-label fw-600 mb-1" htmlFor="pw">Password</label>
              <div className="input-group">
                <input id="pw" type={showPw ? 'text' : 'password'} className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={isSignUp ? 'new-password' : 'current-password'} />
                <button type="button" className="btn btn-outline-secondary d-flex align-items-center" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw} title={showPw ? 'Hide password' : 'Show password'}>
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {isSignUp && <div className="text-faint mt-1" style={{ fontSize: '0.76rem' }}>At least 8 characters.</div>}
            </div>
          </div>

          <button type="submit" disabled={busy} className="btn btn-primary w-100 mt-4 py-2 d-flex align-items-center justify-content-center gap-2">
            {busy ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'} {!busy && <ArrowRight size={16} />}
          </button>

          {SHOW_DEMO && <>
          <hr className="my-4" />
          <div className="fw-600 mb-1" style={{ color: 'var(--ap-text)' }}>Just looking around?</div>
          <p className="text-muted-2 mb-2" style={{ fontSize: '0.82rem' }}>Try the demo with sample data. No account needed.</p>
          {Object.keys(PERSONAS).map((r) => {
            const u = users.find((x) => x.id === PERSONAS[r])
            const Icon = ICONS[r]
            return (
              <button type="button" key={r} className="ap-persona" onClick={() => startDemo(r)}>
                <Avatar user={u} size={34} />
                <span className="min-w-0">
                  <span className="d-flex align-items-center gap-2 fw-600" style={{ color: 'var(--ap-text)' }}><Icon size={15} />Demo as {ROLE_LABELS[r]}</span>
                  <span className="d-block text-faint" style={{ fontSize: '0.76rem' }}>{PERSONA_BLURBS[r]}</span>
                </span>
              </button>
            )
          })}
          </>}
        </form>
      </main>
      <ToastHost />
    </div>
  )
}
