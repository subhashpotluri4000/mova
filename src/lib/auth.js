// Real login with Supabase. Components call these helpers; they never talk to Supabase directly.
import { supabase } from './supabase'
import { useSessionStore } from '../store/sessionStore'
import { useProjectsStore } from '../store/projectsStore'
import { useTasksStore } from '../store/tasksStore'
import { useChatStore } from '../store/chatStore'
import { useNotificationsStore } from '../store/notificationsStore'
import { useUiStore } from '../store/uiStore'
import { USERS } from '../mock/users'
import { ROLE_LABELS } from './permissions'
import { fetchWorkspace } from './realData'
import { startChatRealtime, stopChatRealtime } from './realtime'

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
  // no presence: real people are not shown as online/offline (that needs a real presence feature)
  created_at: p.created_at,
  isReal: true,
})

function addRealUser(profile) {
  const u = toUser(profile)
  const i = USERS.findIndex((x) => x.id === u.id)
  if (i >= 0) USERS[i] = u
  else USERS.push(u)
  return u
}

// On sign-out: drop the real people from the shared list and go back to the demo projects.
function removeRealUsers() {
  stopChatRealtime()
  for (let i = USERS.length - 1; i >= 0; i--) if (USERS[i].isReal) USERS.splice(i, 1)
  useProjectsStore.getState().resetToDemo()
  useTasksStore.getState().resetToDemo()
  useChatStore.getState().resetToDemo()
  useNotificationsStore.getState().resetToDemo()
}

const toast = (t) => useUiStore.getState().pushToast(t)

/** If an admin changed MY role or company, pick it up without needing a sign-out. */
async function checkMyAccount() {
  const st = useSessionStore.getState()
  if (st.mode !== 'real' || !st.userId) return
  const { data } = await supabase.from('profiles').select('role, company').eq('id', st.userId).single()
  const me = useProjectsStore.getState().users.find((u) => u.id === st.userId)
  if (!data || !me) return
  // Also notice being added to (or removed from) a project
  const { data: mine } = await supabase.from('project_members').select('project_id').eq('user_id', st.userId)
  const have = new Set(useProjectsStore.getState().members.filter((m) => m.user_id === st.userId).map((m) => m.project_id))
  const membershipChanged = !!mine && (mine.length !== have.size || mine.some((m) => !have.has(m.project_id)))
  if (membershipChanged || data.role !== me.role || (data.company || undefined) !== me.company) {
    const { data: auth } = await supabase.auth.getUser()
    if (auth?.user) await applySession(auth.user)
  }
}

let refreshing = false
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** Live update: re-read people, projects, members, sprints and time logs, so changes other people make show up without a refresh.
 *  If MY role, company or project membership changed, the full reload (applySession) runs instead. */
