// meetings (simulated): scheduled / live / ended video syncs, plus each meeting's own chat.
// Meeting chat is separate from the Phase 4 project chat.
import { ago } from './utils'

const later = ({ d = 0, h = 0, m = 0 } = {}) => new Date(Date.now() + d * 86400000 + h * 3600000 + m * 60000).toISOString()
const at = (h, m = 0, dayOffset = 0) => { const t = new Date(Date.now() + dayOffset * 86400000); t.setHours(h, m, 0, 0); return t.toISOString() }

export const MEETINGS = [
  { id: 'mt1', project_id: 'p1', title: 'Checkout UAT walkthrough', description: 'Walk Meera through the redesigned checkout (LUM-2) and collect feedback before approval.', organizer_id: 'u2', starts_at: ago({ m: 12 }), duration_min: 45, status: 'LIVE', participant_ids: ['u2', 'u1', 'u4', 'u7'] },
  { id: 'mt2', project_id: 'p1', title: 'Fortnightly client sync', description: 'Progress, upcoming deliverables and open questions.', organizer_id: 'u1', starts_at: at(11, 0, 1), duration_min: 30, status: 'SCHEDULED', participant_ids: ['u1', 'u2', 'u7'] },
  { id: 'mt3', project_id: 'p1', title: 'Release readiness (internal)', description: 'Go / no-go checklist for the next Lumen release. Internal team only.', organizer_id: 'u2', starts_at: later({ h: 3 }), duration_min: 30, status: 'SCHEDULED', participant_ids: ['u2', 'u1', 'u3', 'u4'] },
  { id: 'mt4', project_id: 'p2', title: 'Driver app review', description: 'Review the driver assignment workflow (NWD-2) with the Northwind operations team.', organizer_id: 'u3', starts_at: at(15, 30, 2), duration_min: 60, status: 'SCHEDULED', participant_ids: ['u3', 'u5', 'u1', 'u8'] },
  { id: 'mt5', project_id: 'p2', title: 'Weekly delivery sync', description: 'Weekly check-in on dispatch features.', organizer_id: 'u3', starts_at: ago({ d: 1, h: 2 }), duration_min: 30, status: 'ENDED', participant_ids: ['u3', 'u1', 'u8'] },
  { id: 'mt6', project_id: 'p3', title: 'Atlas funnel builder demo prep', description: 'Dry run for Friday’s demo.', organizer_id: 'u2', starts_at: at(16, 0, 1), duration_min: 30, status: 'SCHEDULED', participant_ids: ['u2', 'u6', 'u1'] },
  { id: 'mt7', project_id: 'p5', title: 'Harbor handover call', description: 'Final handover of the Harbor app and documentation.', organizer_id: 'u4', starts_at: ago({ d: 62 }), duration_min: 45, status: 'ENDED', participant_ids: ['u4', 'u1', 'u9'] },
]

const M = (id, meeting_id, sender_id, body, at) => ({ id, meeting_id, sender_id, body, at })
export const MEETING_MESSAGES = [
  M('mm1', 'mt1', 'u2', 'Welcome everyone. I’ll share the staging link in a moment.', ago({ m: 10 })),
  M('mm2', 'mt1', 'u7', 'Thanks Priya, we can see the checkout page.', ago({ m: 8 })),
  M('mm3', 'mt1', 'u1', 'Quick note: guest checkout is the part we most want feedback on.', ago({ m: 6 })),
  M('mm4', 'mt5', 'u3', 'Thanks all. Notes are in the project channel.', ago({ d: 1, h: 1, m: 40 })),
]
