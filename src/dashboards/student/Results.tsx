import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';

interface Attempt {
  id: string;
  examId: string;
  answers?: Record<string, unknown>;
  score: number;
  totalMarks: number;
  percentage: number;
  startedAt: unknown;
  submittedAt: unknown;
  status?: string;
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

export default function Results() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [examTitles, setExamTitles] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const snap = await getDocs(
          query(
            collection(db, 'examAttempts'),
            where('studentId', '==', user.uid),
            orderBy('submittedAt', 'desc'),
          ),
        );
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Attempt, 'id'>),
        })) as Attempt[];
        if (cancelled) return;
        setAttempts(list);

        const titles: Record<string, string> = {};
        for (const examId of [...new Set(list.map((a) => a.examId))]) {
          const examSnap = await getDoc(doc(db, 'exams', examId));
          if (examSnap.exists()) {
            titles[examId] = (examSnap.data() as { title?: string }).title ?? 'Exam';
          }
        }
        if (cancelled) return;
        setExamTitles(titles);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load your results.');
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
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24" />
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

  if (attempts.length === 0) {
    return (
      <Card className="p-4">
        <EmptyState
          title="No results yet"
          description="Your exam results will appear here after you submit an exam."
        />
        <div className="mt-4 text-center">
          <Link to="/dashboard/exams">
            <Button>Browse Exams</Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {attempts.map((attempt) => {
        const expanded = expandedId === attempt.id;
        const answered = attempt.answers ? Object.keys(attempt.answers).length : 0;
        const pct = attempt.percentage ?? 0;
        return (
          <Card key={attempt.id} className="overflow-hidden">
            <button
              type="button"
              onClick={() => setExpandedId(expanded ? null : attempt.id)}
              aria-expanded={expanded}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 sm:px-5"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  pct >= 50 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                }`}
              >
                {Math.round(pct)}%
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-gray-900">
                  {examTitles[attempt.examId] ?? 'Exam'}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  Score {attempt.score} / {attempt.totalMarks} ·{' '}
                  {toDate(attempt.submittedAt)?.toLocaleString() ?? '—'}
                </p>
              </div>
              <Badge
                className={
                  attempt.status === 'submitted'
                    ? 'bg-green-100 text-green-800'
                    : 'bg-gray-100 text-gray-700'
                }
              >
                {attempt.status ?? 'submitted'}
              </Badge>
              {expanded ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-gray-400" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" />
              )}
            </button>
            {expanded && (
              <div className="border-t border-gray-100 px-4 py-3 text-sm text-gray-600 sm:px-5">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-gray-400">Score</dt>
                    <dd className="font-semibold text-gray-900">
                      {attempt.score} / {attempt.totalMarks}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-gray-400">Percentage</dt>
                    <dd className="font-semibold text-gray-900">
                      {Math.round(pct * 10) / 10}%
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-gray-400">Questions answered</dt>
                    <dd className="font-semibold text-gray-900">{answered}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-gray-400">Started</dt>
                    <dd className="font-semibold text-gray-900">
                      {toDate(attempt.startedAt)?.toLocaleString() ?? '—'}
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 text-xs text-gray-500">
                  Per-question review is shown by the exam runner right after
                  submission. To see your answers again, retake the exam.
                </p>
                <div className="mt-3">
                  <Link to={`/dashboard/exams/${attempt.examId}`}>
                    <Button variant="outline">
                      <RotateCcw className="mr-1.5 h-4 w-4" />
                      Retake Exam
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
