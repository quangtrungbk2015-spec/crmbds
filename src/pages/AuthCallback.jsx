import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { requireSupabase } from '@/api/supabase';
import { safeReturnTo } from '@/lib/authReturnTo';
export default function AuthCallback() {
 const [error,setError]=useState('');
 useEffect(()=>{ let active=true; (async()=>{
  const client=requireSupabase(); const {data,error}=await client.auth.getSession();if(error)throw error;
  if(!data.session)throw new Error('Không tìm thấy phiên đăng nhập. Liên kết có thể đã hết hạn.');
  const result=await client.auth.mfa.getAuthenticatorAssuranceLevel();if(result.error)throw result.error;
  if(active)window.location.replace(result.data.nextLevel==='aal2'&&result.data.currentLevel!=='aal2'?'/mfa?returnTo='+encodeURIComponent(safeReturnTo()):safeReturnTo());
 })().catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
 return <main className="p-8 text-center">{error?<><p role="alert">{error}</p><Link className="text-primary underline" to="/login">Đăng nhập lại</Link></>:<p role="status">Đang xác minh tài khoản…</p>}</main>;
}
