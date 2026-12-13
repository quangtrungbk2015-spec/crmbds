import { createContext, useContext, useEffect, useState } from 'react';
import { backend } from '@/api/backend';
import { supabase, supabaseConfigured } from '@/api/supabase';
import { isLocalPreview } from '@/lib/preview-mode';
import { queryClientInstance } from '@/lib/query-client';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user,setUser] = useState(null), [loading,setLoading] = useState(true), [error,setError] = useState(null);
  const checkAppState = () => loadAuthState(false);
  // A silent check refreshes the same account (token refresh, tab refocus, profile update)
  // without the loading state, which would unmount every page and close open dialogs.
  async function loadAuthState(silent) {
    if (!silent) { setLoading(true); setError(null); }
    try {
      if (!isLocalPreview && !supabaseConfigured) { setUser(null); setError({type:'configuration',message:'Chưa cấu hình Supabase'}); return; }
      if (!isLocalPreview) {
        const {data,error:sessionError} = await supabase.auth.getSession(); if(sessionError) throw sessionError;
        if (!data.session) { setUser(null); return; }
      }
      setUser(await backend.auth.me());
    } catch(e) {
      // A failed background check keeps the current account; a lost session arrives as a different user id.
      if (silent && e.status !== 401 && e.status !== 403) return;
      setUser(null); if (e.status !== 401 && e.status !== 403) setError({type:'connection',message:e.message});
    }
    finally { if (!silent) setLoading(false); }
  }
  useEffect(() => {
    let previous = '';
    checkAppState();
    if (isLocalPreview || !supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event,session) => {
      const id = session?.user?.id || '';
      const changed = id !== previous;
      if (changed) { queryClientInstance.clear(); setUser(null); previous=id; }
      // Leave the Supabase auth callback before making another auth request.
      setTimeout(() => loadAuthState(!changed),0);
    });
    return () => data.subscription.unsubscribe();
  },[]);
  const logout = async () => {
    if (isLocalPreview) return;
    const {error} = await supabase.auth.signOut(); if(error) throw error;
    queryClientInstance.clear(); setUser(null); window.location.assign('/login');
  };
  return <AuthContext.Provider value={{user,isAuthenticated:!!user,isLoadingAuth:loading,isLoadingPublicSettings:loading,authChecked:!loading,authError:error,checkAppState,checkUserAuth:checkAppState,logout}}>{children}</AuthContext.Provider>;
}
export function useAuth() { const value=useContext(AuthContext); if(!value) throw new Error('Thiếu AuthProvider'); return value; }

