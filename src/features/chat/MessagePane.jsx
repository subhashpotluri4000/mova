import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, X, PanelRight, Send, Lock, MessageSquareText } from 'lucide-react'
import { format, isToday, isYesterday } from 'date-fns'
import Avatar from '../../components/ui/Avatar'
import { PresenceAvatar, ChannelIcon, MessageText, TEAM_USER } from './chatBits'
import { MESSAGE_MAX } from '../../lib/chatRules'

const dayLabel = (iso) => { const d = new Date(iso); return isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'EEE, d MMM yyyy') }

/** Middle panel: header, history (auto-scrolls), typing indicator, composer. */
export default function MessagePane({ conv, other, otherPresence, items, typingName, links, canPost, blockedReason, onSend, onBack, onToggleInfo, infoOpen }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const scroller = useRef(null)
  const [sending, setSending] = useState(false)
  const boxRef = useRef(null)

  // Always land on the newest message, and follow new ones / the typing indicator.
  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight }, [conv.id, items.length, typingName])
  useEffect(() => { setText(''); setError('') }, [conv.id])

  const submit = async (e) => {
    e?.preventDefault()
    if (sending) return
    setSending(true)
    try {
      const res = await onSend(text) // instant in demo mode, a database save in real mode
      if (res.ok) { setText(''); setError(''); boxRef.current?.focus() } else setError(res.error)
    } finally { setSending(false) }
  }
  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) submit(e) }

  // Remember which messages were already there when this chat opened; only newer ones slide in.
  const seen = useRef({ conv: null, ids: new Set() })
  if (seen.current.conv !== conv.id) seen.current = { conv: conv.id, ids: new Set(items.map((x) => x.m.id)) }
  const fresh = items.filter((x) => !seen.current.ids.has(x.m.id))
  if (fresh.length > 5) fresh.forEach((x) => seen.current.ids.add(x.m.id)) // a big batch (first load) doesn't animate

  let lastDay = ''
  const status = conv.type === 'dm' ? ({ online: 'Online', away: 'Away', offline: 'Offline' }[otherPresence] ?? conv.description) : conv.description

  return (
    <section className="ap-chat__pane" aria-label={`Conversation: ${conv.name}`}>
      <header className="ap-chat__pane-head">
        <button className="ap-icon-btn ap-chat__back" onClick={onBack} aria-label="Back to conversations"><ArrowLeft size={19} /></button>
        {conv.type === 'dm' ? <PresenceAvatar user={other} size={38} /> : <ChannelIcon conv={conv} />}
        <div className="min-w-0">
          <h2 className="ap-chat__title">{conv.name}</h2>
          <div className="ap-chat__sub">{status}</div>
        </div>
        <button className={`ap-icon-btn ms-auto ${infoOpen ? 'is-on' : ''}`} onClick={onToggleInfo} aria-label={infoOpen ? 'Hide details' : 'Show details'} aria-pressed={infoOpen} title="Details"><PanelRight size={19} /></button>
        <button className="ap-icon-btn ap-chat__close" onClick={onBack} aria-label="Close chat" title="Close chat"><X size={19} /></button>
      </header>

      <div className="ap-chat__scroll" ref={scroller} role="log" aria-live="polite">
        {items.length === 0 ? (
          <div className="ap-chat__empty">
            <div className="ap-empty__icon"><MessageSquareText size={24} /></div>
            <h3>{conv.type === 'dm' ? `Start the conversation with ${other.name.split(' ')[0]}` : 'No messages yet'}</h3>
            <p>{canPost ? 'Say hello. Your message appears here straight away.' : blockedReason}</p>
          </div>
        ) : (
          items.map(({ m, view }) => {
            const day = dayLabel(m.at)
            const sep = day !== lastDay ? <div className="ap-chat__day" key={`d-${m.id}`}><span>{day}</span></div> : null
            lastDay = day
            return (
              <div key={m.id}>
                {sep}
                <div className={`ap-chat__msg ${view.mine ? 'is-mine' : ''} ${seen.current.ids.has(m.id) ? '' : 'is-new'}`}>
                  {!view.mine && <Avatar user={view.user ?? TEAM_USER} size={32} />}
                  <div className="ap-chat__bubble-wrap">
                    <div className="ap-chat__meta">
                      {!view.mine && <span className="ap-chat__who">{view.name}</span>}
                      <time dateTime={m.at}>{format(new Date(m.at), 'h:mm a')}</time>
                    </div>
                    <div className="ap-chat__bubble"><MessageText body={m.body} links={links} /></div>
                  </div>
                </div>
              </div>
            )
          })
        )}
        {typingName && (
          <div className="ap-chat__typing" aria-live="polite">
            <span className="ap-chat__dots"><i /><i /><i /></span>{typingName} is typing…
          </div>
        )}
      </div>

      {canPost ? (
        <form className="ap-chat__composer" onSubmit={submit}>
          {error && <div className="ap-chat__error" role="alert">{error}</div>}
          <div className="ap-chat__composer-row">
            <textarea
              ref={boxRef}
              className="form-control"
              rows={1}
              placeholder={`Message ${conv.type === 'dm' ? conv.name : conv.name}`}
              value={text}
              maxLength={MESSAGE_MAX + 200}
              onChange={(e) => { setText(e.target.value); if (error) setError('') }}
              onKeyDown={onKey}
              aria-label="Message"
            />
            <button className="btn btn-primary ap-chat__send" type="submit" aria-label="Send message" disabled={sending}><Send size={17} /><span className="ap-hide-mobile">Send</span></button>
          </div>
          {text.length > MESSAGE_MAX - 200 && <div className="ap-chat__count">{text.length}/{MESSAGE_MAX}</div>}
        </form>
      ) : (
        <div className="ap-chat__readonly"><Lock size={15} /> {blockedReason}</div>
      )}
    </section>
  )
}
