"use client";

import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";

const fallbackUrl = "https://demo.supabase.co";
const fallbackKey = "public-anon-key";

export function createSupabaseBrowserClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || fallbackUrl;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || fallbackKey;
  return createClientComponentClient({
    supabaseUrl,
    supabaseKey: supabaseAnonKey
  });
}
