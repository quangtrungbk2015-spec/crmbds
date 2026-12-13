import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';
import { isLocalPreview } from '@/lib/preview-mode';

const { appId, token, functionsVersion, appBaseUrl } = appParams;

/** @type {import('@base44/sdk').Base44Client} */
export const base44 = isLocalPreview ? /** @type {import('@base44/sdk').Base44Client} */ (/** @type {unknown} */ ((await import('./localPreview')).localPreview)) : createClient({
  appId,
  token,
  functionsVersion,
  serverUrl: '',
  appBaseUrl
});

