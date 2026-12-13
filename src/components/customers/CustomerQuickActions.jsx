import { useState } from 'react';
import { Phone, MessageCircle, Copy, Mail } from 'lucide-react';
import { cn } from '@/lib/utils';
import { telHref, zaloHref } from '@/lib/customers';

// Call / Zalo / copy-number / email shortcuts. onAction('goi_dien' | 'zalo') lets the page open the interaction composer.
export default function CustomerQuickActions({ customer, size = 'sm', onAction = undefined }) {
  const [copied, setCopied] = useState('');
  const phone = customer.phone || '', zalo = zaloHref(phone);
  const base = cn('inline-flex items-center justify-center gap-1.5 rounded-md border border-input bg-card text-xs shadow-sm transition-colors hover:bg-accent',
    size === 'md' ? 'h-9 px-3.5' : 'h-8 px-2.5');
  async function copy() {
    try { await navigator.clipboard.writeText(phone); setCopied('Đã chép'); }
    catch { setCopied('Không chép được'); }
    setTimeout(() => setCopied(''), 2000);
  }
  if (!phone && !customer.email) return null;
  return <div className="flex flex-wrap items-center gap-1.5">
    {phone && <a className={base} href={telHref(phone)} aria-label={`Gọi ${customer.full_name}`} onClick={() => onAction?.('goi_dien')}><Phone className="h-3.5 w-3.5" />Gọi</a>}
    {zalo && <a className={base} href={zalo} target="_blank" rel="noopener noreferrer" aria-label={`Nhắn Zalo cho ${customer.full_name}`} onClick={() => onAction?.('zalo')}><MessageCircle className="h-3.5 w-3.5" />Zalo</a>}
    {phone && <button type="button" className={base} onClick={copy} aria-label={`Chép số điện thoại của ${customer.full_name}`}><Copy className="h-3.5 w-3.5" />{copied || 'Chép số'}</button>}
    {customer.email && <a className={base} href={`mailto:${customer.email}`} aria-label={`Gửi email cho ${customer.full_name}`}><Mail className="h-3.5 w-3.5" />Email</a>}
    <span role="status" className="sr-only">{copied}</span>
  </div>;
}
