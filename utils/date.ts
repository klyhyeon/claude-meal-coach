import { format, isToday, isYesterday } from 'date-fns';
import { ko } from 'date-fns/locale';

export function formatChatTime(dateString: string): string {
  const date = new Date(dateString);
  return format(date, 'a h:mm', { locale: ko });
}

export function formatDateHeader(dateString: string): string {
  const date = new Date(dateString);
  if (isToday(date)) return '오늘';
  if (isYesterday(date)) return '어제';
  return format(date, 'yyyy년 M월 d일 EEEE', { locale: ko });
}

export function formatShortDate(dateString: string): string {
  return format(new Date(dateString), 'M/d', { locale: ko });
}

export function isSameDay(a: string, b: string): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return da.getFullYear() === db.getFullYear()
    && da.getMonth() === db.getMonth()
    && da.getDate() === db.getDate();
}
