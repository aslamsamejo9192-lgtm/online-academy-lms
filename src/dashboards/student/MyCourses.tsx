import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  documentId,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { Award, Play } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';

interface Course {
  id: string;
  title: string;
  description?: string;
  instructorName?: string;
  thumbnailUrl?: string;
  category?: string;
}

interface Enrollment {
  id: string;
  courseId: string;
  progress: number;
  status: string;
  paymentStatus: string;
  enrolledAt: unknown;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export default function MyCourses() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Record<string, Course>>({});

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
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load your courses.');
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

  if (loading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-48" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (enrollments.length === 0) {
    return (
      <Card className="p-4">
        <EmptyState
          title="No courses yet"
          description="You are not enrolled in any course. Explore published courses and enroll to start learning."
        />
        <div className="mt-4 text-center">
          <Link to="/dashboard/explore">
            <Button>Explore Courses</Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {enrollments.map((enr) => {
        const course = courses[enr.courseId];
        const completed = enr.status === 'completed' || (enr.progress || 0) >= 100;
        return (
          <Card key={enr.id} className="flex flex-col overflow-hidden">
            {course?.thumbnailUrl ? (
              <img
                src={course.thumbnailUrl}
                alt={course.title}
                className="aspect-video w-full object-cover"
              />
            ) : (
              <div className="flex aspect-video w-full items-center justify-center bg-indigo-50 text-2xl font-bold text-indigo-600">
                {course?.title?.charAt(0).toUpperCase() ?? 'C'}
              </div>
            )}
            <div className="flex flex-1 flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="min-w-0 text-base font-semibold text-gray-900">
                  {course?.title ?? 'Course'}
                </h3>
                <Badge className={completed ? 'bg-green-100 text-green-800' : 'bg-indigo-50 text-indigo-700'}>
                  {completed ? 'Completed' : 'In Progress'}
                </Badge>
              </div>
              {course?.instructorName && (
                <p className="mt-1 text-sm text-gray-500">{course.instructorName}</p>
              )}
              {course?.description && (
                <p className="mt-2 line-clamp-2 text-sm text-gray-600">
                  {course.description}
                </p>
              )}
              {enr.paymentStatus === 'pending' && (
                <p className="mt-2 rounded-md bg-amber-50 px-2 py-1.5 text-xs font-medium text-amber-800">
                  Payment pending — awaiting manual verification.
                </p>
              )}
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs font-medium text-gray-600">
                  <span>Progress</span>
                  <span>{enr.progress || 0}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-gray-100">
                  <div
                    className={`h-full rounded-full ${completed ? 'bg-green-500' : 'bg-indigo-600'}`}
                    style={{ width: `${Math.min(100, enr.progress || 0)}%` }}
                  />
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <Link to="/dashboard/videos" className="flex-1">
                  <Button className="w-full" variant={completed ? 'outline' : undefined}>
                    <Play className="mr-1.5 h-4 w-4" />
                    {completed ? 'Review Lessons' : 'Continue'}
                  </Button>
                </Link>
                {completed && (
                  <Link to="/dashboard/certificates">
                    <Button variant="outline">
                      <Award className="mr-1.5 h-4 w-4" />
                      Certificate
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
