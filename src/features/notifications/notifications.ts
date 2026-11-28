import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import type { DocumentData, Query } from 'firebase/firestore';

/**
 * Notifications helper.
 *
 * Firestore schema — notifications/{id}:
 * { userId, title, body, type, link?, isRead, createdAt }
 *
 * The `users` collection stores one doc per user with a `role` field
 * ('student' | 'instructor' | 'admin'). notifyAll maps the plural role
 * names it receives ('students' | 'instructors') to those stored values.
 */

export type NotificationType = 'exam' | 'assignment' | 'certificate' | 'course' | 'general';

export async function notifyUser(
  userId: string,
  title: string,
  body: string,
  type: string,
  link?: string,
): Promise<void> {
  if (!userId) return;
  await addDoc(collection(db, 'notifications'), {
    userId,
    title,
    body,
    type,
    ...(link ? { link } : {}),
    isRead: false,
    createdAt: serverTimestamp(),
  });
}

export async function notifyAll(
  role: 'students' | 'instructors' | 'all',
  title: string,
  body: string,
  type: string,
  link?: string,
): Promise<void> {
  let usersQuery: Query<DocumentData>;
  if (role === 'all') {
    usersQuery = query(collection(db, 'users'));
  } else {
    // Stored roles are singular ('student' / 'instructor').
    const storedRole = role === 'students' ? 'student' : 'instructor';
    usersQuery = query(collection(db, 'users'), where('role', '==', storedRole));
  }
  const snap = await getDocs(usersQuery);
  // Sequential writes keep Firestore write bursts small for large cohorts.
  for (const userDoc of snap.docs) {
    await notifyUser(userDoc.id, title, body, type, link);
  }
}

export async function markAllRead(userId: string): Promise<void> {
  if (!userId) return;
  const snap = await getDocs(
    query(collection(db, 'notifications'), where('userId', '==', userId)),
  );
  const unread = snap.docs.filter((d) => d.data().isRead === false);
  await Promise.all(unread.map((d) => updateDoc(d.ref, { isRead: true })));
}
