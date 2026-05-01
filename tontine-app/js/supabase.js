// js/supabase.js

const SUPABASE_URL = 'https://htvmdtlhlsjvmrrunrgr.supabase.co';
const SUPABASE_KEY = 'sb_publishable_n7glUCxuv0HcPBy1Zc-K_w_bLfunmss';

const { createClient } = window.supabase;
const db = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    storageKey: 'tontine-auth',
    storage: window.localStorage,
    autoRefreshToken: true,
  }
});