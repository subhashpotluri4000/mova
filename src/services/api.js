// ─────────────────────────────────────────────────────────────
// API layer — PREPARED, NOT CONNECTED.
// Nothing in the app calls a real server. Components talk to Zustand
// stores; later, each store action can swap its mock logic for one of
// the calls below with no UI changes.
// Endpoint paths mirror the product spec (§4.2, §4.4, §4.5).
// ─────────────────────────────────────────────────────────────
import axios from 'axios'

export const USE_MOCKS = true

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 10000,
  withCredentials: true, // future: HTTP-only refresh cookie
})

// Future: attach the 15-minute access token and handle 401/403 here.
http.interceptors.request.use((config) => config)
http.interceptors.response.use(
  (res) => res,
  (err) => Promise.reject(err),
)

/** Simulated network latency for mock actions (e.g. optimistic UI demos). */
export const mockDelay = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms))

export const endpoints = {
  projects: '/projects',
  projectMembers: (projectId) => `/projects/${projectId}/members`,
  tasks: '/tasks',
  taskStatus: (taskId) => `/tasks/${taskId}/status`, // PATCH — drag & drop
  taskTimeLogs: (taskId) => `/tasks/${taskId}/time-logs`,
  channels: (projectId) => `/projects/${projectId}/channels`,
  channelSocket: (channelId) => `/ws/channels/${channelId}`, // WebSocket
  videoRooms: '/video-rooms',
}
