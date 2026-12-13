import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ShieldCheck, CalendarPlus, ListPlus } from 'lucide-react';
import { backend } from '@/api/backend';
import { useAuth } from '@/lib/AuthContext';
import { useCustomer, useCustomerInteractions, useCustomerLinks, useCustomerProperties } from '@/hooks/useCustomers';
import { canManage } from '@/lib/assignment';
import { CUSTOMER_NEEDS, CUSTOMER_STAGES, TEMPERATURES, formatDate, localToday } from '@/lib/customers';
import { INTERACTION_KINDS } from '@/lib/customer-interactions';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import AppointmentDialog from '@/components/appointments/AppointmentDialog';
import TaskDialog from '@/components/tasks/TaskDialog';
import ChipGroup from '@/components/customers/ChipGroup';
import CustomerForm from '@/components/customers/CustomerForm';
import CustomerQuickActions from '@/components/customers/CustomerQuickActions';
import CustomerTimeline from '@/components/customers/CustomerTimeline';
import FollowUpControl from '@/components/customers/FollowUpControl';
import InteractionComposer from '@/components/customers/InteractionComposer';
import NeedsCard from '@/components/customers/NeedsCard';
import PortraitCard from '@/components/customers/PortraitCard';
import ViewedPropertiesCard from '@/components/customers/ViewedPropertiesCard';
import InfoCard from '@/components/customers/InfoCard';
import PortraitSummary from '@/components/customers/PortraitSummary';
import CustomerProperties from '@/components/customers/CustomerProperties';
import CustomerDocuments from '@/components/customers/CustomerDocuments';

const TABS = [['activity', 'Hoạt động'], ['info', 'Thông tin'], ['portrait', 'Chân dung'], ['properties', 'Bất động sản'], ['documents', 'Tài liệu']];
const TAB_KEYS = new Set(TABS.map(([key]) => key));
const shell = 'mx-auto max-w-6xl space-y-5 px-5 pb-28 pt-6 sm:px-8';

