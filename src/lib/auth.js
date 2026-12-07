// Real login with Supabase. Components call these helpers; they never talk to Supabase directly.
import { supabase } from './supabase'
import { useSessionStore } from '../store/sessionStore'
import { useProjectsStore } from '../store/projectsStore'
import { useUiStore } from '../store/uiStore'
import { USERS } from '../mock/users'
import { ROLE_LABELS } from './permissions'

// TEMPORARY BRIDGE (until Steps 3-5 move projects, tasks and chat into the database):
// the mock stores look people up in the shared USERS list, so a real account is added to that
// list while signed in. It is removed again on sign-out.
const toUser = (p) => ({
  id: p.id,
  name: p.name,
  email: p.email,
  role: p.role,
  title: p.title || ROLE_LABELS[p.role],
  company: p.company || undefined,
  color: p.color,
  presence: 'online',
  created_at: p.created_at,
  isReal: true,
})

function addRealUser(profile) {
  const u = toUser(profile)
  const i = USERS.findIndex((x) => x.id === u.id)
  if (i >= 0) USERS[i] = u
  else USERS.push(u)
  useProjectsStore.setState({ users: [...USERS] })
}

function removeRealUsers() {
  for (let i = USERS.length - 1; i >= 0; i--) if (USERS[i].isReal) USERS.splice(i, 1)
  useProjectsStore.setState({ users: [...USERS] })
}

const toast = (t) => useUiStore.getState().pushToast(t)

/** Load the signed-in person's profile (name + ROLE) from the database. */
async function applySession(authUser) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', authUser.id).single()
  if (error || !data) {
    await supabase.auth.signOut()
    useSessionStore.getState().signOut()
    toast({ title: 'Could not load your account', body: 'Please try signing in again.', tone: 'danger' })
    return
  }
  addRealUser(data)
  useSessionStore.getState().setReal(data.id)
}

/** Call once when the app starts. Restores a saved session and keeps the app in step with Supabase. */
export function initAuth() {
  const failsafe = setTimeout(() => useSessionStore.getState().setReady(true), 4000)
  supabase.auth.onAuthStateChange((_event, session) => {
    // Never await Supabase calls directly inside this callback; hand off to the next tick.
    setTimeout(async () => {
      const store = useSessionStore.getState()
      if (session?.user) {
        await applySession(session.user)
      } else if (store.mode === 'real') {
        store.signOut()
        removeRealUsers()
      }
      clearTimeout(failsafe)
      useSessionStore.getState().setReady(true)
    }, 0)
  })
}

const FRIENDLY = [
  ['Invalid login credentials', 'Wrong email or password.'],
  ['Email not confirmed', 'Please confirm your email first. Check your inbox for the link.'],
  ['User already registered', 'An account with this email already exists. Try signing in.'],
  ['rate limit', 'Too many attempts. Please wait a few minutes and try again.'],
  ['Password should be', 'Choose a stronger password (at least 8 characters).'],
]
const friendly = (message = '') => FRIENDLY.find(([k]) => message.toLowerCase().includes(k.toLowerCase()))?.[1] ?? message

export async function signInWithEmail(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  return error ? { ok: false, error: friendly(error.message) } : { ok: true }
}

export async function signUpWithEmail(name, email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } })
  if (error) return { ok: false, error: friendly(error.message) }
  // No session yet = the project requires the person to confirm their email first.
  return { ok: true, needsConfirm: !data.session }
}

export async function signOutAll() {
  const wasReal = useSessionStore.getState().mode === 'real'
  useSessionStore.getState().signOut()
  if (wasReal) {
    await supabase.auth.signOut()
    removeRealUsers()
  }
}
