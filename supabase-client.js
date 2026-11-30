import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { supabaseAnonKey, supabaseConfigured, supabaseUrl } from './supabase-config.js';

export { supabaseConfigured };

export function createSupabaseClient() {
  if (!supabaseConfigured) throw new Error('Supabase is not configured.');

  let useSessionStorage = false;
  const storage = {
    getItem(key) {
      try {
        return sessionStorage.getItem(key) ?? localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        const target = useSessionStorage ? sessionStorage : localStorage;
        const other = useSessionStorage ? localStorage : sessionStorage;
        target.setItem(key, value);
        other.removeItem(key);
      } catch (error) {
        console.warn('Could not persist the Supabase session in this browser.', error);
      }
    },
    removeItem(key) {
      try {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
      } catch (error) {
        console.warn('Could not clear the Supabase session from this browser.', error);
      }
    }
  };
  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });
  client.setRememberMe = (remember) => {
    useSessionStorage = !remember;
  };
  return client;
}
