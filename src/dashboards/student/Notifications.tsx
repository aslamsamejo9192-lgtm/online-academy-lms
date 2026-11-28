import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Bell, CheckCheck } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Badge, Card, EmptyState, Skeleton } from '../../components/ui';

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type?: string;
  link?: string;
  isRead: boolean;
  createdAt: unknown;
}

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

const TYPE_BADGE: Record<string, string> = {
  enrollment: 'bg-indigo-50 text-indigo-700',
  certificate: 'bg-amber-100 text-amber-800',
  assignment: 'bg-blue-100 text-blue-800',
  exam: 'bg-purple-100 text-purple-800',
  announcement: 'bg-gray-100 text-gray-700',
};

export default function Notifications() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const markedRef = useRef(false);

  useEffect(() => {
    if (!user?.uid) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const snap = await getDocs(
          query(
            collection(db, 'notifications'),
            where('userId', '==', user.uid),
            orderBy('createdAt', 'desc'),
          ),
        );
        if (cancelled) return;
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NotificationItem, 'id'>),
        }));
        setNotifications(list);

        // Mark all as read on open (once per mount).
        const unread = list.filter((n) => !n.isRead);
        if (unread.length > 0 && !markedRef.current) {
          markedRef.current = true;
          const batch = writeBatch(db);
          unread.forEach((n) => {
            batch.update(doc(db, 'notifications', n.id), { isRead: true });
          });
          await batch.commit();
          if (!cancelled) {
            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
          }
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load notifications.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const handleMarkAllRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, 'notifications', n.id), { isRead: true });
      });
      await batch.commit();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not mark notifications as read.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    );
  }

  if (error && notifications.length === 0) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (notifications.length === 0) {
    return (
      <Card className="p-4">
        <EmptyState
          title="No notifications"
          description="You are all caught up. Notifications about courses, assignments, exams and certificates will appear here."
        />
      </Card>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {unreadCount > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-600">
            {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
          </p>
          <button
            type="button"
            onClick={() => void handleMarkAllRead()}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline"
          >
            <CheckCheck className="h-4 w-4" />
            Mark all as read
          </button>
        </div>
      )}
      <Card className="divide-y divide-gray-100">
        {notifications.map((n) => {
          const content = (
            <div className="flex items-start gap-3 px-4 py-3">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                  n.isRead ? 'bg-gray-100' : 'bg-indigo-100'
                }`}
              >
                <Bell
                  className={`h-4 w-4 ${n.isRead ? 'text-gray-400' : 'text-indigo-600'}`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p
                    className={`text-sm ${n.isRead ? 'font-medium text-gray-700' : 'font-semibold text-gray-900'}`}
                  >
                    {n.title}
                  </p>
                  {n.type && (
                    <Badge className={TYPE_BADGE[n.type] ?? 'bg-gray-100 text-gray-700'}>
                      {n.type}
                    </Badge>
                  )}
                  {!n.isRead && (
                    <span className="h-2 w-2 rounded-full bg-indigo-600" aria-label="Unread" />
                  )}
                </div>
                <p className="mt-0.5 text-sm text-gray-600">{n.body}</p>
                <p className="mt-1 text-xs text-gray-400">
                  {toDate(n.createdAt)?.toLocaleString() ?? ''}
                </p>
              </div>
            </div>
          );
          return n.link ? (
            <Link key={n.id} to={n.link} className="block hover:bg-gray-50">
              {content}
            </Link>
          ) : (
            <div key={n.id}>{content}</div>
          );
        })}
      </Card>
    </div>
  );
}
