import { loadEnv } from 'vite';
import { validateSupabaseConfig } from '../src/lib/supabase-config.js';
const env={...loadEnv('production',process.cwd(),''),...process.env};
const error=validateSupabaseConfig(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY||env.VITE_SUPABASE_ANON_KEY);
if(error||env.VITE_LOCAL_PREVIEW==='true'){console.error('Chưa đủ cấu hình phát hành: '+(error||'Đang bật dữ liệu mẫu.'));process.exit(1);}
console.log('Cấu hình Supabase hợp lệ. Vẫn cần kiểm thử project thật trước phát hành.');
