import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { requireSupabase } from '@/api/supabase';
import { isLocalPreview } from '@/lib/preview-mode';
import { safeReturnTo } from '@/lib/authReturnTo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
export default function Mfa(){
 const [factors,setFactors]=useState([]),[enrollment,setEnrollment]=useState(null),[code,setCode]=useState(''),[verifyOnly,setVerifyOnly]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){
  if(isLocalPreview)return;
  const c=requireSupabase();const result=await c.auth.mfa.listFactors();if(result.error)throw result.error;setFactors(result.data.totp);
  const level=await c.auth.mfa.getAuthenticatorAssuranceLevel();if(level.error)throw level.error;setVerifyOnly(level.data.nextLevel==='aal2'&&level.data.currentLevel!=='aal2');
 }
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function action(fn){setBusy(true);setError('');try{await fn();}catch(e){setError(e.message||'Không xác minh được.');}finally{setBusy(false);}}
 const verified=factors.filter(f=>f.status==='verified');
 return <main className="mx-auto max-w-lg space-y-4 p-8"><h1 className="text-2xl">Xác thực hai bước</h1>
 {isLocalPreview?<p>Bản xem thử không dùng tài khoản thật.</p>:<>
 <p className="text-sm text-muted-foreground">{verifyOnly?'Nhập mã từ ứng dụng xác thực để hoàn tất đăng nhập.':'Dùng ứng dụng xác thực để tạo mã đăng nhập.'}</p>
 {error&&<p role="alert" className="text-destructive">{error}</p>}
 {(verifyOnly||enrollment)&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();action(async()=>{
 const factorId=enrollment?.id||verified[0]?.id;if(!factorId)throw new Error('Không tìm thấy phương thức xác thực.');
 const {error}=await requireSupabase().auth.mfa.challengeAndVerify({factorId,code});if(error)throw error;setEnrollment(null);setCode('');
 if(verifyOnly)window.location.replace(safeReturnTo());else await load();
 });}}>
 {enrollment&&<><img alt="Mã QR để thêm tài khoản vào ứng dụng xác thực" src={'data:image/svg+xml;utf8,'+encodeURIComponent(enrollment.totp.qr_code)} className="mx-auto h-52 w-52"/><p className="break-all text-xs">Khóa thiết lập: {enrollment.totp.secret}</p></>}
 <label className="block text-sm">Mã xác thực<Input value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" required/></label>
 <Button disabled={busy||code.length!==6}>Xác minh</Button></form>}
 {!verifyOnly&&!enrollment&&<><ul>{verified.map(f=><li key={f.id} className="flex items-center justify-between border-b py-3"><span>{f.friendly_name||'Ứng dụng xác thực'}</span><Button variant="outline" disabled={busy} onClick={()=>action(async()=>{
 if(!window.confirm('Gỡ phương thức xác thực hai bước này?'))return;const {error}=await requireSupabase().auth.mfa.unenroll({factorId:f.id});if(error)throw error;await load();
 })}>Gỡ</Button></li>)}</ul><Button disabled={busy||verified.length>0} onClick={()=>action(async()=>{
 const {data,error}=await requireSupabase().auth.mfa.enroll({factorType:'totp',friendlyName:'Sổ Tay '+Date.now()});if(error)throw error;setEnrollment(data);
 })}>Bật ứng dụng xác thực</Button></>}
 </>}
 <Link to="/cai-dat" className="block text-primary underline">Về cài đặt</Link></main>;
}

