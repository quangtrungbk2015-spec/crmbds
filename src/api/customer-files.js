import { isLocalPreview } from '@/lib/preview-mode';
import { requireSupabase } from './supabase';
// Loaded only in preview mode, so production bundles do not ship the sample-data backend.
const localPreview = isLocalPreview ? (await import('./localPreview')).localPreview : null;

// Files about customers live in the private 'customer-files' bucket; links are short-lived signed URLs.
const BUCKET = 'customer-files';

export async function uploadCustomerFile(path, file) {
  if (isLocalPreview) return localPreview.files.upload(path, file);
  const { error } = await requireSupabase().storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
}

export async function customerFileUrl(path, fileName = '') {
  if (isLocalPreview) return localPreview.files.url(path);
  const { data, error } = await requireSupabase().storage.from(BUCKET).createSignedUrl(path, 300, fileName ? { download: fileName } : undefined);
  if (error) throw error;
  return data.signedUrl;
}

export async function removeCustomerFile(path) {
  if (isLocalPreview) return localPreview.files.remove(path);
  const { error } = await requireSupabase().storage.from(BUCKET).remove([path]);
  if (error) throw error;
}
