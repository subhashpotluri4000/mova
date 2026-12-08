// Live chat and notifications (Phase 5, pieces 2 and 3). While a real person is signed in, the database tells the browser the moment a
// new message arrives, so nobody has to refresh. The database only sends messages this person may read
// (the same row security as normal reads), so a client never receives an internal message.
import { supabase } from './supabase'
import { useChatStore } from '../store/chatStore'
import { fromMessageRow } from './realData'
import { useNotificationsStore } from '../store/notificationsStore'
import { useTasksStore } from '../store/tasksStore'

let channel = null
let workTimer = null

// Tasks or their history changed somewhere: fetch them again shortly (bursts of changes become one fetch).
// The database only sends / returns what this person may see, so a client never learns about hidden tasks.
function scheduleWorkRefresh() {
  clearTimeout(workTimer)
  workTimer = setTimeout(() => useTasksStore.getState().refreshWork(), 400)
}

export function startChatRealtime() {
  stopChatRealtime()
  channel = supabase
    .channel('mova-chat')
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
      // After a dropped connection comes back, fetch anything missed in the meantime.
      if (status === 'SUBSCRIBED') { useChatStore.getState().refresh(); useTasksStore.getState().refreshWork() }
    })
}

export function stopChatRealtime() {
  clearTimeout(workTimer)
  if (channel) { supabase.removeChannel(channel); channel = null }
}

export { fromMessageRow }