async function refreshWorkspace() {
  const st = useSessionStore.getState()
  if (st.mode !== 'real' || !st.userId || refreshing) return
  refreshing = true
  try {
    const ws = await fetchWorkspace()
    if (!ws.ok || useSessionStore.getState().userId !== st.userId) return
    const pj = useProjectsStore.getState()
    const me = ws.profiles.find((p) => p.id === st.userId)
    const mineNow = new Set(ws.members.filter((m) => m.user_id === st.userId).map((m) => m.project_id))
    const mineBefore = new Set(pj.members.filter((m) => m.user_id === st.userId).map((m) => m.project_id))
    const meBefore = pj.users.find((u) => u.id === st.userId)
    const myChange = me && meBefore && (me.role !== meBefore.role || (me.company || undefined) !== meBefore.company
      || mineNow.size !== mineBefore.size || [...mineNow].some((id) => !mineBefore.has(id)))
    if (myChange) {
      const { data: auth } = await supabase.auth.getUser()
      if (auth?.user) await applySession(auth.user)
      return
    }
    const byId = (x, y) => (x.id < y.id ? -1 : 1)
    const peopleChanged = !same([...ws.profiles.map(toUser)].sort(byId), [...pj.users.filter((u) => u.isReal)].sort(byId))
    if (peopleChanged || !same(ws.projects, pj.projects) || !same(ws.members, pj.members)) {
      const users = ws.profiles.map(addRealUser)
      useProjectsStore.getState().loadReal({ users, projects: ws.projects, members: ws.members })
    }
    const tk = useTasksStore.getState()
    if (tk.source === 'real' && (!same(ws.sprints, tk.sprints) || !same(ws.timeLogs, tk.timeLogs))) {
      useTasksStore.setState({ sprints: ws.sprints, timeLogs: ws.timeLogs })
    }
  } finally { refreshing = false }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let loading = false // true while a sign-in load is running, so the start-up failsafe doesn't give up too early

/** Run a database call up to 3 times, so one dropped request on a weak connection doesn't break the whole load.
 *  Network failures that throw are turned into a normal { ok: false } result. */
export async function withRetry(fn, delayMs = 700) {
  let last
  for (let i = 0; i < 3; i++) {
    try {
      last = await fn()
      if (last.ok) return last
      if (last.fatal) return last // the account really isn't there: retrying won't help
    } catch (e) {
      last = { ok: false, error: e?.message || 'Network error' }
    }
    if (i < 2) await sleep(delayMs * (i + 1))
  }
  return last
}

/** Load the signed-in person's profile (name + ROLE) from the database. */
async function applySession(authUser) {
  loading = true
  try { await loadSession(authUser) } finally { loading = false }
}

async function loadSession(authUser) {
  const session = useSessionStore.getState()
  session.setLoadError(null)
  const prof = await withRetry(async () => {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', authUser.id).single()
    if (data) return { ok: true, data }
    // "no rows" means this account has no profile (a real problem); anything else is a network or server hiccup
    return { ok: false, fatal: error?.code === 'PGRST116', error: error?.message || 'Could not load your account' }
  })
  if (!prof.ok) {
    if (prof.fatal) {
      await supabase.auth.signOut()
      session.signOut()
      toast({ title: 'Could not load your account', body: 'Please try signing in again.', tone: 'danger' })
    } else {
      session.setLoadError(prof.error) // stay signed in; the screen offers Try again
    }
    return
  }
  const data = prof.data
  // Load the real workspace (people, projects, members) BEFORE marking the person as signed in,
  // so the screens never flash empty. The database only returns what this person may see.
  const ws = await withRetry(fetchWorkspace)
  if (!ws.ok) {
    session.setLoadError(ws.error || 'Could not load your workspace') // stay signed in; the screen offers Try again
    return
  }
  const people = ws.profiles.some((p) => p.id === data.id) ? ws.profiles : [...ws.profiles, data]
  const users = people.map(addRealUser)
  useProjectsStore.getState().loadReal({ users, projects: ws.projects, members: ws.members })
  useTasksStore.getState().loadReal({ tasks: ws.tasks, activity: ws.activity, sprints: ws.sprints, timeLogs: ws.timeLogs })
  useChatStore.getState().loadReal(ws.chat)
  useNotificationsStore.getState().loadReal(ws.notifications)
  useSessionStore.getState().setReal(data.id)
  startChatRealtime(checkMyAccount, refreshWorkspace)
}

/** Call once when the app starts. Restores a saved session and keeps the app in step with Supabase. */
/** "Try again" on the load-error screen. */
export async function retryLoad() {
  useSessionStore.getState().setLoadError(null)
  useSessionStore.getState().setReady(false)
  try {
    const { data } = await supabase.auth.getUser()
    if (data?.user) await applySession(data.user)
  } catch (e) {
    useSessionStore.getState().setLoadError(e?.message || 'Network error')
  } finally {
    useSessionStore.getState().setReady(true)
  }
}

export function initAuth() {
  // Failsafe: never leave the skeleton on screen forever. If a sign-in load is still running we keep waiting (up to 30 s)
  // instead of sending a signed-in person to the login page just because their connection is slow.
  const startedAt = Date.now()
  let failsafe
  const arm = () => {
    failsafe = setTimeout(() => {
      if (loading && Date.now() - startedAt < 30000) arm()
      else useSessionStore.getState().setReady(true)
    }, 4000)
  }
  arm()
  supabase.auth.onAuthStateChange((_event, session) => {
    // Never await Supabase calls directly inside this callback; hand off to the next tick.
    setTimeout(async () => {
      const store = useSessionStore.getState()
      if (session?.user) {
        // Background refreshes of an already-loaded session don't need a reload of everything.
        const alreadyLoaded = store.mode === 'real' && store.userId === session.user.id && ['TOKEN_REFRESHED', 'SIGNED_IN'].includes(_event)
        if (!alreadyLoaded) await applySession(session.user)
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
  ['different from the old password', 'Your new password must be different from the current one.'],
  ['same_password', 'Your new password must be different from the current one.'],
]
const friendly = (message = '') => FRIENDLY.find(([k]) => message.toLowerCase().includes(k.toLowerCase()))?.[1] ?? message

export async function signInWithEmail(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  return error ? { ok: false, error: friendly(error.message) } : { ok: true }
}

export async function signUpWithEmail(name, email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } })
  if (error) return { ok: false, error: friendly(error.message) }
  if (data.session) return { ok: true, needsConfirm: false }
  // No session yet. During testing new accounts are confirmed automatically, so signing in straight away works.
  // If it doesn't, the project still wants the email confirmed first.
  const again = await supabase.auth.signInWithPassword({ email, password })
  return { ok: true, needsConfirm: !again.data?.session }
}

export async function signOutAll() {
  const wasReal = useSessionStore.getState().mode === 'real'
  useSessionStore.getState().signOut()
  if (wasReal) {
    await supabase.auth.signOut()
    removeRealUsers()
  }
}

/** Change the signed-in person's password. Their current password is checked first, so a borrowed open screen can't change it. */
export async function changePassword(currentPassword, newPassword) {
  const { data } = await supabase.auth.getUser()
  const email = data?.user?.email
  if (!email) return { ok: false, error: 'Please sign in again.' }
  const check = await supabase.auth.signInWithPassword({ email, password: currentPassword })
  if (check.error) return { ok: false, error: 'Your current password is not right.', field: 'current' }
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) return { ok: false, error: friendly(error.message) }
  return { ok: true }
}
