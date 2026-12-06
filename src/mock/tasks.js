// sprints, tasks, task_time_logs — Spec §3.1
// Field names stay snake_case so they line up 1:1 with the future API/DB.
import { addDays, format } from 'date-fns'
import { ago } from './utils'
import { defaultClientVisibility } from '../lib/constants'

export const SPRINTS = [
  { id: 's1', project_id: 'p1', name: 'Sprint 14 · Checkout & Catalog', goal: 'Ship redesigned checkout and wishlist to UAT', starts_at: ago({ d: 8 }), ends_at: ago({ d: -6 }), state: 'ACTIVE' },
  { id: 's2', project_id: 'p1', name: 'Sprint 15 · Loyalty & Search', goal: 'Loyalty dashboard and search autocomplete', starts_at: ago({ d: -6 }), ends_at: ago({ d: -20 }), state: 'PLANNED' },
  { id: 's3', project_id: 'p2', name: 'Sprint 8 · Dispatch Board', goal: 'Live dispatch board and driver assignment', starts_at: ago({ d: 5 }), ends_at: ago({ d: -9 }), state: 'ACTIVE' },
  { id: 's4', project_id: 'p3', name: 'Sprint 21 · Funnels', goal: 'Funnel builder and CSV export', starts_at: ago({ d: 3 }), ends_at: ago({ d: -11 }), state: 'ACTIVE' },
  { id: 's5', project_id: 'p4', name: 'Sprint 12 · Pipeline', goal: 'Lead pipeline view and import', starts_at: ago({ d: 2 }), ends_at: ago({ d: -12 }), state: 'ACTIVE' },
]

const T = (id, key, project_id, sprint_id, title, status, priority, tag, assignee_id, reporter_id, estimated_hours, age, o = {}) => ({
  id, key, project_id, sprint_id, title,
  description: o.description ?? '',
  status, priority, tag,
  is_visible_to_client: o.visible ?? defaultClientVisibility(tag), // Spec §4.2
  reporter_id, assignee_id, estimated_hours,
  created_at: ago({ d: age }),
  approved_at: status === 'DONE' && o.approvedDaysAgo !== undefined ? ago({ d: o.approvedDaysAgo }) : null,
  pr_url: o.pr ?? null, // links only — no Git automation (Spec §1.2)
})

const CHECKOUT_MD = `## Goal
Rebuild the checkout as a **single-page, 3-step flow**.

\`\`\`json
{ "steps": ["address", "shipping", "payment"], "guestCheckout": true }
\`\`\`

\`\`\`sql
ALTER TABLE orders ADD COLUMN checkout_session_id CHAR(26) NULL;
\`\`\``

