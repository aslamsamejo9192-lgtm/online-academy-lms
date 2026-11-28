import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  collection,
  documentId,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { Clock, FileQuestion, Play, RotateCcw } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';

interface Course {
  id: string;
  title: string;
}

interface Exam {
  id: string;
  courseId?: string | null;
  title: string;
  description?: string;
  durationMinutes: number;
  totalMarks: number;
  negativeMarking?: boolean;
}

interface Attempt {
  examId: string;
  percentage?: number;
  score?: number;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export default function Exams() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [courses, setCourses] = useState<Record<string, Course>>({});
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Record<string, Attempt>>({});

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
        const courseIds = [
          ...new Set(
            enrSnap.docs.map((d) => (d.data() as { courseId: string }).courseId),
          ),
        ];

        const courseMap: Record<string, Course> = {};
        // Fetch enrolled course titles.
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

        // Published exams of enrolled courses, plus general exams (no course).
        const examMap = new Map<string, Exam>();
        for (const ids of chunk(courseIds, 10)) {
          const snap = await getDocs(
            query(
              collection(db, 'exams'),
              where('courseId', 'in', ids),
              where('isPublished', '==', true),
            ),
          );
          snap.docs.forEach((d) =>
            examMap.set(d.id, { id: d.id, ...(d.data() as Omit<Exam, 'id'>) }),
          );
        }
        const generalSnap = await getDocs(
          query(
            collection(db, 'exams'),
            where('courseId', '==', null),
            where('isPublished', '==', true),
          ),
        );
        generalSnap.docs.forEach((d) =>
          examMap.set(d.id, { id: d.id, ...(d.data() as Omit<Exam, 'id'>) }),
        );
        if (cancelled) return;
        setExams([...examMap.values()]);

        const attSnap = await getDocs(
          query(collection(db, 'examAttempts'), where('studentId', '==', user.uid)),
        );
        const attMap: Record<string, Attempt> = {};
        attSnap.docs.forEach((d) => {
          const a = d.data() as Attempt;
          attMap[a.examId] = a;
        });
        if (cancelled) return;
        setAttempts(attMap);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load exams.');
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
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-36" />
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

  if (exams.length === 0) {
    return (
      <Card className="p-4">
        <EmptyState
          title="No exams available"
          description="Published exams for your enrolled courses will appear here."
        />
      </Card>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {exams.map((exam) => {
        const attempt = attempts[exam.id];
        return (
          <Card key={exam.id} className="flex flex-col p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="min-w-0 text-base font-semibold text-gray-900">
                {exam.title}
              </h3>
              {attempt && (
                <Badge className="shrink-0 bg-green-100 text-green-800">
                  Attempted · {attempt.percentage ?? 0}%
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-gray-500">
              {exam.courseId ? courses[exam.courseId]?.title ?? 'Course exam' : 'General exam'}
            </p>
            {exam.description && (
              <p className="mt-2 line-clamp-2 text-sm text-gray-600">{exam.description}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {exam.durationMinutes} minutes
              </span>
              <span className="inline-flex items-center gap-1">
                <FileQuestion className="h-3.5 w-3.5" />
                {exam.totalMarks} marks
              </span>
              {exam.negativeMarking && (
                <Badge className="bg-amber-100 text-amber-800">Negative marking</Badge>
              )}
            </div>
            <div className="mt-4 flex flex-1 items-end gap-2">
              <Button
                className="flex-1"
                onClick={() => navigate(`/dashboard/exams/${exam.id}`)}
              >
                {attempt ? (
                  <>
                    <RotateCcw className="mr-1.5 h-4 w-4" />
                    Retake Exam
                  </>
                ) : (
                  <>
                    <Play className="mr-1.5 h-4 w-4" />
                    Start Exam
                  </>
                )}
              </Button>
              {attempt && (
                <Link to="/dashboard/results">
                  <Button variant="outline">View Result</Button>
                </Link>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
