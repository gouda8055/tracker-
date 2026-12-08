// The two public Supabase values. They come from .env.local on your computer
// and from Vercel's "Environment Variables" when deployed. They are safe to be
// public: Row Level Security in the database protects your data.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);
