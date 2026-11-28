import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Play,
  Trophy,
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Button, Card, EmptyState, Skeleton, StatCard } from '../../components/ui';

interface Course {
  id: string;
  title: string;
  instructorName?: string;
  thumbnailUrl?: string;
}

interface Enrollment {
  id: string;
  courseId: string;
  progress: number;
  status: string;
  enrolledAt: unknown;
}

interface Assignment {
  id: string;
  courseId: string;
  title: string;
  dueDate: unknown;
}

interface Exam {
  id: string;
  courseId?: string;
  title: string;
}

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type?: string;
  link?: string;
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

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export default function Overview() {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Record<string, Course>>({});
  const [pendingAssignments, setPendingAssignments] = useState(0);
  const [upcomingExams, setUpcomingExams] = useState<Exam[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!user?.uid) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const enrSnap = await getDocs(
          query(collection(db, 'enrollments'), where('studentId', '==', user.uid)),
        );
        const enrList = enrSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Enrollment, 'id'>),
        })) as Enrollment[];
        if (cancelled) return;
        setEnrollments(enrList);

        const courseIds = [...new Set(enrList.map((e) => e.courseId))];
        const courseMap: Record<string, Course> = {};
        for (const ids of chunk(courseIds, 10)) {
          const snap = await getDocs(
            query(collection(db, 'courses'), where(documentId(), 'in', ids)),
          );
          snap.docs.forEach((d) => {
            courseMap[d.id] = { id: d.id, ...(d.data() as Omit<Course, 'id'>) };
          });
        }
        if (cancelled) return;
        setCourses(courseMap);

        // Pending assignments: assignments of enrolled courses with no
        // submission from this student and a due date still in the future.
        let pending = 0;
        if (courseIds.length > 0) {
          const assignments: Assignment[] = [];
          for (const ids of chunk(courseIds, 10)) {
            const snap = await getDocs(
              query(collection(db, 'assignments'), where('courseId', 'in', ids)),
            );
            snap.docs.forEach((d) =>
              assignments.push({
                id: d.id,
                ...(d.data() as Omit<Assignment, 'id'>),
              }),
            );
          }
          const subSnap = await getDocs(
            query(
              collection(db, 'submissions'),
              where('studentId', '==', user.uid),
            ),
          );
          const submittedIds = new Set(
            subSnap.docs.map((d) => (d.data() as { assignmentId: string }).assignmentId),
          );
          const now = new Date();
          pending = assignments.filter((a) => {
            if (submittedIds.has(a.id)) return false;
            const due = toDate(a.dueDate);
            return !due || due >= now;
          }).length;
        }
        if (cancelled) return;
        setPendingAssignments(pending);

        // Upcoming exams: published exams of enrolled courses (plus general
        // exams with no course) that this student has not attempted yet.
        const exams: Exam[] = [];
        if (courseIds.length > 0) {
          for (const ids of chunk(courseIds, 10)) {
            const snap = await getDocs(
              query(
                collection(db, 'exams'),
                where('courseId', 'in', ids),
                where('isPublished', '==', true),
              ),
            );
            snap.docs.forEach((d) =>
              exams.push({ id: d.id, ...(d.data() as Omit<Exam, 'id'>) }),
            );
          }
        }
        const generalSnap = await getDocs(
          query(
            collection(db, 'exams'),
            where('courseId', '==', null),
            where('isPublished', '==', true),
          ),
        );
        generalSnap.docs.forEach((d) =>
          exams.push({ id: d.id, ...(d.data() as Omit<Exam, 'id'>) }),
        );
        const attSnap = await getDocs(
          query(
            collection(db, 'examAttempts'),
            where('studentId', '==', user.uid),
          ),
        );
        const attemptedIds = new Set(
          attSnap.docs.map((d) => (d.data() as { examId: string }).examId),
        );
        if (cancelled) return;
        setUpcomingExams(exams.filter((e) => !attemptedIds.has(e.id)).slice(0, 3));

        const notifSnap = await getDocs(
          query(
            collection(db, 'notifications'),
            where('userId', '==', user.uid),
            orderBy('createdAt', 'desc'),
            limit(5),
          ),
        );
        if (cancelled) return;
        setNotifications(
          notifSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<NotificationItem, 'id'>),
          })),
        );
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load your dashboard.');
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

  const completedCount = useMemo(
    () => enrollments.filter((e) => e.status === 'completed').length,
    [enrollments],
  );
  const overallProgress = useMemo(() => {
    if (enrollments.length === 0) return 0;
    const total = enrollments.reduce((sum, e) => sum + (e.progress || 0), 0);
    return Math.round(total / enrollments.length);
  }, [enrollments]);
  const continueLearning = useMemo(
    () =>
      [...enrollments]
        .filter((e) => e.status !== 'completed')
        .sort((a, b) => {
          const da = toDate(a.enrolledAt)?.getTime() ?? 0;
          const dbDate = toDate(b.enrolledAt)?.getTime() ?? 0;
          return dbDate - da;
        })
        .slice(0, 3),
    [enrollments],
  );

  const name =
    profile?.name || user?.displayName || user?.email?.split('@')[0] || 'Student';

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">
          Welcome back, {name}
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Here is your learning progress at a glance.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          title="Enrolled Courses"
          value={String(enrollments.length)}
          icon={<BookOpen className="h-5 w-5" />}
        />
        <StatCard
          title="Completed Courses"
          value={String(completedCount)}
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <StatCard
          title="Pending Assignments"
          value={String(pendingAssignments)}
          icon={<ClipboardList className="h-5 w-5" />}
        />
        <StatCard
          title="Upcoming Exams"
          value={String(upcomingExams.length)}
          icon={<Trophy className="h-5 w-5" />}
        />
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">Learning Progress</h3>
          <span className="text-sm font-bold text-indigo-600">{overallProgress}%</span>
        </div>
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-gray-100">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all"
            style={{ width: `${overallProgress}%` }}
          />
        </div>
        <p className="mt-2 text-sm text-gray-600">
          {enrollments.length === 0
            ? 'Enroll in a course to start tracking your progress.'
            : `${completedCount} of ${enrollments.length} courses completed.`}
        </p>
      </Card>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">Continue Learning</h3>
          <Link
            to="/dashboard/my-courses"
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            View all
          </Link>
        </div>
        {continueLearning.length === 0 ? (
          <Card className="p-4">
            <EmptyState
              title="Nothing in progress"
              description={
                enrollments.length === 0
                  ? 'You are not enrolled in any course yet. Explore courses to get started.'
                  : 'All your enrolled courses are complete. Explore more courses to keep learning.'
              }
            />
            {enrollments.length === 0 && (
              <div className="mt-4 text-center">
                <Link to="/dashboard/explore">
                  <Button>Explore Courses</Button>
                </Link>
              </div>
            )}
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {continueLearning.map((enr) => {
              const course = courses[enr.courseId];
              return (
                <Card key={enr.id} className="p-4">
                  <h4 className="truncate text-sm font-semibold text-gray-900">
                    {course?.title ?? 'Course'}
                  </h4>
                  {course?.instructorName && (
                    <p className="mt-0.5 truncate text-xs text-gray-500">
                      {course.instructorName}
                    </p>
                  )}
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${enr.progress || 0}%` }}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      {enr.progress || 0}% complete
                    </span>
                    <Link to="/dashboard/videos">
                      <Button variant="outline">
                        <Play className="mr-1.5 h-4 w-4" />
                        Resume
                      </Button>
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">Recent Activity</h3>
          <Link
            to="/dashboard/notifications"
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            All notifications
          </Link>
        </div>
        {notifications.length === 0 ? (
          <Card className="p-4">
            <EmptyState
              title="No recent activity"
              description="Notifications about your courses, assignments and exams will appear here."
            />
          </Card>
        ) : (
          <Card className="divide-y divide-gray-100">
            {notifications.map((n) => (
              <div key={n.id} className="flex items-start gap-3 px-4 py-3">
                <Award className="mt-0.5 h-5 w-5 shrink-0 text-indigo-500" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900">{n.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-sm text-gray-600">{n.body}</p>
                  <p className="mt-1 text-xs text-gray-400">
                    {toDate(n.createdAt)?.toLocaleString() ?? ''}
                  </p>
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>

      {upcomingExams.length > 0 && (
        <section>
          <h3 className="mb-3 text-base font-semibold text-gray-900">Upcoming Exams</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {upcomingExams.map((exam) => (
              <Card key={exam.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900">
                    {exam.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-gray-500">
                    {exam.courseId ? courses[exam.courseId]?.title ?? '' : 'General exam'}
                  </p>
                </div>
                <Link to={`/dashboard/exams/${exam.id}`}>
                  <Button variant="outline">Start</Button>
                </Link>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
