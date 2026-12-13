import { createContext, useContext, useEffect, useState } from 'react';
import { backend } from '@/api/backend';
import { supabase, supabaseConfigured } from '@/api/supabase';
import { isLocalPreview } from '@/lib/preview-mode';
import { queryClientInstance } from '@/lib/query-client';
import { cacheUser, cachedUser, clearOfflineData, isNetworkError, pendingChanges, startOffline, stopOfflineUnless } from '@/api/offline';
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
      let sessionUserId = '';
      if (!isLocalPreview) {
        const {data,error:sessionError} = await supabase.auth.getSession();
        if (sessionError) {
          // Offline mode: an expired token cannot be refreshed without a network; open with the cached account.
          const cached = isNetworkError(sessionError) && cachedUser();
          if (!cached) throw sessionError;
          await startOffline(cached); setUser(cached); return;
        }
        if (!data.session) { setUser(null); return; }
        sessionUserId = data.session.user.id;
      }
      let me;
      try { me = await backend.auth.me(); }
      catch (e) { const cached = !isLocalPreview && isNetworkError(e) && cachedUser(sessionUserId); if (!cached) throw e; me = cached; }
      if (!isLocalPreview) { cacheUser(me); await startOffline(me); }
      setUser(me);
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
      if (changed) { queryClientInstance.clear(); setUser(null); previous=id; void stopOfflineUnless(id); }
      // Leave the Supabase auth callback before making another auth request.
      setTimeout(() => loadAuthState(!changed),0);
    });
    return () => data.subscription.unsubscribe();
  },[]);
  const logout = async () => {
    if (isLocalPreview) return;
    const unsent = pendingChanges();
    if (unsent && !window.confirm(`Còn ${unsent} thay đổi chưa gửi lên máy chủ. Đăng xuất sẽ xóa chúng khỏi máy này. Vẫn đăng xuất?`)) return;
    const {error} = await supabase.auth.signOut();
    if (error) {
      // Without a network the server session cannot be revoked; still end it on this device.
      if (!isNetworkError(error)) throw error;
      const local = await supabase.auth.signOut({ scope: 'local' }); if (local.error) throw local.error;
    }
    await clearOfflineData();
    queryClientInstance.clear(); setUser(null); window.location.assign('/login');
  };
  return <AuthContext.Provider value={{user,isAuthenticated:!!user,isLoadingAuth:loading,isLoadingPublicSettings:loading,authChecked:!loading,authError:error,checkAppState,checkUserAuth:checkAppState,logout}}>{children}</AuthContext.Provider>;
}
export function useAuth() { const value=useContext(AuthContext); if(!value) throw new Error('Thiếu AuthProvider'); return value; }

