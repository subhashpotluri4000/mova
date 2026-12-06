# MOVA — Agency Operations & Client Collaboration Platform
Frontend-only prototype (React + Vite, Bootstrap 5, Zustand, Axios stub).
No backend, database, auth server or real-time services — all data is mocked.

## Run locally
Requires Node.js 18+ (20+ recommended).

    npm install
    npm run dev        # http://localhost:5173
    npm run build      # production build into dist/
    npm run preview    # serve the production build

## Phase status
- Phase 0 — Foundation: done (audited)
- Phase 1 — Module A · Workspace & Project Management: done
- Phase 1.1 — MOVA rebrand + saved demo data (localStorage) + reset: done
- Phase 2 — Module B · Agile Task Management: done — Kanban board (drag-and-drop + Move menu), task create/edit/detail, backlog, sprints, time logging, time reports
- Phase 3 — Module C · Client Portal: done — client dashboard, four-stage portal board, approve / request changes, client-safe activity
- Phase 4 — Module D · Chat: done — three-panel chat, #project-internal / #project-updates channels, permitted DMs, unread, typing, presence, task references
- Phase 5 — Module E · Video Conferencing: done (this drop) — meetings list, create, lobby, simulated meeting room with participants and meeting chat
- Phase 6 — Polish & QA

## Structure
    src/app/            router
    src/design/         SCSS: Bootstrap overrides, tokens, layout, components
    src/components/ui/  reusable UI (Avatar, Badges, Card, Dropdown, Modal, Toasts, Tabs…)
    src/components/layout/  Sidebar, Topbar, BottomTabBar, role/project switchers, search, notifications
    src/components/guards/  RequireAuth, RequireAccess, <Can/>
    src/lib/            permissions.js (spec §4.1 matrix), constants, metrics, format
    src/mock/           seeded mock data (snake_case, mirrors spec §3.1)
    src/store/          Zustand stores + selectors (visibility/isolation rules)
    src/services/       Axios instance + endpoint map (prepared, unused)
    src/pages/          Login, Dashboard, 403, 404, module pages

## Demo notes
- Sign in as Admin, Developer or External Client; switch roles any time from the top bar.
- Session and sidebar state persist in localStorage. Clear it to reset.


## Saved demo data
Projects, members (incl. Project Lead label), status/archive changes and project activity are kept in the browser's localStorage (`mova:projects`, `mova:members`, `mova:activity`). The original mock data loads only when nothing valid is saved; corrupted or rule-breaking saved data is discarded automatically. Use **account menu → Reset demo data** to restore the original dataset. No backend is involved.

## Phase 2 notes
- Saved in the browser (localStorage): `mova:tasks`, `mova:sprints`, `mova:timelogs`, `mova:counters` (task-key counters), plus `mova:projects`, `mova:members`, `mova:activity` from Phase 1. Task data is saved and loaded as one set; if any part is invalid, the whole saved set is discarded and defaults load. **Account menu → Reset demo data** restores everything.
- Clients see no board, backlog, sprints, task detail or time pages (those routes return 403). The full Client Portal is Phase 3.
- Clients see only their Project Lead in Team and in activity; other internal people appear as "Project team".
- Drag-and-drop uses HTML5 drag events, which don't work on touch screens; use the card's Move menu there.

## Phase 3 notes
- Clients: Dashboard, Project Overview and `/portal/:slug` (Planned → In Progress → Ready for Review → Approved). Internal statuses map as BACKLOG→Planned, IN_PROGRESS and CODE_REVIEW→In Progress, UAT→Ready for Review, DONE→Approved.
- Approve (with confirmation) sets the task to DONE. Request Changes (feedback required) sets it to IN_PROGRESS and keeps the note in task history. Both are re-checked in the store: client role, own project, client-visible task, task in UAT, project not archived.
- New saved key: `mova:notifications`. New task fields: `client_description` (plain-language text clients read) and `client_attachments` (display-only mock info). Reset Demo Data clears everything.
- Clients see only the Project Lead by name; everyone else in client-facing activity appears as "Project team".
- Admin and Developer can open `/portal/:slug` as a read-only preview. Only roles holding SUBMIT_UAT_DECISION (Admin, Client) get the decision buttons.
- Tests: scripts used for the QA report are in `qa/` (Playwright, Python).

## Phase 4 notes
- Routes: `/chat` and `/chat/:convId`. A project's Chat tab opens its channel (staff → `#project-internal`, clients → `#project-updates`). Unknown ids give 404; ids you may not open give 403.
- Rules live in `src/lib/chatRules.js` (which conversations exist for whom, who may DM whom, who may post, how senders are shown). `src/store/chatStore.js` re-checks them on every action; the screens only read conversations through them.
- Channels: `#project-internal` (Admin and Developer only) and `#project-updates` (everyone on the project). Internal SaaS projects have no client, so they have no updates channel. Archived projects' channels are read-only.
- DMs: Admin/Developer with teammates they share a project with; a client only with the Project Lead of their active project. Client-to-client is never allowed.
- Policy flag `CLIENT_CAN_POST_UPDATES` (chatRules.js) decides whether clients may post in `#project-updates` (the spec says the channel is accessible to all project members; default: they can).
- Clients see agency staff other than their Project Lead as "Project team", in messages, previews and the typing indicator.
- Simulated only: replies and the typing indicator come from a timer when an allowed counterpart is "online"; presence changes randomly while the Chat page is open. Replies are saved as ordinary messages; typing and presence are not saved.
- New saved keys: `mova:chat-dms`, `mova:chat-messages`, `mova:chat-reads`. Saved as one set, discarded if invalid. Reset Demo Data restores the seeded chat.
- Task references: a key like `LUM-5` in a message becomes a link when the reader may open that task (clients: client-visible tasks only, opening in the portal).
- Not included: threads, edit/delete, attachments, reactions, group DMs.
- Tests: `qa/phase4.py`.

## Phase 5 notes
- Routes: `/meetings` (list), `/meetings/:id` (lobby), `/meetings/:id/room` (call). Unknown ids give 404, meetings you may not open give 403. A room for a meeting that isn't live goes back to its lobby.
- Rules in `src/lib/meetingRules.js`, built on the existing VIDEO_START (Admin, Developer: create / start) and VIDEO_JOIN (everyone: join) permissions. `src/store/meetingsStore.js` re-checks them on every action.
- Visibility: Admin sees all meetings; a Developer sees meetings of projects they belong to; a client sees only meetings of their own projects that they were invited to. Clients only see their Project Lead and their own company's people (never other staff) in lists, the lobby, the room and the participants panel; staff messages in meeting chat show as "Project team".
- Invites: staff can invite members of the meeting's project. `inviteable()` limits a client to their Project Lead and own company, but the permission matrix gives clients no VIDEO_START, so clients can't create meetings.
- Simulated only: no WebRTC, camera, microphone or real screen sharing. Mic, camera and screen-share are on-screen states (not saved). Other attendees join, leave, speak and reply in chat from timers.
- Meeting chat is separate from Phase 4 chat. New saved keys: `mova:meetings`, `mova:meeting-messages` (saved as one set; invalid data is discarded). Reset Demo Data restores the seeded meetings.
- A scheduled meeting goes live when staff press "Start & join" (clients wait in the lobby). "End meeting for everyone" is for Admin and the organizer. Archived projects can't start or host meetings.
- Tests: `qa/phase5.py`.
