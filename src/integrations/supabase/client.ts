import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** False until real values are in .env.local; the site then shows setup instructions instead of failing. */
export const isConfigured = Boolean(url && key && /^https?:\/\//.test(url) && !url.includes('your-project-ref'));

export const supabase = createClient(isConfigured ? url! : 'http://localhost:54321', isConfigured ? key! : 'not-configured', {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
