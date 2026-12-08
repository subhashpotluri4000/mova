// Live chat and notifications (Phase 5, pieces 2 and 3). While a real person is signed in, the database tells the browser the moment a
// new message arrives, so nobody has to refresh. The database only sends messages this person may read
// (the same row security as normal reads), so a client never receives an internal message.
import { supabase } from './supabase'
import { useChatStore } from '../store/chatStore'
import { fromMessageRow } from './realData'
import { useNotificationsStore } from '../store/notificationsStore'

let channel = null

export function startChatRealtime() {
  stopChatRealtime()
  channel = supabase
    .channel('mova-chat')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
      useChatStore.getState().receive(payload.new)
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
      useNotificationsStore.getState().receive(payload.new)
    })
    .subscribe((status) => {
      // After a dropped connection comes back, fetch anything missed in the meantime.
      if (status === 'SUBSCRIBED') useChatStore.getState().refresh()
    })
}

export function stopChatRealtime() {
  if (channel) { supabase.removeChannel(channel); channel = null }
}

export { fromMessageRow }