export default function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const cache = useQueryClient();
  const { customer, notFound, isPending, error: loadError, save, remove } = useCustomer(id);
  const owned = !!customer && canManage(customer, user);
  const interactions = useCustomerInteractions(id);
  const links = useCustomerLinks(id, owned);
  const properties = useCustomerProperties(id);
  const tabParam = params.get('tab');
  const tab = TAB_KEYS.has(tabParam) ? tabParam : 'activity';
  const [composerKind, setComposerKind] = useState('goi_dien');
  // ?dip=sinh-nhat pre-fills the composer with birthday wishes; the key remounts it with that text.
  const [composerPreset, setComposerPreset] = useState({ key: 0, summary: '' });
  const [formSection, setFormSection] = useState(null);
  const [apptDialog, setApptDialog] = useState({ open: false, item: null });
  const [taskDialog, setTaskDialog] = useState({ open: false, item: null });
  const [editing, setEditing] = useState(null);
  const [editKind, setEditKind] = useState('goi_dien');
  const [nudge, setNudge] = useState(params.get('moi') === '1');
  const [actionError, setActionError] = useState('');
  const composerRef = useRef(null);
  const today = localToday();
  const setSearchParams = next => setParams(next, { replace: true });
  // The open tab lives in the URL so Back and shared links land on the same tab.
  const setTab = key => setParams(prev => { const next = new URLSearchParams(prev); if (key === 'activity') next.delete('tab'); else next.set('tab', key); return next; }, { replace: true });

  // ?ghi=<kind|1> opens the composer on the right kind, once the customer has loaded.
  const ghi = params.get('ghi');
  useEffect(() => {
    if (!ghi || !owned) return;
    if (Object.hasOwn(INTERACTION_KINDS, ghi)) setComposerKind(ghi);
    if (params.get('dip') === 'sinh-nhat') setComposerPreset(p => ({ key: p.key + 1, summary: 'Chúc mừng sinh nhật.' }));
    // Not cleared on re-render: removing ?ghi below re-runs this effect, and the focus must still happen.
    setTimeout(() => { composerRef.current?.focus(); composerRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 50);
    const next = new URLSearchParams(params); next.delete('ghi'); next.delete('dip'); next.delete('tab'); setSearchParams(next);
  }, [ghi, owned]);

  const dismissNudge = () => { setNudge(false); const next = new URLSearchParams(params); next.delete('moi'); setSearchParams(next); };
  async function patch(data) {
    setActionError('');
    try { await save.mutateAsync({ id, data }); } catch { setActionError('Không lưu được thay đổi. Kiểm tra kết nối rồi thử lại.'); }
  }
  const refreshLinks = () => cache.invalidateQueries({ queryKey: ['customer-links', user?.id, id] });
  async function saveAppointment(payload, apptId) {
    if (apptId) await backend.entities.Appointment.update(apptId, payload); else await backend.entities.Appointment.create(payload);
    await refreshLinks();
  }
  async function saveTask(payload, taskId) {
    if (taskId) await backend.entities.Task.update(taskId, payload); else await backend.entities.Task.create(payload);
    await Promise.all([refreshLinks(), cache.invalidateQueries({ queryKey: ['tasks', user?.id] })]);
  }
  async function removeInteraction(row) {
    setActionError('');
    try { await interactions.remove.mutateAsync(row.id); } catch { setActionError('Không xóa được tương tác.'); }
  }

  const back = <Link to="/khach-hang" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" />Khách hàng</Link>;
  if (isPending) return <div className={shell} aria-busy="true">{back}<div className="h-40 animate-pulse rounded-2xl bg-secondary/60" /><div className="h-64 animate-pulse rounded-2xl bg-secondary/60" /></div>;
  if (loadError) return <div className={shell}>{back}<div role="alert" className="surface-card p-5">Không tải được khách hàng. Kiểm tra kết nối rồi thử lại.</div></div>;
  if (notFound) return <div className={shell}>{back}<div className="surface-card space-y-3 p-6"><p>Không tìm thấy khách hàng hoặc bạn không có quyền xem.</p>
    <Button asChild variant="outline"><Link to="/khach-hang">Về danh sách khách hàng</Link></Button></div></div>;

  const c = customer;
  const linkData = links.data || { appointments: [], tasks: [] };
  const left = <div className="space-y-5">
    {owned && <section className="surface-card p-5"><InteractionComposer key={composerPreset.key} defaultSummary={composerPreset.summary} customer={c} kind={composerKind} onKindChange={setComposerKind} inputRef={composerRef} /></section>}
    <section className="surface-card space-y-4 p-5"><h2 className="text-[1.05rem] font-medium">Lịch sử</h2>
      {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
      <CustomerTimeline interactions={interactions.interactions} appointments={linkData.appointments} tasks={linkData.tasks} owned={owned}
        loading={interactions.isPending} error={!!interactions.error || !!links.error}
        onEditInteraction={row => { setEditKind(row.kind); setEditing(row); }} onDeleteInteraction={removeInteraction}
        onOpenAppointment={item => setApptDialog({ open: true, item })} onOpenTask={item => setTaskDialog({ open: true, item })} />
      {!owned && <p className="text-xs text-muted-foreground">Lịch hẹn/công việc của người tạo không hiển thị với admin.</p>}
    </section>
    {owned && <div className="flex flex-wrap gap-2">
      <Button variant="outline" className="gap-1.5" onClick={() => setApptDialog({ open: true, item: null })}><CalendarPlus className="h-4 w-4" />Tạo lịch hẹn</Button>
      <Button variant="outline" className="gap-1.5" onClick={() => setTaskDialog({ open: true, item: null })}><ListPlus className="h-4 w-4" />Tạo công việc</Button>
    </div>}
  </div>;
  const panels = {
    activity: left,
    info: <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <InfoCard customer={c} owned={owned} today={today} onEdit={() => setFormSection('basic')} />
      <NeedsCard customer={c} owned={owned} onEdit={() => setFormSection('basic')} />
    </div>,
    portrait: <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <div className="space-y-5">
        <PortraitSummary customer={c} interactions={interactions.interactions} properties={properties.properties} today={today} />
        <ViewedPropertiesCard interactions={interactions.interactions} />
      </div>
      <PortraitCard customer={c} owned={owned} onEdit={() => setFormSection('portrait')} />
    </div>,
    properties: <CustomerProperties customerId={id} owned={owned} />,
    documents: <CustomerDocuments customerId={id} owned={owned} />,
  };

  return <div className={shell}>
    {back}
    {!owned && <p className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
      <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />Khách của {c.created_by || 'tài khoản khác'} · bạn đang xem với quyền admin (chỉ xem).</p>}
    {owned && nudge && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
      <span>Bổ sung chân dung để tư vấn sát hơn.</span>
      <span className="flex gap-2"><Button size="sm" onClick={() => { dismissNudge(); setFormSection('portrait'); }}>Nhập chân dung</Button>
        <Button size="sm" variant="ghost" onClick={dismissNudge}>Để sau</Button></span></div>}

    <header className="surface-card space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-primary">{CUSTOMER_NEEDS[c.need]}{c.property_type ? ` · ${c.property_type}` : ''}</p>
          <h1 className="break-words text-3xl">{c.full_name}</h1>
        </div>
        {owned && <Button variant="outline" onClick={() => setFormSection('basic')}>Sửa</Button>}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {owned ? <select aria-label="Giai đoạn" className="rounded-full border bg-secondary px-3 py-1.5 text-xs" value={c.stage} disabled={save.isPending}
          onChange={e => patch({ stage: e.target.value })}>{Object.entries(CUSTOMER_STAGES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select> :
          <span className="rounded-full bg-secondary px-3 py-1.5">{CUSTOMER_STAGES[c.stage]}</span>}
        {c.source && <span className="rounded-full border px-3 py-1.5 text-muted-foreground">Nguồn: {c.source}</span>}
        <span className="text-muted-foreground">Thêm ngày {formatDate((c.created_date || '').slice(0, 10))}</span>
      </div>
      {owned ? <ChipGroup label="Mức độ quan tâm" options={TEMPERATURES} value={c.temperature || ''} onChange={v => patch({ temperature: v })} /> :
        c.temperature && <p className="text-sm">Mức quan tâm: {TEMPERATURES[c.temperature]}</p>}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <CustomerQuickActions customer={c} size="md" onAction={owned ? kind => { setComposerKind(kind); setTab('activity'); } : undefined} />
        <FollowUpControl customer={c} owned={owned} today={today} onChange={date => save.mutateAsync({ id, data: { next_contact_date: date } })} />
      </div>
    </header>

    <div role="tablist" aria-label="Nội dung khách hàng" className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
      {TABS.map(([key, label]) => <button key={key} type="button" role="tab" id={`tab-${key}`} aria-selected={tab === key} aria-controls="customer-tabpanel" onClick={() => setTab(key)}
        className={cn('shrink-0 rounded-full border px-4 py-2 text-sm transition-colors', tab === key ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground')}>{label}</button>)}
    </div>
    <div id="customer-tabpanel" role="tabpanel" aria-labelledby={`tab-${tab}`}>{panels[tab]}</div>

    <CustomerForm open={!!formSection} onOpenChange={v => { if (!v) setFormSection(null); }} customer={c} section={formSection === 'portrait' ? 'portrait' : 'basic'}
      saving={save.isPending} onSave={async data => { await save.mutateAsync({ id, data }); setFormSection(null); }}
      onDelete={async () => { await remove.mutateAsync(id); setFormSection(null); navigate('/khach-hang'); }} />
    <AppointmentDialog open={apptDialog.open} onOpenChange={v => setApptDialog(d => ({ ...d, open: v }))} appointment={apptDialog.item}
      defaultCustomerId={id} defaultTitle={`Gặp ${c.full_name}`} onSave={saveAppointment}
      onDelete={async apptId => { await backend.entities.Appointment.delete(apptId); await refreshLinks(); }} />
    <TaskDialog open={taskDialog.open} onOpenChange={v => setTaskDialog(d => ({ ...d, open: v }))} task={taskDialog.item} defaultCustomerId={id} onSave={saveTask} />
    <Dialog open={!!editing} onOpenChange={v => { if (!v) setEditing(null); }}><DialogContent className="max-h-[90vh] overflow-y-auto">
      <DialogHeader><DialogTitle>Sửa tương tác</DialogTitle></DialogHeader>
      {editing && <InteractionComposer customer={c} kind={editKind} onKindChange={setEditKind} interaction={editing} onSaved={() => setEditing(null)} onCancel={() => setEditing(null)} />}
    </DialogContent></Dialog>
  </div>;
}
