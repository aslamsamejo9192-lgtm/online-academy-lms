/** Small shared helpers. No Firebase, no network — pure functions. */
import type { Timestamp } from 'firebase/firestore';

/** Join class names, skipping false / null / undefined. */
export function cn(
  ...classes: Array<string | false | null | undefined>
): string {
  return classes.filter(Boolean).join(' ');
}

type DateInput = Timestamp | Date | number | string | null | undefined;

function toDate(ts: DateInput): Date | null {
  if (ts === null || ts === undefined) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts === 'number' || typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  // Firestore Timestamp (duck-typed so plain { toDate } objects also work).
  if (typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate();
  }
  return null;
}

/** e.g. "28 Nov 2026". Returns "—" for a missing / invalid value. */
export function formatDate(ts: DateInput): string {
  const d = toDate(ts);
  if (!d) return '—';
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** e.g. "just now", "5 min ago", "3 hr ago", "2 days ago". */
export function timeAgo(ts: DateInput): string {
  const d = toDate(ts);
  if (!d) return '—';
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDate(d);
}

/** First letters of the first and last words, e.g. "Aslam Samejo" -> "AS". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** "Biology — Chapter 1" -> "biology-chapter-1". */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** PKR formatting: 1500 -> "Rs 1,500", 0 / negative -> "Free". */
export function formatPrice(n: number): string {
  if (!n || n <= 0) return 'Free';
  return `Rs ${Math.round(n).toLocaleString('en-US')}`;
}
