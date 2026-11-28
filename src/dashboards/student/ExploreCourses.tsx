import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { BookOpen, CheckCircle2, Search } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';

interface Course {
  id: string;
  title: string;
  description?: string;
  categoryName?: string;
  price?: number;
  instructorName?: string;
  thumbnailUrl?: string;
  isPublished?: boolean;
}

function formatPrice(price?: number): string {
  if (!price) return 'Free';
  return `Rs ${price.toLocaleString()}`;
}

export default function ExploreCourses() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrolledIds, setEnrolledIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [enrollingId, setEnrollingId] = useState<string | null>(null);

  const load = async (uid: string) => {
    setLoading(true);
    setError('');
    try {
      const snap = await getDocs(
        query(collection(db, 'courses'), where('isPublished', '==', true)),
      );
      setCourses(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) })),
      );
      const enrSnap = await getDocs(
        query(collection(db, 'enrollments'), where('studentId', '==', uid)),
      );
      setEnrolledIds(
        new Set(enrSnap.docs.map((d) => (d.data() as { courseId: string }).courseId)),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load courses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user?.uid) return;
    void load(user.uid);
  }, [user?.uid]);

  const categories = useMemo(() => {
    const cats = [...new Set(courses.map((c) => c.categoryName).filter(Boolean))] as string[];
    return ['All', ...cats.sort()];
  }, [courses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (category !== 'All' && c.categoryName !== category) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q) ||
        (c.instructorName ?? '').toLowerCase().includes(q)
      );
    });
  }, [courses, search, category]);

  const handleEnroll = async (course: Course) => {
    if (!user?.uid) return;
    setEnrollingId(course.id);
    setNotice('');
    setError('');
    try {
      // Guard against a double enrollment (e.g. double tap).
      const existing = await getDocs(
        query(
          collection(db, 'enrollments'),
          where('studentId', '==', user.uid),
          where('courseId', '==', course.id),
        ),
      );
      if (!existing.empty) {
        setEnrolledIds((prev) => new Set(prev).add(course.id));
        setNotice(`You are already enrolled in ${course.title}.`);
        return;
      }

      const isFree = !course.price || course.price <= 0;
      // Enrollment docs use the composite id "{uid}_{courseId}".
      await setDoc(doc(db, 'enrollments', `${user.uid}_${course.id}`), {
        studentId: user.uid,
        courseId: course.id,
        enrolledAt: serverTimestamp(),
        progress: 0,
        completedLessonIds: [],
        status: 'active',
        paymentStatus: isFree ? 'free' : 'pending',
        ...(isFree ? {} : { amountPaid: course.price }),
      });
      if (!isFree) {
        // A payment record for the admin to verify (manual approval —
        // no payment provider is wired, so nothing is charged here).
        await addDoc(collection(db, 'payments'), {
          studentId: user.uid,
          courseId: course.id,
          amount: course.price,
          method: 'manual',
          status: 'pending',
          createdAt: serverTimestamp(),
        });
      }
      setEnrolledIds((prev) => new Set(prev).add(course.id));
      setNotice(
        isFree
          ? `Enrolled in ${course.title}. Happy learning!`
          : `Enrollment request for ${course.title} recorded. Your payment is pending manual verification — you will get access once it is verified.`,
      );

      // Let the student know in their notifications feed as well.
      await addDoc(collection(db, 'notifications'), {
        userId: user.uid,
        title: isFree ? 'Enrolled in a course' : 'Enrollment pending verification',
        body: isFree
          ? `You enrolled in ${course.title}.`
          : `Your enrollment in ${course.title} is awaiting payment verification.`,
        type: 'enrollment',
        link: '/dashboard/my-courses',
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enrollment failed. Please try again.');
    } finally {
      setEnrollingId(null);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-48" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses, topics or instructors…"
            aria-label="Search courses"
            className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-3 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className="rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {notice && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            title={courses.length === 0 ? 'No courses published yet' : 'No matching courses'}
            description={
              courses.length === 0
                ? 'New courses will appear here once they are published.'
                : 'Try a different search or category.'
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((course) => {
            const enrolled = enrolledIds.has(course.id);
            const isFree = !course.price || course.price <= 0;
            return (
              <Card key={course.id} className="flex flex-col overflow-hidden">
                {course.thumbnailUrl ? (
                  <img
                    src={course.thumbnailUrl}
                    alt={course.title}
                    className="aspect-video w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-video w-full items-center justify-center bg-indigo-50">
                    <BookOpen className="h-10 w-10 text-indigo-400" />
                  </div>
                )}
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 text-base font-semibold text-gray-900">
                      {course.title}
                    </h3>
                    <Badge
                      className={
                        isFree
                          ? 'bg-green-100 text-green-800'
                          : 'bg-amber-100 text-amber-800'
                      }
                    >
                      {formatPrice(course.price)}
                    </Badge>
                  </div>
                  {course.categoryName && (
                    <p className="mt-1 text-xs font-medium uppercase tracking-wide text-gray-400">
                      {course.categoryName}
                    </p>
                  )}
                  {course.instructorName && (
                    <p className="mt-1 text-sm text-gray-500">{course.instructorName}</p>
                  )}
                  {course.description && (
                    <p className="mt-2 line-clamp-3 text-sm text-gray-600">
                      {course.description}
                    </p>
                  )}
                  <div className="mt-4 flex-1" />
                  {enrolled ? (
                    <Link to="/dashboard/my-courses">
                      <Button variant="outline" className="w-full">
                        <CheckCircle2 className="mr-1.5 h-4 w-4" />
                        Enrolled — Go to My Courses
                      </Button>
                    </Link>
                  ) : (
                    <Button
                      className="w-full"
                      disabled={enrollingId === course.id}
                      onClick={() => void handleEnroll(course)}
                    >
                      {enrollingId === course.id
                        ? 'Enrolling…'
                        : isFree
                          ? 'Enroll Free'
                          : `Enroll — ${formatPrice(course.price)}`}
                    </Button>
                  )}
                  {!isFree && !enrolled && (
                    <p className="mt-2 text-center text-xs text-gray-500">
                      Paid course — enrollment is activated after manual payment
                      verification.
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
