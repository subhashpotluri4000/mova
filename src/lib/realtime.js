// Live chat, notifications and boards (Phase 5). While a real person is signed in, the database tells the browser
// the moment something changes, so nobody has to refresh. The database only sends what this person may read
// (the same row security as normal reads), so a client never receives an internal message or a hidden task.
//
// Safety net: live connections can drop (sleeping laptop, bad wifi). So we also re-check the database every
// 20 seconds, when the tab comes back into view, and whenever the live connection (re)connects.
import { supabase } from './supabase'
import { useChatStore } from '../store/chatStore'
import { useNotificationsStore } from '../store/notificationsStore'
import { useTasksStore } from '../store/tasksStore'

let channel = null
let workTimer = null
let pollTimer = null
let retryTimer = null
let active = false
let extraCatchUp = null // set by auth.js: re-checks the signed-in person's own role
let workspaceRefresh = null // set by auth.js: re-loads people, projects, members, sprints and time logs
let wsTimer = null

// Tasks or their history changed somewhere: fetch them again shortly (bursts of changes become one fetch).
function scheduleWorkRefresh() {
  clearTimeout(workTimer)
  workTimer = setTimeout(() => useTasksStore.getState().refreshWork(), 400)
}

// People, projects, members, sprints or time logs changed somewhere: reload them shortly (bursts become one reload).
function scheduleWorkspaceRefresh() {
  clearTimeout(wsTimer)
  wsTimer = setTimeout(() => { if (workspaceRefresh) workspaceRefresh() }, 500)
}

function catchUp() {
  useChatStore.getState().refresh()
  useNotificationsStore.getState().refresh()
  useTasksStore.getState().refreshWork()
  if (extraCatchUp) extraCatchUp()
  if (workspaceRefresh) workspaceRefresh()
}
const onVisible = () => { if (document.visibilityState === 'visible') catchUp() }

function subscribe() {
  channel = supabase
    .channel('mova-live')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
      useChatStore.getState().receive(payload.new)
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
      useNotificationsStore.getState().receive(payload.new)
      scheduleWorkRefresh() // a notification usually means a task changed; also covers a task that just became hidden
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, scheduleWorkRefresh)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity' }, scheduleWorkRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleWorkspaceRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, scheduleWorkspaceRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'project_members' }, scheduleWorkspaceRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sprints' }, scheduleWorkspaceRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'time_logs' }, scheduleWorkspaceRefresh)
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') catchUp()
      if (active && ['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) {
        // connection lost: start a fresh one in a few seconds
        clearTimeout(retryTimer)
        retryTimer = setTimeout(() => { if (active) { if (channel) supabase.removeChannel(channel); subscribe() } }, 3000)
      }
    })
}

export function startChatRealtime(onCatchUp, onWorkspace) {
  stopChatRealtime()
  extraCatchUp = onCatchUp ?? null
  workspaceRefresh = onWorkspace ?? null
  active = true
  subscribe()
  pollTimer = setInterval(catchUp, 20000)
  document.addEventListener('visibilitychange', onVisible)
}

export function stopChatRealtime() {
  active = false
  clearTimeout(workTimer); clearTimeout(wsTimer); clearTimeout(retryTimer); clearInterval(pollTimer)
  document.removeEventListener('visibilitychange', onVisible)
  if (channel) { supabase.removeChannel(channel); channel = null }
}
