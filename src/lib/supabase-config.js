export function validateSupabaseConfig(url,key) {
  try { const parsed=new URL(url); if(!['https:','http:'].includes(parsed.protocol)||parsed.username||parsed.password|| (parsed.protocol==='http:'&&!['localhost','127.0.0.1'].includes(parsed.hostname))) return 'Project URL không hợp lệ.'; }
  catch { return 'Thiếu Project URL của Supabase.'; }
  if(typeof key!=='string'||!key) return 'Thiếu publishable key của Supabase.';
  if(key.startsWith('sb_publishable_')) return '';
  if(key.startsWith('sb_secret_')) return 'Không dùng secret key trong ứng dụng trình duyệt.';
  try {
    const payload=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    if(payload.role==='anon')return '';
  } catch { /* Invalid or privileged key. */ }
  return 'Chỉ dùng publishable key hoặc anon key; không dùng service_role key.';
}
