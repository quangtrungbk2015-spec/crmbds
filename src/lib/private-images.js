import ReactQuill from 'react-quill-new';
import { backend } from '@/api/backend';
import { isLocalPreview } from '@/lib/preview-mode';
import { requireSupabase } from '@/api/supabase';

const Quill = ReactQuill.Quill;
const ImageFormat = /** @type {any} */ (Quill.import('formats/image'));
class PrivateImage extends ImageFormat {
  static create(value) {
    const node = super.create(typeof value === 'string' ? value : value.url);
    if (value?.uri) node.setAttribute('data-file-uri', value.uri);
    return node;
  }
  static value(node) {
    const uri = node.getAttribute('data-file-uri');
    return uri ? { url: node.getAttribute('src'), uri } : node.getAttribute('src');
  }
}
Quill.register('formats/image', PrivateImage, true);

export async function uploadNoteImage(file) {
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Chọn ảnh PNG, JPEG, WebP hoặc GIF dưới 5 MB.');
  if (isLocalPreview) {
    const result = await backend.integrations.Core.UploadFile({ file });
    return result.file_url;
  }
  const c=requireSupabase(); const {data:userData,error:userError}=await c.auth.getUser(); if(userError)throw userError;
  const path=userData.user.id+'/'+crypto.randomUUID()+'.'+({ 'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif' }[file.type]);
  const upload=await c.storage.from('note-images').upload(path,file,{contentType:file.type,upsert:false});if(upload.error)throw upload.error;
  const signed=await c.storage.from('note-images').createSignedUrl(path,3600);if(signed.error)throw signed.error;
  return { url:signed.data.signedUrl,uri:'supabase:'+path };
}
export async function refreshPrivateImages(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  await Promise.all(Array.from(doc.querySelectorAll('img[data-file-uri]')).map(async node => {
    const uri = node.getAttribute('data-file-uri');
    if(!uri.startsWith('supabase:'))return; // Historical provider attachments must be migrated separately.
    const result=await requireSupabase().storage.from('note-images').createSignedUrl(uri.slice(9),3600);if(result.error)throw result.error;
    node.setAttribute('src', result.data.signedUrl);
  }));
  return doc.body.innerHTML;
}
