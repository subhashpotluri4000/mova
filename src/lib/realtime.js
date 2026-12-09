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

// Tasks or their history changed somewhere: fetch them again shortly (bursts of changes become one fetch).
function scheduleWorkRefresh() {
  clearTimeout(workTimer)
  workTimer = setTimeout(() => useTasksStore.getState().refreshWork(), 400)
}

function catchUp() {
  useChatStore.getState().refresh()
  useNotificationsStore.getState().refresh()
  useTasksStore.getState().refreshWork()
  if (extraCatchUp) extraCatchUp()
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
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') catchUp()
      if (active && ['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) {
        // connection lost: start a fresh one in a few seconds
        clearTimeout(retryTimer)
        retryTimer = setTimeout(() => { if (active) { if (channel) supabase.removeChannel(channel); subscribe() } }, 3000)
      }
    })
}

export function startChatRealtime(onCatchUp) {
  stopChatRealtime()
  extraCatchUp = onCatchUp ?? null
  active = true
  subscribe()
  pollTimer = setInterval(catchUp, 20000)
  document.addEventListener('visibilitychange', onVisible)
}

export function stopChatRealtime() {
  active = false
  clearTimeout(workTimer); clearTimeout(retryTimer); clearInterval(pollTimer)
  document.removeEventListener('visibilitychange', onVisible)
  if (channel) { supabase.removeChannel(channel); channel = null }
}
