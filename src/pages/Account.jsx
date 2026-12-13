import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import { requireSupabase, supabaseConfigured } from '@/api/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AuthLayout from '@/components/AuthLayout';
import { safeReturnTo } from '@/lib/authReturnTo';
export default function Account({mode='login'}) {
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[name,setName]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const register=mode==='register',forgot=mode==='forgot',reset=mode==='reset';
  const callback=new URL('/auth/callback',window.location.origin);
  callback.searchParams.set('returnTo',safeReturnTo());
  async function submit(e) {
    e.preventDefault(); setError('');setMessage('');setBusy(true);
    try {
      const client=requireSupabase();
      if ((register||reset) && password!==confirm) throw new Error('Mật khẩu nhập lại không khớp.');
      if (register) {
        const {data,error:err}=await client.auth.signUp({email:email.trim(),password,options:{data:{full_name:name.trim()},emailRedirectTo:callback.href}});
        if(err) throw err;
        if(data.session) window.location.assign('/auth/callback');
        else setMessage('Hãy mở email xác nhận để kích hoạt tài khoản. Nếu không thấy, kiểm tra thư rác.');
      } else if(forgot) {
        const {error:err}=await client.auth.resetPasswordForEmail(email.trim(),{redirectTo:new URL('/reset-password',window.location.origin).href});
        if(err) throw err;
        setMessage('Nếu email đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu.');
      } else if(reset) {
        const {data}=await client.auth.getSession(); if(!data.session) throw new Error('Liên kết không hợp lệ hoặc đã hết hạn. Hãy yêu cầu liên kết mới.');
        const {error:err}=await client.auth.updateUser({password});if(err) throw err;window.location.assign('/');
      } else {
        const {error:err}=await client.auth.signInWithPassword({email:email.trim(),password});if(err) throw err;window.location.assign(callback.href);
      }
    }catch(err){setError(err.message || 'Không thực hiện được. Hãy thử lại.');}finally{setBusy(false);}
  }
  const title=register?'Tạo tài khoản':forgot?'Quên mật khẩu':reset?'Đặt mật khẩu mới':'Đăng nhập Sổ Tay';
  return <AuthLayout icon={forgot?Mail:Lock} title={title} subtitle="Ghi chú, lịch và công việc của bạn" footer={<Link to={register||forgot||reset?'/login':'/register'} className="text-primary underline">{register||forgot||reset?'Về đăng nhập':'Tạo tài khoản mới'}</Link>}>
    {!supabaseConfigured && <p role="alert" className="mb-4 text-sm text-destructive">Chưa kết nối Supabase. Cần Project URL và publishable key.</p>}
    {error&&<p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}{message&&<p role="status" className="mb-4 text-sm text-primary">{message}</p>}
    <form onSubmit={submit} className="space-y-4">
      {register&&<label className="block text-sm">Tên hiển thị<Input value={name} onChange={e=>setName(e.target.value)} maxLength={100} required autoComplete="name"/></label>}
      {!reset&&<label className="block text-sm">Email<Input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>}
      {!forgot&&<label className="block text-sm">Mật khẩu<Input type="password" required minLength={8} autoComplete={register||reset?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>}
      {(register||reset)&&<label className="block text-sm">Nhập lại mật khẩu<Input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>}
      <Button className="w-full" disabled={busy||!supabaseConfigured}>{busy?'Đang xử lý…':title}</Button>
    </form>
    {mode==='login'&&<><Link to="/forgot-password" className="mt-4 block text-sm text-primary underline">Quên mật khẩu?</Link>
      {import.meta.env.VITE_GOOGLE_LOGIN==='true'&&<Button className="mt-4 w-full" variant="outline" disabled={busy||!supabaseConfigured} onClick={async()=>{try{const {error:err}=await requireSupabase().auth.signInWithOAuth({provider:'google',options:{redirectTo:callback.href}});if(err)throw err;}catch(err){setError(err.message);}}}>Đăng nhập Google</Button>}</>}
  </AuthLayout>;
}
