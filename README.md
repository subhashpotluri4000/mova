# MOVA

One workspace for agencies and their clients. The team builds, the client watches and approves, and the owner sees everything.

**Live:** https://mova-one-omega.vercel.app

MOVA is a full product, not a mock-up: real sign-in, a real PostgreSQL database, access rules enforced inside that database, and live updates.

![Client dashboard: progress, items waiting for a decision and recent activity](docs/images/client-dashboard.webp)

*Screenshots use sample data.*

## The problem
Agencies run client work across email, spreadsheets, chat groups and status calls. Developers use one tool, the client keeps asking "how is it going?", and internal notes can't safely be shown to the client.

## What each person gets
| Role | What they can do |
|---|---|
| **Owner** | See every project, the people on it, hours and approvals |
| **Developer** | Task board, backlog, sprints, time logging and team chat, and they choose which tasks the client can see |
| **Client** | A private portal: follow progress in four plain phases, approve work or ask for changes, and chat with the team |

| Client portal | Task board |
|---|---|
| ![Client portal with four phases](docs/images/client-portal.webp) | ![Task board with columns from Backlog to Done](docs/images/board.webp) |

## How it works
```
React app (Vite) ──> Supabase sign-in
       │
       ├──> PostgreSQL: 10 tables, every one with row-level security
       │        └── database functions for sensitive actions, such as a client approving work
       │
       └<── Supabase Realtime: boards, chat and notifications update live
```

| Part | Built with |
|---|---|
| Screens | React, Vite, React Router, Zustand, Bootstrap, Sass |
| Backend | Supabase: PostgreSQL, sign-in, Realtime |
| Hosting | Vercel, deployed on every push to `main` |
| Tests | Vitest, Testing Library |

The 10 tables hold profiles, projects, project members, tasks, sprints, time logs, activity, messages, chat read marks and notifications.

## Security
Permissions live in the database, not only in the screens.

- **Clients are kept apart.** A client reads only their own project, and only the tasks marked visible to them. Typing another project's address doesn't help.
- **Clients never write to tasks directly.** Approving or asking for changes goes through one database function that checks who is asking, which project it is and whether the task is ready for review.
- **Nobody can promote themselves.** Role and company can't be edited from your own profile.
- **History can't be rewritten.** The activity log only accepts new entries.
- **No secrets in the code.** The app uses Supabase's publishable key from environment variables. The secret key isn't used anywhere.

## Testing
- 12 automated tests (`npm test`) cover error screens, failed sign-in loads, retries and past bugs.
- The access rules were tested by acting as each role directly in the database, including attempts that must be refused.
- If a screen fails, it shows a clear message instead of a blank page. On a weak connection people get "Try again" instead of being signed out.

## Run it yourself
You need Node.js 20 or newer and a Supabase project.

```
npm install
cp .env.example .env     # add your Supabase address and publishable key
npm run dev              # http://localhost:5173
npm test
```

The database tables and rules live in Supabase and are not in this repository yet, so a new Supabase project starts empty.

## Where to look in the code
| Path | What it holds |
|---|---|
| `src/lib/supabase.js`, `src/lib/auth.js` | Database connection and sign-in |
| `src/lib/realData.js` | Every read and write to the database |
| `src/lib/realtime.js` | Live updates, with a catch-up if one is missed |
| `src/lib/permissions.js` | What each role can see on screen |
| `src/features` | Dashboard, projects, tasks, portal and chat |
| `src/mock` | Sample data for the built-in demo mode, which is off on the live site |

## Not built yet
- Video meetings. The page says "coming soon".
- Email notifications, file attachments and billing.

Built by [P.V.S Subhash](https://pvs-subhash.vercel.app), founder of MOVA, who directed the build with AI: defined the product, wrote the instructions, and reviewed and tested every phase.
