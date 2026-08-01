// lib/supabaseClient.ts
import { createClient } from '@supabase/supabase-js';

// Fallback to placeholder strings to prevent application crashes when environment variables are missing.
// We are using client-side localStorage as the database layer.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder-project.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);