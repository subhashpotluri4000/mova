import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MessagesSquare } from 'lucide-react'
import { useCurrentUser } from '../../store/selectors'
import { useProjectsStore } from '../../store/projectsStore'
import { useChatStore } from '../../store/chatStore'
import { useUiStore } from '../../store/uiStore'
import { accessibleConversations, openConversation, canPost, dmPeers, leadOf, senderView } from '../../lib/chatRules'
import { USERS } from '../../mock/users'
import { ROLES } from '../../lib/permissions'
import ForbiddenPage from '../../pages/ForbiddenPage'
import NotFoundPage from '../../pages/NotFoundPage'
import ConversationList from './ConversationList'
import MessagePane from './MessagePane'
import InfoPanel from './InfoPanel'
import NewMessageModal from './NewMessageModal'
import { useTaskLinks } from './chatBits'

/**
 * /chat and /chat/:convId — three panels (list · messages · details). On phones only one is visible at a time:
 * the list, or the open conversation. Every conversation shown here comes from chatRules, never from raw data.
 */
export default function ChatPage() {
  const { convId } = useParams()
  const navigate = useNavigate()
  const me = useCurrentUser()
  const projects = useProjectsStore((s) => s.projects)
  const members = useProjectsStore((s) => s.members)
  const { dms, messages, reads, typing, presence } = useChatStore()
  const send = useChatStore((s) => s.send)
  const markRead = useChatStore((s) => s.markRead)
  const startDm = useChatStore((s) => s.startDm)
  const pushToast = useUiStore((s) => s.pushToast)
  const [infoOpen, setInfoOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 1200)
  const [composing, setComposing] = useState(false)
  const links = useTaskLinks(me)

  const ctx = useMemo(() => ({ users: USERS, projects, members, dms }), [projects, members, dms])
  const convs = useMemo(() => accessibleConversations(me, ctx), [me, ctx])
  const access = convId ? openConversation(me, convId, ctx) : null
  const conv = access?.conv ?? null

  // Fake presence changes while the chat page is open
  useEffect(() => useChatStore.getState().startPresenceSim(), [])
  // Real chat: catch up on anything sent while this page was closed
  useEffect(() => { useChatStore.getState().refresh() }, [])

  const byConv = useMemo(() => {
    const map = new Map()
    messages.forEach((m) => { const l = map.get(m.conversation_id); if (l) l.push(m); else map.set(m.conversation_id, [m]) })
    return map
  }, [messages])

  const leadFor = (c) => (c.project_id ? leadOf(c.project_id, { members, users: USERS })?.id : c.other_id)
  const view = (m, c) => senderView(USERS.find((u) => u.id === m.sender_id), me, leadFor(c))

  const rows = useMemo(() => {
    const list = convs.map((c) => {
      const msgs = byConv.get(c.id) ?? []
      const lastM = msgs[msgs.length - 1]
      const lastRead = reads.find((r) => r.user_id === me.id && r.conversation_id === c.id)?.at
      const unread = msgs.filter((m) => m.sender_id !== me.id && (!lastRead || m.at > lastRead)).length
      const who = lastM ? senderView(USERS.find((u) => u.id === lastM.sender_id), me, leadFor(c)) : null
      return { conv: c, hay: msgs.map((m) => m.body).join(' \n '), other: c.type === 'dm' ? USERS.find((u) => u.id === c.other_id) : null, last: lastM && { at: lastM.at, body: lastM.body, who: c.type === 'dm' ? (who.mine ? 'You' : '') : who.name }, unread }
    })
    return list.sort((a, b) => (b.last?.at ?? '').localeCompare(a.last?.at ?? ''))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [convs, byConv, reads, me, members])

  // Opening a conversation (or receiving a message while it's open) marks it read
  const count = conv ? (byConv.get(conv.id)?.length ?? 0) : 0
  useEffect(() => { if (conv) markRead(conv.id) }, [conv?.id, count, markRead]) // eslint-disable-line react-hooks/exhaustive-deps

  const canNew = dmPeers(me, ctx).length > 0

  if (convId && !conv) return access?.status === 403 ? <ForbiddenPage message="That conversation isn’t available to your account." /> : <NotFoundPage />

  const items = conv ? (byConv.get(conv.id) ?? []).map((m) => ({ m, view: view(m, conv) })) : []
  const other = conv?.type === 'dm' ? USERS.find((u) => u.id === conv.other_id) : null
  const gate = conv ? canPost(me, conv) : null
  const typingUser = conv && typing[conv.id] ? USERS.find((u) => u.id === typing[conv.id]) : null
  const typingName = typingUser ? senderView(typingUser, me, leadFor(conv)).name : ''

  // Who the details panel may list. Clients: their Project Lead and their own company only.
  let project = null, people = [], projectHref = null
  if (conv?.project_id) {
    project = conv.project
    const mem = members.filter((m) => m.project_id === project.id).map((m) => USERS.find((u) => u.id === m.user_id)).filter(Boolean)
    people = conv.kind === 'internal' ? mem.filter((u) => u.role !== ROLES.CLIENT) : me.role === ROLES.CLIENT ? mem.filter((u) => u.role === ROLES.CLIENT || u.id === leadFor(conv)) : mem
    projectHref = me.role === ROLES.CLIENT ? `/portal/${project.slug}` : `/projects/${project.slug}/overview`
  } else if (conv?.type === 'dm' && me.role !== ROLES.CLIENT) {
    // shared project, for context
    const shared = projects.find((p) => members.some((m) => m.project_id === p.id && m.user_id === me.id) && members.some((m) => m.project_id === p.id && m.user_id === other.id)) ?? null
    project = shared; projectHref = shared ? `/projects/${shared.slug}/overview` : null
  } else if (conv?.type === 'dm') {
    project = projects.find((p) => p.status === 'ACTIVE' && members.some((m) => m.project_id === p.id && m.user_id === me.id) && members.some((m) => m.project_id === p.id && m.user_id === other.id && m.is_project_lead)) ?? null
    projectHref = project ? `/portal/${project.slug}` : null
  }

  const onSend = (text) => send(conv.id, text)
  const pick = (id) => {
    const r = startDm(id)
    setComposing(false)
    if (r.ok) navigate(`/chat/${r.id}`)
    else pushToast({ title: 'Couldn’t start that conversation', body: r.error, tone: 'danger' })
  }

  return (
    <div className={`ap-chat ${conv ? 'has-conv' : ''} ${infoOpen ? 'info-open' : ''}`}>
      <ConversationList rows={rows} activeId={conv?.id} onNew={() => setComposing(true)} canNew={canNew} />
      {conv ? (
        <>
          <MessagePane
            conv={conv} other={other} otherPresence={other ? (presence[other.id] ?? other.presence) : null}
            items={items} typingName={typingName} links={links}
            canPost={gate.ok} blockedReason={gate.reason}
            onSend={onSend} onBack={() => navigate('/chat')} onToggleInfo={() => setInfoOpen((v) => !v)} infoOpen={infoOpen}
          />
          {infoOpen && (
            <InfoPanel conv={conv} other={other} project={project} people={people} leadId={leadFor(conv)} viewer={me} projectHref={projectHref} onClose={() => setInfoOpen(false)} />
          )}
        </>
      ) : (
        <div className="ap-chat__placeholder">
          <div className="ap-empty__icon"><MessagesSquare size={24} /></div>
          <h3>Select a conversation</h3>
          <p>Pick a channel or a direct message on the left to read and reply.</p>
        </div>
      )}
      {composing && <NewMessageModal open onClose={() => setComposing(false)} peers={dmPeers(me, ctx)} me={me} onPick={pick} />}
    </div>
  )
}
