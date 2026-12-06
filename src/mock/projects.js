// projects + project_members — Spec §3.1
import { ago } from './utils'

export const PROJECTS = [
  { id: 'p1', name: 'Lumen Retail Storefront', slug: 'lumen-storefront', key: 'LUM', type: 'CLIENT_WORK', status: 'ACTIVE', client: 'Lumen Retail', color: '#be185d', description: 'Headless e-commerce storefront rebuild with faceted catalog, redesigned checkout and loyalty.', created_at: ago({ d: 118 }) },
  { id: 'p2', name: 'Northwind Fleet Portal', slug: 'northwind-fleet', key: 'NWD', type: 'CLIENT_WORK', status: 'ACTIVE', client: 'Northwind Logistics', color: '#475569', description: 'Fleet tracking and dispatch portal for regional logistics operators.', created_at: ago({ d: 92 }) },
  { id: 'p3', name: 'Atlas Analytics', slug: 'atlas-analytics', key: 'ATL', type: 'INTERNAL_SAAS', status: 'ACTIVE', client: null, color: '#4f46e5', description: 'Internal SaaS: product analytics dashboards for agency clients.', created_at: ago({ d: 260 }) },
  { id: 'p4', name: 'Pulse CRM', slug: 'pulse-crm', key: 'PLS', type: 'INTERNAL_SAAS', status: 'ACTIVE', client: null, color: '#0d9488', description: 'Internal SaaS: lightweight CRM and lead-tracking product.', created_at: ago({ d: 175 }) },
  { id: 'p5', name: 'Harbor Mobile App', slug: 'harbor-mobile', key: 'HBR', type: 'CLIENT_WORK', status: 'ARCHIVED', client: 'Harbor & Co.', color: '#15803d', description: 'Delivered booking app for Harbor & Co. — archived after launch.', created_at: ago({ d: 410 }) },
]

// is_project_lead is a DISPLAY LABEL only (agreed): it grants no extra permissions.
const m = (id, project_id, user_id, joinedDaysAgo, is_project_lead = false, role_override = null) => ({
  id, project_id, user_id, role_override, joined_at: ago({ d: joinedDaysAgo }), is_project_lead,
})

export const PROJECT_MEMBERS = [
  m('m1', 'p1', 'u1', 118), m('m2', 'p1', 'u2', 118, true), m('m3', 'p1', 'u3', 100), m('m4', 'p1', 'u4', 90), m('m5', 'p1', 'u7', 117),
  m('m6', 'p2', 'u1', 92), m('m7', 'p2', 'u3', 92, true), m('m8', 'p2', 'u5', 80), m('m9', 'p2', 'u8', 91),
  m('m10', 'p3', 'u1', 260), m('m11', 'p3', 'u2', 255, true), m('m12', 'p3', 'u4', 200), m('m13', 'p3', 'u5', 190), m('m14', 'p3', 'u6', 150),
  m('m15', 'p4', 'u1', 175), m('m16', 'p4', 'u5', 175, true), m('m17', 'p4', 'u6', 160), m('m18', 'p4', 'u3', 150),
  m('m19', 'p5', 'u1', 410), m('m20', 'p5', 'u4', 405, true), m('m21', 'p5', 'u9', 405),
]
