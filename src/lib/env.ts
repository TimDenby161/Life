// Public, build-time configuration. Nothing here is secret.
export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
  signups: import.meta.env.VITE_SIGNUPS as string | undefined,
}

export const isConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey)

/** Shows "Create an account". The real switch is Supabase Auth's "Allow new users to sign up"; turn both on together. */
export const signupsOpen = env.signups === 'on'
