import { useEffect, useRef } from 'react';
import { backend } from '@/api/backend';
import { useToast } from '@/components/ui/use-toast';
import { formatTime } from '@/lib/format';
import { useAuth } from '@/lib/AuthContext';

const toArray = (data) => (Array.isArray(data) ? data : data?.items ?? []);

export default function ReminderWatcher() {
  const { toast } = useToast();
  const fired = useRef(new Set());
  const { user } = useAuth();

  useEffect(() => {
    let items = [];
    let disposed = false;

    const load = async () => {
      const rows = [];
      for (let skip = 0; ; skip += 100) {
        const data = toArray(await backend.entities.Appointment.list('start_time', 100, skip));
        rows.push(...data); if (data.length < 100) break;
      }
      if (!disposed) items = rows;
    };

    const check = () => {
      const now = Date.now();
      items.forEach((item) => {
        const reminderKey = `so-tay-reminder:${user?.id}:${item.id}:${item.start_time}:${item.remind_minutes}`;
        if (!item.start_time || item.is_completed || fired.current.has(reminderKey)) return;
        try { if (localStorage.getItem(reminderKey)) return; } catch { /* In-memory deduplication remains available. */ }
        const start = new Date(item.start_time).getTime();
        const lead = Number(item.remind_minutes ?? 0) * 60 * 1000;
        const delta = start - now;
        if (delta <= lead && delta > -24 * 60 * 60 * 1000) {
          fired.current.add(reminderKey);
          try { localStorage.setItem(reminderKey, '1'); } catch { /* In-memory deduplication remains available. */ }
          const when = formatTime(item.start_time);
          toast({
            title: `${delta < 0 ? 'Đã đến giờ' : 'Sắp tới'}: ${item.title}`,
            description: `${when}${item.location ? ` · ${item.location}` : ''}`,
            duration: 12000,
          });
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try { new Notification(item.title, {
              body: `${when}${item.location ? ` · ${item.location}` : ''}`,
              tag: item.id,
            }); } catch { /* The in-app reminder was already displayed. */ }
          }
        }
      });
    };

    load().then(check).catch(() => {});
    const unsubscribe = backend.entities.Appointment.subscribe(() => {
      load().then(check).catch(() => {});
    });
    const timer = setInterval(check, 30000);
    const refresh = setInterval(() => load().then(check).catch(() => {}), 60000);
    const onVisible = () => { if (document.visibilityState === 'visible') load().then(check).catch(() => {}); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      disposed = true;
      clearInterval(timer);
      clearInterval(refresh);
      document.removeEventListener('visibilitychange', onVisible);
      unsubscribe();
    };
  }, [toast, user?.id]);

  return null;
}
