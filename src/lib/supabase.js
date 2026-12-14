// The one place that talks to Supabase (our database + login service).
// The address and the "publishable" key come from environment variables (set in Vercel, or in a local .env file),
// so no key is written in the code. The publishable key is safe to be public: it only identifies the project.
// What protects the data is the security rules inside the database, not this key.
// NEVER put the "secret" / "service_role" key in this app.
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
if (!url || !key) throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env and fill them in (or set them in Vercel).')

export const supabase = createClient(url, key)
