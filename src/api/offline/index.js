import { useSyncExternalStore } from 'react';
import { isLocalPreview } from '@/lib/preview-mode';
import { createOfflineEngine, isNetworkError } from './engine';
import { deleteOfflineData, idbPersist } from './idb';

// Offline mode is chosen per device (Settings → Dùng offline trên máy này) and lasts until turned off or logout.
const FLAG = 'so-tay-offline-enabled';
const USER_KEY = 'so-tay-offline-user';
const ADMIN_KEY = 'so-tay-offline-admin';
const SYNC_EVERY_MS = 30000;

/** @type {ReturnType<typeof createOfflineEngine> | null} */
let engine = null;
let engineUserId = '';
let persist = null;
let remote = null;
let cleanup = () => {};
const blank = { enabled: false, active: false, ready: false, synced: false, syncing: false, online: true, needsAuth: false, error: '', pending: 0, failed: [], lastSyncAt: '' };
let status = { ...blank, enabled: offlineEnabled() };
const subscribers = new Set();
function emit(patch) { status = { ...status, ...patch }; for (const fn of subscribers) fn(); }

const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* Private mode: offline stays off. */ } };

export function offlineEnabled() { return !isLocalPreview && typeof indexedDB !== 'undefined' && read(FLAG) === '1'; }
export const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;
export { isNetworkError };

export function setRemote(entities) { remote = entities; }
// Every read and write goes to the offline engine while it runs, otherwise straight to Supabase.
/**
 * @template {Record<string, any>} T
 * @param {T} entities
 * @returns {T}
 */
export function wrapEntities(entities) {
  setRemote(entities);
  return /** @type {T} */ (Object.fromEntries(Object.keys(entities).map(name => [name, new Proxy({}, {
    get: (_target, method) => (...args) => (engine ? engine.entities[name] : entities[name])[method](...args),
  })])));
}

export function useOfflineStatus() {
  return useSyncExternalStore(fn => { subscribers.add(fn); return () => subscribers.delete(fn); }, () => status);
}
export const pendingChanges = () => (engine ? engine.status().pending + engine.status().failed.length : 0);

// The last signed-in profile, so the app can open without a network connection.
export function cacheUser(user) { if (offlineEnabled() && user?.id) write(USER_KEY, JSON.stringify({ id: user.id, email: user.email, full_name: user.full_name, role: user.role })); }
export function cachedUser(id) {
  if (!offlineEnabled()) return null;
  try { const user = JSON.parse(read(USER_KEY) || 'null'); return user && (!id || user.id === id) ? user : null; } catch { return null; }
}
export function cacheAdmin(value) { if (offlineEnabled()) write(ADMIN_KEY, value ? '1' : '0'); }
export const cachedAdmin = () => read(ADMIN_KEY) === '1';

export async function startOffline(user) {
  if (!offlineEnabled() || !remote || !user?.id) return;
  if (engine && engineUserId === user.id) return;
  await stopOffline();
  persist = idbPersist(user.id);
  engineUserId = user.id;
  const current = createOfflineEngine({ remote, persist, user, isOnline, onChange: s => emit(s) });
  engine = current;
  emit({ ...blank, enabled: true, active: true, online: isOnline() });
  void deleteOfflineData('', user.id); // caches of other accounts on this device
  await current.ready;
  if (engine !== current) return;
  emit({ ...current.status(), enabled: true, active: true });
  const onOnline = () => current.setOnline(true), onOffline = () => current.setOnline(false);
  const onVisible = () => { if (document.visibilityState === 'visible') void current.sync(); };
  window.addEventListener('online', onOnline); window.addEventListener('offline', onOffline);
  document.addEventListener('visibilitychange', onVisible);
  const timer = setInterval(() => { if (document.visibilityState === 'visible') void current.sync(); }, SYNC_EVERY_MS);
  cleanup = () => { clearInterval(timer); window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline); document.removeEventListener('visibilitychange', onVisible); };
  // First use on this device: wait for the download so pages do not open empty.
  if (current.status().synced) void current.sync(); else await current.sync();
}

// Stops syncing but keeps the cache (session ended without logout: unsent changes go out after the next sign-in).
export async function stopOffline() {
  cleanup(); cleanup = () => {};
  engine?.close(); engine = null; engineUserId = '';
  await persist?.close(); persist = null;
  emit({ ...blank, enabled: offlineEnabled() });
}

// Called when the signed-in account changes: keeps the engine only for the same account.
export async function stopOfflineUnless(userId) { if (engine && engineUserId !== userId) await stopOffline(); }

export async function enableOffline(user) {
  write(FLAG, '1');
  cacheUser(user);
  await startOffline(user);
}
// Logging out removes everything this device stored; the device keeps its offline setting.
export async function clearOfflineData() {
  await stopOffline();
  write(USER_KEY, null); write(ADMIN_KEY, null);
  if (typeof indexedDB !== 'undefined') await deleteOfflineData();
  emit({ ...blank, enabled: offlineEnabled() });
}
export async function disableOffline() {
  write(FLAG, null);
  await clearOfflineData();
}
export const syncNow = () => engine?.sync();
export const retryChange = seq => engine?.retry(seq);
export const discardChange = seq => engine?.discard(seq);
