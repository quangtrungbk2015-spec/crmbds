import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import { canManage, assignmentFor } from '@/lib/assignment';
import AssigneeSelect from '@/components/AssigneeSelect';
import CustomerSelect from '@/components/CustomerSelect';

const REMIND_OPTIONS = [
  { value: '0', label: 'Đúng giờ' },
  { value: '5', label: 'Trước 5 phút' },
  { value: '10', label: 'Trước 10 phút' },
  { value: '15', label: 'Trước 15 phút' },
  { value: '30', label: 'Trước 30 phút' },
  { value: '60', label: 'Trước 1 giờ' },
  { value: '1440', label: 'Trước 1 ngày' },
];

const emptyForm = (defaultDate, defaultCustomerId = '', defaultTitle = '') => ({
  title: defaultTitle,
  notes: '',
  location: '',
  date: format(defaultDate || new Date(), 'yyyy-MM-dd'),
  startTime: '09:00',
  endTime: '',
  remind_minutes: '10',
  is_completed: false,
  customer_id: defaultCustomerId,
  ...assignmentFor(null),
});

export default function AppointmentDialog({
  open,
  onOpenChange,
  appointment,
  defaultDate = undefined,
  defaultCustomerId = '',
  defaultTitle = '',
  onSave,
  onDelete,
}) {
  const [form, setForm] = useState(emptyForm(defaultDate, defaultCustomerId, defaultTitle));
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const { user } = useAuth();
  const editable = canManage(appointment, user);

  useEffect(() => {
    if (!open) return;
    setConfirming(false);
    setError('');
    if (appointment) {
      const start = appointment.start_time ? new Date(appointment.start_time) : new Date();
      setForm({
        title: appointment.title || '',
        notes: appointment.notes || '',
        location: appointment.location || '',
        date: format(start, 'yyyy-MM-dd'),
        startTime: format(start, 'HH:mm'),
        endTime: appointment.end_time ? format(new Date(appointment.end_time), 'HH:mm') : '',
        remind_minutes: String(appointment.remind_minutes ?? 10),
        is_completed: !!appointment.is_completed,
        assignee_member_id: appointment.assignee_member_id || '',
        assignee_user_id: appointment.assignee_user_id || '',
        assignee_name: appointment.assignee_name || '',
        customer_id: appointment.customer_id || '',
      });
    } else {
      setForm(emptyForm(defaultDate, defaultCustomerId, defaultTitle));
    }
  }, [open, appointment, defaultDate, defaultCustomerId, defaultTitle]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    if (saving || !form.title.trim() || !editable) return;
    setError('');
    const start = new Date(`${form.date}T${form.startTime}:00`);
    const end = form.endTime ? new Date(`${form.date}T${form.endTime}:00`) : null;
    if (!Number.isFinite(start.getTime()) || (end && (!Number.isFinite(end.getTime()) || end <= start))) {
      setError('Hãy nhập ngày giờ hợp lệ; giờ kết thúc phải sau giờ bắt đầu.'); return;
    }
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      notes: form.notes,
      location: form.location,
      start_time: start.toISOString(),
      end_time: end && end > start ? end.toISOString() : null,
      remind_minutes: Number(form.remind_minutes),
      is_completed: form.is_completed,
      assignee_member_id: form.assignee_member_id,
      assignee_user_id: form.assignee_user_id,
      assignee_name: form.assignee_name,
      customer_id: form.customer_id,
    };
    try { await onSave(payload, appointment?.id); onOpenChange(false); }
    catch { setError('Không lưu được lịch hẹn. Hãy kiểm tra kết nối và thử lại.'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (saving || !editable) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setSaving(true); setError('');
    try { await onDelete(appointment.id); onOpenChange(false); }
    catch { setError('Không xóa được lịch hẹn. Hãy thử lại.'); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={value => { if (!saving) onOpenChange(value); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto max-w-lg gap-0 border-border/80 bg-card p-0">
        <DialogHeader className="hairline px-6 py-4">
          <DialogTitle className="font-display text-[1.05rem] font-medium">
            {!editable ? 'Lịch hẹn được giao' : appointment ? 'Sửa nhắc hẹn' : 'Nhắc hẹn mới'}
          </DialogTitle>
        </DialogHeader>

        {!editable && <p className="px-6 pt-4 text-sm text-muted-foreground">Người giao quản lý nội dung. Bạn có thể đánh dấu hoàn thành tại danh sách lịch hẹn.</p>}
        <fieldset disabled={!editable || saving} className="min-w-0 space-y-4 px-6 py-5">
          {editable ? <AssigneeSelect value={form.assignee_member_id} onChange={value => setForm(prev => ({ ...prev, ...value }))} /> :
            <p className="text-sm">Phụ trách: {form.assignee_name || 'Chưa giao'}</p>}
          {editable && <CustomerSelect value={form.customer_id} onChange={value => set('customer_id', value)} />}
          <div className="space-y-1.5">
            <Label htmlFor="appt-title" className="text-[0.75rem] text-muted-foreground">
              Việc cần nhớ
            </Label>
            <Input
              id="appt-title"
              value={form.title}
              onChange={(event) => set('title', event.target.value)}
              placeholder="Ví dụ: Họp với khách hàng"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="appt-date" className="text-[0.75rem] text-muted-foreground">
                Ngày
              </Label>
              <Input
                id="appt-date"
                type="date"
                value={form.date}
                onChange={(event) => set('date', event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[0.75rem] text-muted-foreground">Nhắc trước</Label>
              <Select value={form.remind_minutes} onValueChange={(value) => set('remind_minutes', value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REMIND_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="appt-start" className="text-[0.75rem] text-muted-foreground">
                Bắt đầu
              </Label>
              <Input
                id="appt-start"
                type="time"
                value={form.startTime}
                onChange={(event) => set('startTime', event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="appt-end" className="text-[0.75rem] text-muted-foreground">
                Kết thúc (không bắt buộc)
              </Label>
              <Input
                id="appt-end"
                type="time"
                value={form.endTime}
                onChange={(event) => set('endTime', event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="appt-location" className="text-[0.75rem] text-muted-foreground">
              Địa điểm
            </Label>
            <Input
              id="appt-location"
              value={form.location}
              onChange={(event) => set('location', event.target.value)}
              placeholder="Văn phòng, Google Meet, số điện thoại…"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="appt-notes" className="text-[0.75rem] text-muted-foreground">
              Ghi chú
            </Label>
            <textarea
              id="appt-notes"
              value={form.notes}
              onChange={(event) => set('notes', event.target.value)}
              rows={2}
              className="w-full resize-none rounded-lg border border-input bg-background/60 px-3 py-2 text-[0.88rem] outline-none focus:border-primary/40 focus:ring-2 focus:ring-primary/10"
            />
          </div>

          <button
            type="button"
            onClick={() => set('is_completed', !form.is_completed)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-[0.75rem] transition-colors',
              form.is_completed
                ? 'border-primary/30 bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:text-foreground'
            )}
          >
            {form.is_completed ? 'Đã hoàn thành' : 'Đánh dấu hoàn thành'}
          </button>
        </fieldset>
        {error && <p role="alert" className="px-6 pb-3 text-sm text-destructive">{error}</p>}

        <DialogFooter className="hairline border-b-0 border-t px-6 py-3.5 sm:justify-between">
          {appointment && editable ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              disabled={saving}
              className={cn('gap-1.5 text-destructive hover:text-destructive', confirming && 'bg-destructive/10')}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {confirming ? 'Chắc chắn xoá?' : 'Xoá'}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={saving} onClick={() => onOpenChange(false)}>
              Đóng
            </Button>
            {editable && <Button size="sm" onClick={handleSave} disabled={saving || !form.title.trim()}>
              {saving ? 'Đang lưu…' : 'Lưu'}
            </Button>}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