const RAW_TASKS = [
  // ── p1 · Lumen Retail Storefront ─────────────────────────────
  T('t1', 'LUM-1', 'p1', 's1', 'Product catalog with faceted filters', 'DONE', 'HIGH', 'FEATURE', 'u4', 'u2', 24, 30, { approvedDaysAgo: 9 }),
  T('t2', 'LUM-2', 'p1', 's1', 'Cart & checkout redesign', 'UAT', 'CRITICAL', 'FEATURE', 'u2', 'u1', 32, 21, { description: CHECKOUT_MD, pr: 'https://git.example.com/lumen/storefront/pull/214' }),
  T('t3', 'LUM-3', 'p1', 's1', 'Wishlist for logged-in shoppers', 'UAT', 'MEDIUM', 'FEATURE', 'u4', 'u2', 12, 16),
  T('t4', 'LUM-4', 'p1', 's1', 'Order tracking page', 'IN_PROGRESS', 'HIGH', 'FEATURE', 'u3', 'u2', 16, 10),
  T('t5', 'LUM-5', 'p1', 's1', 'Fix coupon code rounding error', 'CODE_REVIEW', 'HIGH', 'BUG', 'u2', 'u1', 3, 4, { pr: 'https://git.example.com/lumen/storefront/pull/219' }),
  T('t6', 'LUM-6', 'p1', 's1', 'Hotfix: payment webhook retries', 'DONE', 'CRITICAL', 'HOTFIX', 'u3', 'u1', 4, 7, { approvedDaysAgo: 6 }),
  T('t7', 'LUM-7', 'p1', null, 'Upgrade dependencies to latest minor versions', 'BACKLOG', 'LOW', 'CHORE', 'u4', 'u2', 5, 12),
  T('t8', 'LUM-8', 'p1', 's2', 'Loyalty points dashboard', 'BACKLOG', 'MEDIUM', 'FEATURE', null, 'u1', 20, 9),
  T('t9', 'LUM-9', 'p1', 's2', 'Search autocomplete', 'IN_PROGRESS', 'MEDIUM', 'FEATURE', 'u4', 'u2', 14, 8),
  T('t10', 'LUM-10', 'p1', 's1', 'Image CDN migration', 'CODE_REVIEW', 'MEDIUM', 'CHORE', 'u3', 'u2', 8, 11),
  T('t11', 'LUM-11', 'p1', null, 'Email receipts redesign', 'DONE', 'LOW', 'FEATURE', 'u4', 'u1', 10, 40, { approvedDaysAgo: 22 }),
  T('t12', 'LUM-12', 'p1', null, 'Mobile nav accessibility issue', 'BACKLOG', 'MEDIUM', 'BUG', 'u4', 'u7', 4, 3, { visible: true }), // client-reported → intentionally visible

  // ── p2 · Northwind Fleet Portal ──────────────────────────────
  T('t13', 'NWD-1', 'p2', 's3', 'Live dispatch board', 'IN_PROGRESS', 'HIGH', 'FEATURE', 'u3', 'u1', 30, 12),
  T('t14', 'NWD-2', 'p2', 's3', 'Driver assignment workflow', 'UAT', 'HIGH', 'FEATURE', 'u3', 'u1', 18, 14),
  T('t15', 'NWD-3', 'p2', 's3', 'Fix GPS drift on map markers', 'CODE_REVIEW', 'MEDIUM', 'BUG', 'u5', 'u3', 6, 5),
  T('t16', 'NWD-4', 'p2', null, 'Delivery history export', 'BACKLOG', 'LOW', 'FEATURE', null, 'u8', 10, 6),
  T('t17', 'NWD-5', 'p2', null, 'Rotate staging secrets', 'BACKLOG', 'MEDIUM', 'CHORE', 'u5', 'u5', 2, 2),
  T('t18', 'NWD-6', 'p2', 's3', 'Role-based dashboards for dispatchers', 'DONE', 'HIGH', 'FEATURE', 'u3', 'u1', 22, 35, { approvedDaysAgo: 12 }),

  // ── p3 · Atlas Analytics (internal SaaS) ─────────────────────
  T('t19', 'ATL-1', 'p3', 's4', 'Funnel builder v1', 'IN_PROGRESS', 'HIGH', 'FEATURE', 'u2', 'u1', 28, 9),
  T('t20', 'ATL-2', 'p3', 's4', 'CSV export for saved reports', 'CODE_REVIEW', 'MEDIUM', 'FEATURE', 'u4', 'u2', 9, 7),
  T('t21', 'ATL-3', 'p3', 's4', 'Fix timezone offset in cohort chart', 'IN_PROGRESS', 'HIGH', 'BUG', 'u5', 'u2', 4, 3),
  T('t22', 'ATL-4', 'p3', null, 'Design tokens for dark mode', 'BACKLOG', 'LOW', 'CHORE', 'u6', 'u6', 8, 14),
  T('t23', 'ATL-5', 'p3', 's4', 'Onboarding checklist', 'UAT', 'MEDIUM', 'FEATURE', 'u6', 'u1', 6, 11),

  // ── p4 · Pulse CRM (internal SaaS) ───────────────────────────
  T('t24', 'PLS-1', 'p4', 's5', 'Lead pipeline kanban', 'IN_PROGRESS', 'HIGH', 'FEATURE', 'u5', 'u1', 26, 8),
  T('t25', 'PLS-2', 'p4', 's5', 'CSV lead import', 'BACKLOG', 'MEDIUM', 'FEATURE', 'u3', 'u5', 12, 5),
]

