// users — Spec §3.1: id, email, name, role (ADMIN | DEV | CLIENT), created_at
// (password_hash intentionally absent: there is no real auth in this prototype)
import { ago } from './utils'

export const USERS = [
  { id: 'u1', name: 'Aarav Mehta', email: 'aarav@mova.agency', role: 'ADMIN', title: 'Agency Director', color: '#0d8a6c', presence: 'online', created_at: ago({ d: 640 }) },
  { id: 'u2', name: 'Priya Nair', email: 'priya@mova.agency', role: 'DEV', title: 'Senior Full-Stack Developer', color: '#0d9488', presence: 'online', created_at: ago({ d: 610 }) },
  { id: 'u3', name: 'Rohan Das', email: 'rohan@mova.agency', role: 'DEV', title: 'Backend Engineer', color: '#e11d48', presence: 'away', created_at: ago({ d: 540 }) },
  { id: 'u4', name: 'Sneha Iyer', email: 'sneha@mova.agency', role: 'DEV', title: 'Frontend Engineer', color: '#d97706', presence: 'online', created_at: ago({ d: 420 }) },
  { id: 'u5', name: 'Kabir Shah', email: 'kabir@mova.agency', role: 'DEV', title: 'DevOps & QA Engineer', color: '#0284c7', presence: 'offline', created_at: ago({ d: 300 }) },
  { id: 'u6', name: 'Ananya Rao', email: 'ananya@mova.agency', role: 'DEV', title: 'Product Designer', color: '#7c3aed', presence: 'online', created_at: ago({ d: 210 }) },
  { id: 'u7', name: 'Meera Kapoor', email: 'meera@lumenretail.com', role: 'CLIENT', title: 'Head of E-commerce', company: 'Lumen Retail', color: '#be185d', presence: 'online', created_at: ago({ d: 120 }) },
  { id: 'u8', name: 'Daniel Brooks', email: 'daniel@northwindlogistics.com', role: 'CLIENT', title: 'Operations Director', company: 'Northwind Logistics', color: '#475569', presence: 'away', created_at: ago({ d: 95 }) },
  { id: 'u9', name: 'Elena Rossi', email: 'elena@harborco.com', role: 'CLIENT', title: 'Product Owner', company: 'Harbor & Co.', color: '#15803d', presence: 'offline', created_at: ago({ d: 400 }) },
]

// One demo persona per role for the mock sign-in + role switcher
export const PERSONAS = { ADMIN: 'u1', DEV: 'u2', CLIENT: 'u7' }

export const PERSONA_BLURBS = {
  ADMIN: 'Provisions projects, allocates members, sees billable reports.',
  DEV: 'Works the Kanban board, logs hours, chats internally.',
  CLIENT: 'Sees a scoped portal, approves UAT, never sees dev chatter.',
}
