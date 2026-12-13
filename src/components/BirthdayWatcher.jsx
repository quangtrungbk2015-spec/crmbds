import { useEffect, useRef } from 'react';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { useCustomersQuery } from '@/hooks/useCustomers';
import { localToday } from '@/lib/customers';
import { birthdayReminders } from '@/lib/customer-profile';

// Reminds about own customers' birthdays from 08:00 the day before and on the day, once per device.
// Like appointment reminders it only runs while the app is open.
export default function BirthdayWatcher() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { ownCustomers } = useCustomersQuery();
  const fired = useRef(new Set());

  useEffect(() => {
    if (!user?.id) return undefined;
    const check = () => {
      const now = new Date();
      for (const r of birthdayReminders(ownCustomers, localToday(now), now.getHours())) {
        const key = `so-tay-birthday:${user.id}:${r.key}`;
        if (fired.current.has(key)) continue;
        try { if (localStorage.getItem(key)) continue; localStorage.setItem(key, '1'); } catch { /* In-memory deduplication remains available. */ }
        fired.current.add(key);
        toast({ title: r.title, description: r.body, duration: 15000 });
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try { new Notification(r.title, { body: r.body, tag: key }); } catch { /* The in-app reminder was already displayed. */ }
        }
      }
    };
    check();
    const timer = setInterval(check, 60000);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [ownCustomers, user?.id, toast]);

  return null;
}
