// Recent activity feed + notifications (simulated; nothing is pushed by a server)
// visible_to_client: controls whether the Client's scoped feed may show the entry.
import { ago } from './utils'

const A = (id, project_id, actor_id, text, task_key, at, visible_to_client, extra = {}) => ({ id, project_id, actor_id, text, task_key, at, visible_to_client, ...extra })

const ACTIVITY_RAW = [
  A('a1', 'p1', 'u2', 'moved to UAT', 'LUM-2', ago({ m: 14 }), true, { to: 'UAT' }),
  A('a2', 'p1', 'u2', 'requested code review on', 'LUM-5', ago({ m: 52 }), false),
  A('a3', 'p2', 'u3', 'moved to UAT', 'NWD-2', ago({ h: 2 }), true, { to: 'UAT' }),
  A('a4', 'p3', 'u4', 'opened a pull request for', 'ATL-2', ago({ h: 3 }), false),
  A('a5', 'p1', 'u4', 'moved to UAT', 'LUM-3', ago({ h: 5 }), true, { to: 'UAT' }),
  A('a6', 'p4', 'u5', 'started work on', 'PLS-1', ago({ h: 7 }), false),
  A('a7', 'p1', 'u7', 'reported', 'LUM-12', ago({ d: 1, h: 1 }), true, { kind: 'REPORTED' }),
  A('a8', 'p1', 'u1', 'approved the release of', 'LUM-1', ago({ d: 9 }), true, { kind: 'APPROVED', to: 'DONE' }),
  A('a10', 'p1', 'u2', 'Checkout preview is live on the staging site, ready for your review.', null, ago({ h: 9 }), true, { kind: 'UPDATE' }),
  A('a11', 'p1', 'u2', 'Milestone reached: 25% of deliverables approved.', null, ago({ d: 9, h: 1 }), true, { kind: 'MILESTONE', pct: 25 }),
  A('a12', 'p2', 'u3', 'Milestone reached: 25% of deliverables approved.', null, ago({ d: 12, h: 1 }), true, { kind: 'MILESTONE', pct: 25 }),
  A('a9', 'p2', 'u3', 'completed', 'NWD-6', ago({ d: 12 }), true, { to: 'DONE' }),
]

// Newest first (feeds render in array order)
export const ACTIVITY = ACTIVITY_RAW.sort((a, b) => new Date(b.at) - new Date(a.at))

const N = (id, type, title, body, at, read, audience, project_id) => ({ id, type, title, body, at, read, audience, project_id })

export const NOTIFICATIONS = [
  N('n1', 'UAT', 'Ready for your review', 'LUM-2 “Cart & checkout redesign” moved to UAT.', ago({ m: 14 }), false, ['CLIENT', 'ADMIN'], 'p1'),
  N('n2', 'CHAT', 'New message in #project-internal', 'Rohan: staging deploy is green, ready for review.', ago({ m: 38 }), false, ['ADMIN', 'DEV'], 'p1'),
  N('n3', 'UAT', 'Ready for your review', 'LUM-3 “Wishlist for logged-in shoppers” moved to UAT.', ago({ h: 5 }), false, ['CLIENT', 'ADMIN'], 'p1'),
  N('n4', 'TASK', 'Task assigned to you', 'LUM-5 “Fix coupon code rounding error” — code review requested.', ago({ h: 6 }), false, ['DEV'], 'p1'),
  N('n5', 'MEETING', 'Video sync invite', 'Aarav started a sync for Lumen Retail Storefront.', ago({ d: 1 }), true, ['ADMIN', 'DEV', 'CLIENT'], 'p1'),
  N('n6', 'APPROVAL', 'Approved by client', 'LUM-1 “Product catalog with faceted filters” was approved.', ago({ d: 9 }), true, ['ADMIN', 'DEV'], 'p1'),
  N('n7', 'CHAT', 'New message in #project-updates', 'Priya: checkout preview is live on staging.', ago({ h: 9 }), true, ['ADMIN', 'DEV', 'CLIENT'], 'p1'),
  N('n8', 'UAT', 'Ready for review', 'NWD-2 “Driver assignment workflow” moved to UAT.', ago({ h: 2 }), false, ['CLIENT', 'ADMIN'], 'p2'),
]
