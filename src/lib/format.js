import { format } from 'date-fns';
import { vi } from 'date-fns/locale';

export const formatDayLong = (date) =>
  format(date, "EEEE, d 'tháng' M", { locale: vi });

export const formatDayShort = (date) =>
  format(date, "d 'thg' M", { locale: vi });

export const formatMonthTitle = (date) =>
  format(date, "'Tháng' M, yyyy", { locale: vi });

export const formatWeekday = (date) =>
  format(date, 'EEEE', { locale: vi });

export const formatTime = (value) => {
  if (!value) return '';
  return format(new Date(value), 'HH:mm');
};

export const formatTimeRange = (start, end) => {
  if (!start) return '';
  if (!end) return formatTime(start);
  return `${formatTime(start)} – ${formatTime(end)}`;
};

export const greeting = (date = new Date()) => {
  const hour = date.getHours();
  if (hour < 11) return 'Chào buổi sáng';
  if (hour < 14) return 'Chào buổi trưa';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
};

export const excerpt = (text = '', max = 120) => {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).trimEnd()}…`;
};

const escapeHtml = (text = '') =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export const plainToHtml = (text = '') =>
  text
    .split('\n')
    .map((line) => escapeHtml(line))
    .join('<br>');

export const stripHtml = (html = '') =>
  (html || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h1|h2|h3)>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
