import { Cake, Mail, MapPin, Phone, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDate, telHref } from '@/lib/customers';
import { GENDERS, ageOn, daysToBirthday } from '@/lib/customer-profile';

function Row({ icon: Icon, label, children }) {
  return <div className="flex gap-3 py-2.5">
    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.8} />
    <div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><div className="break-words text-sm">{children}</div></div>
  </div>;
}
const missing = <span className="text-muted-foreground">Chưa có</span>;

export default function InfoCard({ customer, owned = false, today, onEdit = undefined }) {
  const c = customer;
  const age = ageOn(c.birth_date, today);
  const untilBirthday = daysToBirthday(c.birth_date, today);
  return <section className="surface-card p-5">
    <div className="flex items-center justify-between gap-3"><h2 className="text-[1.05rem] font-medium">Thông tin liên hệ</h2>
      {owned && onEdit && <Button size="sm" variant="outline" onClick={onEdit}>Sửa</Button>}</div>
    <div className="mt-2 divide-y divide-border/70">
      <Row icon={Phone} label="Số điện thoại">{c.phone ? <a className="hover:underline" href={telHref(c.phone)}>{c.phone}</a> : missing}</Row>
      <Row icon={Mail} label="Email">{c.email ? <a className="hover:underline" href={`mailto:${c.email}`}>{c.email}</a> : missing}</Row>
      <Row icon={UserRound} label="Giới tính">{GENDERS[c.gender] || missing}</Row>
      <Row icon={Cake} label="Ngày sinh">{c.birth_date ? <>
        {formatDate(c.birth_date)}{age !== null && ` · ${age} tuổi`}
        {untilBirthday !== null && untilBirthday <= 14 && <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
          {untilBirthday === 0 ? 'Sinh nhật hôm nay' : `Sinh nhật sau ${untilBirthday} ngày`}</span>}
      </> : missing}</Row>
      <Row icon={MapPin} label="Nơi ở">{c.address ? <a className="hover:underline" target="_blank" rel="noopener noreferrer"
        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}`}>{c.address}</a> : missing}</Row>
    </div>
    {!owned && <p className="mt-2 text-xs text-muted-foreground">Người tạo: {c.created_by || 'không rõ'}</p>}
  </section>;
}
