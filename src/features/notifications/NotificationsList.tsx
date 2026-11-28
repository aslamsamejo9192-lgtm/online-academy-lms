import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Bell, CheckCheck } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';
import { markAllRead } from './notifications';
import type { Timestamp } from 'firebase/firestore';

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  link?: string;
  isRead: boolean;
  createdAt?: Timestamp | null;
}

function formatDate(value?: Timestamp | null): string {
  if (!value) return '';
  try {
    return value.toDate().toLocaleString();
  } catch {
    return '';
  }
}

const TYPE_LABELS: Record<string, string> = {
  exam: 'Exam',
  assignment: 'Assignment',
  certificate: 'Certificate',
  course: 'Course',
  general: 'General',
};

export default function NotificationsList({ userId }: { userId?: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const uid = userId ?? user?.uid ?? '';

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    if (!uid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      // Single-field query, sorted client-side (avoids composite indexes).
      const snap = await getDocs(
        query(collection(db, 'notifications'), where('userId', '==', uid)),
      );
      const mapped = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title ?? ''),
          body: String(data.body ?? ''),
          type: String(data.type ?? 'general'),
          link: data.link as string | undefined,
          isRead: Boolean(data.isRead),
          createdAt: (data.createdAt as Timestamp | null) ?? null,
        };
      });
      mapped.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      setItems(mapped);
    } catch {
      setError('Could not load notifications. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleOpen = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await updateDoc(doc(db, 'notifications', item.id), { isRead: true });
      } catch {
        // Non-fatal: still navigate even if the read flag fails to save.
      }
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
    }
    if (item.link) navigate(item.link);
  };

  const handleMarkAllRead = async () => {
    if (!uid || items.every((n) => n.isRead)) return;
    setMarkingAll(true);
    try {
      await markAllRead(uid);
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      setError('Could not mark notifications as read. Please try again.');
    } finally {
      setMarkingAll(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (!uid) {
    return <EmptyState title="Sign in to view notifications" description="Notifications appear here once you are signed in." />;
  }

  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Bell className="h-5 w-5" aria-hidden />
          Notifications
          {unreadCount > 0 && <Badge>{unreadCount} unread</Badge>}
        </h2>
        <Button onClick={handleMarkAllRead} disabled={markingAll || unreadCount === 0}>
          <CheckCheck className="mr-2 h-4 w-4" aria-hidden />
          {markingAll ? 'Marking…' : 'Mark all read'}
        </Button>
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <EmptyState title="No notifications yet" description="Exam results, assignment grades and course updates will show up here." />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id}>
              <Card
                className={`cursor-pointer transition hover:shadow-md ${
                  item.isRead ? 'opacity-75' : 'border-l-4 border-l-blue-600'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleOpen(item)}
                  className="block w-full p-4 text-left"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{item.title}</span>
                    <Badge>{TYPE_LABELS[item.type] ?? item.type}</Badge>
                    {!item.isRead && <Badge>Unread</Badge>}
                  </span>
                  <span className="mt-1 block text-sm text-gray-600">{item.body}</span>
                  {item.createdAt && (
                    <span className="mt-1 block text-xs text-gray-500">{formatDate(item.createdAt)}</span>
                  )}
                </button>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
