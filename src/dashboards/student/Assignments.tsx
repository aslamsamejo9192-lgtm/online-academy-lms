import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  documentId,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { CalendarClock, CheckCircle2, Clock, FileText } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Badge, Button, Card, EmptyState, Modal, Skeleton } from '../../components/ui';
import AssignmentSubmit from '../../features/assignments/AssignmentSubmit';

interface Course {
  id: string;
  title: string;
}

interface Assignment {
  id: string;
  courseId: string;
  title: string;
  description: string;
  instructions?: string;
  fileUrl?: string;
  dueDate: unknown;
  totalMarks: number;
}

interface Submission {
  id: string;
  assignmentId: string;
  status: string;
  marks?: number;
  feedback?: string;
  submittedAt: unknown;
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

type AssignmentStatus = 'graded' | 'submitted' | 'overdue' | 'pending';

export default function Assignments() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [courses, setCourses] = useState<Record<string, Course>>({});
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, Submission>>({});
  const [submitId, setSubmitId] = useState<string | null>(null);
  // Fixed "now" for status derivation, captured once per mount.
  const [nowMs] = useState(() => Date.now());

  const load = async (uid: string) => {
    setLoading(true);
    setError('');
    try {
      const enrSnap = await getDocs(
        query(collection(db, 'enrollments'), where('studentId', '==', uid)),
      );
      const courseIds = [
        ...new Set(
          enrSnap.docs.map((d) => (d.data() as { courseId: string }).courseId),
        ),
      ];
      if (courseIds.length === 0) {
        setCourses({});
        setAssignments([]);
        setSubmissions({});
        return;
      }

      const courseMap: Record<string, Course> = {};
      for (const ids of chunk(courseIds, 10)) {
        const snap = await getDocs(
          query(collection(db, 'courses'), where(documentId(), 'in', ids)),
        );
        snap.docs.forEach((d) => {
          courseMap[d.id] = { id: d.id, ...(d.data() as Omit<Course, 'id'>) };
        });
      }
      setCourses(courseMap);

      const list: Assignment[] = [];
      for (const ids of chunk(courseIds, 10)) {
        const snap = await getDocs(
          query(collection(db, 'assignments'), where('courseId', 'in', ids)),
        );
        snap.docs.forEach((d) =>
          list.push({ id: d.id, ...(d.data() as Omit<Assignment, 'id'>) }),
        );
      }
      list.sort((a, b) => {
        const da = toDate(a.dueDate)?.getTime() ?? 0;
        const dbDate = toDate(b.dueDate)?.getTime() ?? 0;
        return da - dbDate;
      });
      setAssignments(list);

      const subSnap = await getDocs(
        query(collection(db, 'submissions'), where('studentId', '==', uid)),
      );
      const subMap: Record<string, Submission> = {};
      subSnap.docs.forEach((d) => {
        const s = { id: d.id, ...(d.data() as Omit<Submission, 'id'>) };
        subMap[s.assignmentId] = s;
      });
      setSubmissions(subMap);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load assignments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user?.uid) return;
    void load(user.uid);
  }, [user?.uid]);

  const statusOf = (a: Assignment): AssignmentStatus => {
    const sub = submissions[a.id];
    if (sub) return sub.status === 'graded' ? 'graded' : 'submitted';
    const due = toDate(a.dueDate);
    if (due && due.getTime() < nowMs) return 'overdue';
    return 'pending';
  };

  const statusBadge: Record<AssignmentStatus, { label: string; className: string }> = {
    graded: { label: 'Graded', className: 'bg-green-100 text-green-800' },
    submitted: { label: 'Submitted', className: 'bg-blue-100 text-blue-800' },
    overdue: { label: 'Overdue', className: 'bg-red-100 text-red-800' },
    pending: { label: 'Pending', className: 'bg-amber-100 text-amber-800' },
  };

  const submitAssignment = useMemo(
    () => assignments.find((a) => a.id === submitId) ?? null,
    [assignments, submitId],
  );

  const handleCloseSubmit = () => {
    setSubmitId(null);
    // Refresh so a just-made submission (and its status) shows immediately.
    if (user?.uid) void load(user.uid);
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28" />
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

  if (assignments.length === 0) {
    return (
      <Card className="p-4">
        <EmptyState
          title="No assignments yet"
          description="Assignments for your enrolled courses will appear here with their due dates."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {assignments.map((a) => {
        const status = statusOf(a);
        const sub = submissions[a.id];
        const due = toDate(a.dueDate);
        return (
          <Card key={a.id} className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-gray-900">{a.title}</h3>
                <p className="mt-0.5 text-xs text-gray-500">
                  {courses[a.courseId]?.title ?? ''} · {a.totalMarks} marks
                </p>
              </div>
              <Badge className={statusBadge[status].className}>
                {statusBadge[status].label}
              </Badge>
            </div>

            {a.description && (
              <p className="mt-2 text-sm text-gray-600">{a.description}</p>
            )}
            {a.instructions && (
              <p className="mt-1 text-sm text-gray-600">
                <span className="font-medium text-gray-700">Instructions: </span>
                {a.instructions}
              </p>
            )}
            {a.fileUrl && (
              <a
                href={a.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline"
              >
                <FileText className="h-4 w-4" />
                Download assignment file
              </a>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="h-3.5 w-3.5" />
                Due {due ? due.toLocaleString() : '—'}
              </span>
              {Boolean(sub?.submittedAt) && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  Submitted {toDate(sub.submittedAt)?.toLocaleString() ?? ''}
                </span>
              )}
            </div>

            {status === 'graded' && sub && (
              <div className="mt-3 rounded-lg bg-green-50 px-3 py-2.5 text-sm">
                <p className="flex items-center gap-1.5 font-semibold text-green-800">
                  <CheckCircle2 className="h-4 w-4" />
                  Marks: {sub.marks ?? 0} / {a.totalMarks}
                </p>
                {sub.feedback && (
                  <p className="mt-1 text-green-700">
                    <span className="font-medium">Feedback: </span>
                    {sub.feedback}
                  </p>
                )}
              </div>
            )}

            <div className="mt-3">
              {status === 'graded' ? (
                <span className="text-sm font-medium text-green-700">
                  Graded — see your marks above.
                </span>
              ) : status === 'submitted' ? (
                <span className="text-sm text-gray-600">
                  Submitted — waiting for grading.
                </span>
              ) : (
                <Button onClick={() => setSubmitId(a.id)}>
                  {status === 'overdue' ? 'Submit (Late)' : 'Submit Assignment'}
                </Button>
              )}
            </div>
          </Card>
        );
      })}

      <Modal
        open={submitId !== null}
        onClose={handleCloseSubmit}
        title={submitAssignment ? `Submit: ${submitAssignment.title}` : 'Submit assignment'}
      >
        {submitAssignment && <AssignmentSubmit assignmentId={submitAssignment.id} />}
      </Modal>
    </div>
  );
}
