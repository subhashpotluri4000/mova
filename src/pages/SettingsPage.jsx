import { useState, useEffect } from 'react'
import { Sun, Moon, MonitorSmartphone, Eye, EyeOff, KeyRound } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import Card from '../components/ui/Card'
import Field from '../components/ui/Field'
import { useSessionStore } from '../store/sessionStore'
import { useUiStore } from '../store/uiStore'
import { changePassword } from '../lib/auth'
import { getThemeChoice, setThemeChoice } from '../lib/theme'

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Same as my device', icon: MonitorSmartphone },
]

function PasswordInput({ value, onChange, autoComplete }) {
  const [show, setShow] = useState(false)
  return (
    <div className="input-group">
      <input type={show ? 'text' : 'password'} className="form-control" value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} />
      <button type="button" className="btn btn-outline-secondary d-flex align-items-center" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  )
}

function PasswordCard() {
  const push = useUiStore((s) => s.pushToast)
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const er = {}
    if (!cur) er.cur = 'Enter your current password.'
    if (next.length < 8) er.next = 'Use at least 8 characters.'
    else if (next === cur) er.next = 'Choose a password that is different from the current one.'
    if (again !== next) er.again = 'The two new passwords do not match.'
    setErrors(er)
    if (Object.keys(er).length) return
    setBusy(true)
    const r = await changePassword(cur, next)
    setBusy(false)
    if (!r.ok) return setErrors(r.field === 'current' ? { cur: r.error } : { next: r.error })
    setCur(''); setNext(''); setAgain('')
    push({ title: 'Password changed', body: 'Use your new password the next time you sign in.', tone: 'success' })
  }

  return (
    <Card title="Change password" subtitle="You will stay signed in on this device.">
      <form onSubmit={submit} noValidate style={{ maxWidth: 420 }} className="d-flex flex-column gap-3">
        <Field label="Current password" error={errors.cur}><PasswordInput value={cur} onChange={setCur} autoComplete="current-password" /></Field>
        <Field label="New password" hint="At least 8 characters." error={errors.next}><PasswordInput value={next} onChange={setNext} autoComplete="new-password" /></Field>
        <Field label="Repeat new password" error={errors.again}><PasswordInput value={again} onChange={setAgain} autoComplete="new-password" /></Field>
        <div><button type="submit" disabled={busy} className="btn btn-primary d-inline-flex align-items-center gap-2"><KeyRound size={16} />{busy ? 'Saving…' : 'Change password'}</button></div>
      </form>
    </Card>
  )
}

export default function SettingsPage() {
  const isReal = useSessionStore((s) => s.mode === 'real')
  const [choice, setChoice] = useState(getThemeChoice())
  useEffect(() => {
    const sync = () => setChoice(getThemeChoice())
    window.addEventListener('mova-theme', sync)
    return () => window.removeEventListener('mova-theme', sync)
  }, [])
  const pick = (v) => { setThemeChoice(v); setChoice(v) }

  return (
    <>
      <PageHeader title="Settings" subtitle="Your account and how MOVA looks for you." />
      <div className="d-flex flex-column gap-3" style={{ maxWidth: 760 }}>
        <Card title="Appearance" subtitle="Saved on this device only.">
          <div className="ap-segmented" role="group" aria-label="Color theme" style={{ maxWidth: 520 }}>
            {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
              <button key={value} type="button" className={`ap-segmented__btn d-inline-flex align-items-center justify-content-center gap-2 ${choice === value ? 'is-active' : ''}`} onClick={() => pick(value)} aria-pressed={choice === value}>
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>
        </Card>
        {isReal ? <PasswordCard /> : <Card title="Change password"><p className="text-muted-2 mb-0">Passwords belong to real accounts. You are in the demo, so there is nothing to change here.</p></Card>}
      </div>
    </>
  )
}
