import { isLocalPreview } from '@/lib/preview-mode';
import { requireSupabase, supabase } from './supabase';
import { createEntities } from './entity-adapter';
import { cacheAdmin, cachedAdmin, isNetworkError, offlineEnabled, wrapEntities } from './offline';

const remote = {
  // Served from this device's cache while offline mode runs (see ./offline).
  entities: wrapEntities(createEntities(new Proxy({}, { get: (_target,key) => (...args) => requireSupabase()[key](...args) }))),
  auth: {
    async me() {
      const { data, error } = await requireSupabase().auth.getUser(); if (error) throw error;
      if (!data.user) throw new Error('Chưa đăng nhập');
      return { id:data.user.id, email:data.user.email, full_name:data.user.user_metadata?.full_name || data.user.email, role:'user' };
    },
    async isAdmin() {
      const { data, error } = await requireSupabase().rpc('is_app_admin');
      if (error) { if (offlineEnabled() && isNetworkError(error)) return cachedAdmin(); throw error; }
      cacheAdmin(data === true);
      return data === true;
    },
  },
  app: { getPublicSettings: async () => { requireSupabase(); return { public_settings:{} }; } },
};
export const backend = isLocalPreview ? (await import('./localPreview')).localPreview : remote;
export { supabase };
