// The one place that talks to Supabase (our database + login service).
// The URL and the "publishable" key are SAFE to be public: they only identify the project.
// What protects the data is the security rules inside the database, not this key.
// NEVER put the "secret" / "service_role" key in this app.
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL || 'https://uhqeaxjonkdeygwjbzhk.supabase.co'
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_xdUH89LEzLTkuAwOaE5gYQ_y9TwqyT7'

export const supabase = createClient(url, key)
