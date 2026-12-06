// chat: direct-message pairs, messages and "last read" markers (simulated; nothing is sent to a server).
// Conversation ids: channels are `ch-<projectId>-internal|updates`, DMs are `dm-<userA>-<userB>` (sorted).
import { ago } from './utils'

export const DMS = [
  { id: 'dm-u1-u2', user_ids: ['u1', 'u2'] }, // Aarav ↔ Priya
  { id: 'dm-u2-u4', user_ids: ['u2', 'u4'] }, // Priya ↔ Sneha
  { id: 'dm-u3-u5', user_ids: ['u3', 'u5'] }, // Rohan ↔ Kabir
  { id: 'dm-u2-u7', user_ids: ['u2', 'u7'] }, // Priya (Project Lead) ↔ Meera (client)
  { id: 'dm-u3-u8', user_ids: ['u3', 'u8'] }, // Rohan (Project Lead) ↔ Daniel (client)
]

const M = (id, conversation_id, sender_id, body, at) => ({ id, conversation_id, sender_id, body, at })

export const MESSAGES = [
  // ── Lumen · #project-internal (Admin + Developers) ─────────────
  M('cm1', 'ch-p1-internal', 'u1', 'Morning all. Checkout (LUM-2) goes to the client for UAT today, so what’s left before it can go?', ago({ d: 1, h: 3 })),
  M('cm2', 'ch-p1-internal', 'u2', 'Only the shipping-method selector. I’ll push it to staging by noon.', ago({ d: 1, h: 2, m: 40 })),
  M('cm3', 'ch-p1-internal', 'u4', 'Wishlist (LUM-3) is ready too. I’ll move it to UAT after lunch.', ago({ d: 1, h: 1 })),
  M('cm4', 'ch-p1-internal', 'u3', 'FYI the coupon rounding bug (LUM-5) is in code review. Priya, can you take a look when you have a minute?', ago({ h: 4 })),
  M('cm5', 'ch-p1-internal', 'u2', 'On it. Will review before standup.', ago({ h: 3, m: 30 })),
  M('cm6', 'ch-p1-internal', 'u3', 'Staging deploy is green, ready for review.', ago({ m: 38 })),
  // ── Lumen · #project-updates (client-facing) ──────────────────
  M('cm7', 'ch-p1-updates', 'u2', 'Hi Meera, quick update: the redesigned checkout (LUM-2) is on the way to you for review this week.', ago({ d: 2 })),
  M('cm8', 'ch-p1-updates', 'u7', 'Great, thanks Priya. We’re keen to see the guest checkout flow.', ago({ d: 1, h: 23 })),
  M('cm9', 'ch-p1-updates', 'u1', 'Reminder: our fortnightly sync is tomorrow at 11:00.', ago({ d: 1, h: 4 })),
  M('cm10', 'ch-p1-updates', 'u2', 'Checkout preview is live on staging. Have a look when you can.', ago({ h: 9 })),
  // ── Northwind ───────────────────────────────────────────────────
  M('cm11', 'ch-p2-internal', 'u3', 'Driver assignment (NWD-2) is in UAT. GPS drift fix (NWD-3) still needs QA.', ago({ h: 6 })),
  M('cm12', 'ch-p2-internal', 'u5', 'I’ll run the QA pass on NWD-3 this afternoon.', ago({ h: 5, m: 20 })),
  M('cm13', 'ch-p2-updates', 'u3', 'Hi Daniel, the driver assignment workflow is ready for your review.', ago({ h: 2 })),
  M('cm14', 'ch-p2-updates', 'u8', 'Thanks Rohan. Our dispatchers will try it tomorrow morning.', ago({ h: 1, m: 10 })),
  // ── Internal products ───────────────────────────────────────────
  M('cm15', 'ch-p3-internal', 'u2', 'Funnel builder v1 demo on Friday. CSV export (ATL-2) is in review.', ago({ d: 1, h: 5 })),
  M('cm16', 'ch-p3-internal', 'u6', 'I’ll have the dark-mode tokens (ATL-4) ready by then.', ago({ d: 1, h: 4 })),
  M('cm17', 'ch-p4-internal', 'u5', 'Lead pipeline kanban (PLS-1) is coming together. Import next.', ago({ d: 2, h: 2 })),
  // ── Harbor (archived: history only) ────────────────────────────
  M('cm18', 'ch-p5-updates', 'u4', 'Harbor app is live on both stores. Thank you for the great collaboration!', ago({ d: 60 })),
  M('cm19', 'ch-p5-updates', 'u9', 'Thank you all. Wonderful work!', ago({ d: 60 })),
  // ── Direct messages ─────────────────────────────────────────────
  M('cm20', 'dm-u1-u2', 'u1', 'Can you join the Lumen sync tomorrow? Meera will want a checkout walkthrough.', ago({ h: 20 })),
  M('cm21', 'dm-u1-u2', 'u2', 'Sure, I’ll prep a short demo.', ago({ h: 19, m: 30 })),
  M('cm22', 'dm-u2-u4', 'u2', 'Sneha, can you pair on the wishlist API tomorrow?', ago({ h: 7 })),
  M('cm23', 'dm-u2-u4', 'u4', 'Yes, I’m free after 3.', ago({ h: 6, m: 40 })),
  M('cm24', 'dm-u3-u5', 'u3', 'Kabir, are the staging secrets rotated?', ago({ d: 1 })),
  M('cm25', 'dm-u3-u5', 'u5', 'Done yesterday. Keys are in the vault.', ago({ h: 23 })),
  M('cm26', 'dm-u2-u7', 'u7', 'Hi Priya, could we add a size guide to the product pages later on?', ago({ d: 1, h: 2 })),
  M('cm27', 'dm-u2-u7', 'u2', 'Good idea, Meera. I’ll note it for the next sprint and share a plan.', ago({ d: 1, h: 1 })),
  M('cm28', 'dm-u3-u8', 'u8', 'Rohan, is the export of delivery history coming soon (NWD-4)?', ago({ h: 3 })),
]

// Explicit "last read" overrides so the demo opens with a few unread indicators.
// Everyone else starts fully caught up (see chatStore → seedReads).
export const UNREAD_OVERRIDES = [
  { user_id: 'u2', conversation_id: 'ch-p1-internal', at: ago({ h: 1 }) }, // Priya: LUM-5 note + staging deploy unread
  { user_id: 'u7', conversation_id: 'ch-p1-updates', at: ago({ h: 10 }) }, // Meera: preview-is-live message unread
  { user_id: 'u1', conversation_id: 'ch-p2-internal', at: ago({ h: 7 }) }, // Aarav: two unread
  { user_id: 'u3', conversation_id: 'dm-u3-u8', at: ago({ h: 4 }) }, // Rohan: Daniel's question unread
  { user_id: 'u8', conversation_id: 'ch-p2-updates', at: ago({ h: 3 }) }, // Daniel: Rohan's note unread
]
