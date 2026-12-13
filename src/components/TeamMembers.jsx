import { useState } from 'react';
import { useTeam } from '@/hooks/useTeam';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isLocalPreview } from '@/lib/preview-mode';
export default function TeamMembers(){
 const {members,add,remove,error,refetch}=useTeam();
 const [name,setName]=useState(''),[email,setEmail]=useState(''),[message,setMessage]=useState('');
 return <details className="surface-card p-5"><summary className="cursor-pointer font-medium">Thành viên ({members.length}/4 người được mời)</summary>
 <form className="mt-4 space-y-3" onSubmit={async e=>{e.preventDefault();setMessage('');try{await add.mutateAsync({name:name.trim(),email:email.trim()});setName('');setEmail('');setMessage('Đã thêm. Sao chép liên kết bên dưới để gửi cho thành viên.');}catch(e){setMessage(e.message||'Không thêm được thành viên.');}}}>
 <Input aria-label="Tên thành viên" placeholder="Tên thành viên" required maxLength={200} value={name} onChange={e=>setName(e.target.value)}/>
 <Input aria-label="Email được mời" type="email" placeholder="Email được mời (không bắt buộc)" value={email} onChange={e=>setEmail(e.target.value)}/>
 <p className="text-xs text-muted-foreground">Thành viên tự nhập để theo dõi. Sau khi nhận liên kết và chấp nhận bằng tài khoản riêng, họ sẽ thấy việc được giao. Nếu nhập email, người nhận phải dùng đúng email đó.</p>
 <Button disabled={add.isPending||members.length>=4||!name.trim()}>Thêm thành viên</Button></form>
 {error&&<Button variant="outline" className="mt-3" onClick={()=>refetch()}>Tải lại thành viên</Button>}
 {message&&<p role="status" className="mt-3 text-sm">{message}</p>}
 <ul className="mt-4 divide-y">{members.map(m=><li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
 <div><p>{m.name}</p><p className="text-xs text-muted-foreground">{m.user_id?'Đã liên kết tài khoản':'Chưa chấp nhận lời mời'}{m.email?' · '+m.email:''}</p></div>
 <div className="flex gap-2">{!m.user_id&&<Button size="sm" variant="outline" disabled={isLocalPreview||!m.invite_code} onClick={async()=>{try{await navigator.clipboard.writeText(new URL('/join?code='+encodeURIComponent(m.invite_code),window.location.origin).href);setMessage('Đã sao chép. Chỉ gửi liên kết này cho người được mời.');}catch{setMessage('Không sao chép được. Hãy kiểm tra quyền clipboard.');}}}>Sao chép lời mời</Button>}
 <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={async()=>{if(!window.confirm('Xóa thành viên và bỏ quyền truy cập các việc đã giao?'))return;try{await remove.mutateAsync(m.id);}catch(e){setMessage(e.message||'Không xóa được.');}}}>Xóa</Button></div>
 </li>)}</ul>{isLocalPreview&&<p className="text-xs text-muted-foreground">Lời mời tài khoản thật chỉ hoạt động khi kết nối Supabase.</p>}</details>;
}
