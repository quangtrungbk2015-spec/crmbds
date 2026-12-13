import { useState } from 'react';
import { Link,useSearchParams } from 'react-router-dom';
import { requireSupabase } from '@/api/supabase';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
export default function JoinTeam(){
 const {user}=useAuth();const [params]=useSearchParams();const code=params.get('code')||'';
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 return <main className="mx-auto max-w-lg space-y-4 p-8"><h1 className="text-2xl">Chấp nhận lời mời</h1>
 <p className="text-sm">Chấp nhận để người mời giao việc cho tài khoản của bạn. Ghi chú cá nhân vẫn riêng tư.</p>
 {!user?<Link className="text-primary underline" to={'/login?returnTo='+encodeURIComponent('/join?code='+code)}>Đăng nhập để tiếp tục</Link>:<Button disabled={busy||!code} onClick={async()=>{
 setBusy(true);try{const {data,error}=await requireSupabase().rpc('accept_invitation',{code});if(error)throw error;setMessage('Đã liên kết thành viên '+data+'. Bạn có thể xem việc được giao tại Công việc.');}catch(e){setMessage(e.message||'Không chấp nhận được lời mời.');}finally{setBusy(false);}
 }}>Chấp nhận lời mời</Button>}
 {message&&<p role="status">{message}</p>}<Link className="block text-primary underline" to="/cong-viec">Xem công việc</Link></main>;
}