// due_date is a plain calendar date (yyyy-MM-dd), set relative to today so the demo always has a mix of overdue / upcoming work
const day = (n) => format(addDays(new Date(), n), 'yyyy-MM-dd')
const DUE = { t1: -9, t2: 3, t3: 5, t4: 2, t5: -1, t6: -6, t8: 14, t9: 7, t10: 1, t11: -22, t12: 6, t13: 4, t14: 2, t15: -2, t17: 3, t18: -12, t19: 9, t20: 5, t21: 1, t23: 2, t24: 6, t25: 12 }

// What the CLIENT is allowed to read about a task (the internal `description` is never shown to clients).
const CLIENT_DESC = {
  t1: 'Shoppers can browse the full catalog and narrow it by size, colour, price and brand.',
  t2: 'A faster, simpler checkout: address, delivery and payment in three clear steps, with guest checkout. Please try it on the preview site and tell us if anything feels off.',
  t3: 'Signed-in shoppers can save products to a wishlist and come back to them later.',
  t4: 'A page where customers can follow their order from dispatch to delivery.',
  t8: 'A page showing each customer’s loyalty points and rewards.',
  t9: 'Search suggestions appear as shoppers type, to help them find products faster.',
  t11: 'Order receipts redesigned to match your brand.',
  t12: 'You reported an accessibility issue with the mobile menu. We’ve scheduled it.',
  t13: 'A live board that shows every delivery and driver on one screen.',
  t14: 'Dispatchers can assign a driver to a delivery in a couple of clicks. Please review the flow with a few real deliveries.',
  t16: 'Download your delivery history as a spreadsheet.',
  t18: 'Each dispatcher sees a dashboard tailored to their role.',
}
// Display-only mock attachment info for items sent for review (no real files exist in this prototype)
const CLIENT_ATTACH = {
  t2: [{ name: 'Checkout preview link', note: 'Preview site · staging' }, { name: 'Checkout-flow-walkthrough.pdf', note: 'PDF · 1.8 MB' }],
  t3: [{ name: 'Wishlist-screens.pdf', note: 'PDF · 920 KB' }],
  t14: [{ name: 'Driver-assignment-demo.mp4', note: 'Video · 14 MB' }, { name: 'Test-deliveries.xlsx', note: 'Spreadsheet · 38 KB' }],
}
export const TASKS = RAW_TASKS.map((t) => ({
  ...t,
  due_date: t.id in DUE ? day(DUE[t.id]) : null,
  updated_at: t.created_at,
  client_description: CLIENT_DESC[t.id] ?? '',
  client_attachments: CLIENT_ATTACH[t.id] ?? [],
}))

const L = (id, task_id, user_id, hours_spent, is_billable, daysAgo, description = '') => ({ id, task_id, user_id, hours_spent, is_billable, description, logged_at: ago({ d: daysAgo, h: 2 }) })

export const TIME_LOGS = [
  L('l1', 't2', 'u2', 6.5, true, 0, 'Checkout step 2 layout and validation'), L('l2', 't2', 'u2', 5, true, 1, 'Shipping method selector'), L('l3', 't3', 'u4', 4, true, 0, 'Wishlist API integration'), L('l4', 't4', 'u3', 5.5, true, 1, 'Order tracking timeline component'),
  L('l5', 't5', 'u2', 2, true, 2, 'Reproduced and fixed rounding bug'), L('l6', 't10', 'u3', 3, false, 2, 'Image CDN config and cache rules'), L('l7', 't9', 'u4', 6, true, 3, 'Autocomplete debounce and API wiring'), L('l8', 't13', 'u3', 7, true, 1, 'Dispatch board websocket mock and layout'),
  L('l9', 't14', 'u3', 4.5, true, 3, 'Driver assignment modal'), L('l10', 't15', 'u5', 3, true, 2, 'Investigated GPS drift filtering'), L('l11', 't19', 'u2', 5, false, 1, 'Funnel builder step editor'), L('l12', 't20', 'u4', 3.5, false, 2, 'CSV export streaming'),
  L('l13', 't21', 'u5', 2.5, false, 0, 'Timezone offset fix and tests'), L('l14', 't24', 'u5', 6, false, 1, 'Pipeline column drag handling'), L('l15', 't17', 'u5', 1.5, false, 4, 'Rotated staging keys'), L('l16', 't1', 'u4', 8, true, 14, 'Catalog filters and URL state'),
  L('l17', 't7', 'u4', 1, false, 5, 'Dependency audit'),
]
