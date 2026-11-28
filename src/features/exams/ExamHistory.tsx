import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { History } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Badge, Card, EmptyState, Skeleton } from '../../components/ui';
import type { Timestamp } from 'firebase/firestore';

/**
 * Exam attempt history for a student.
 * Shows exam title, score, percentage and date; the Review link opens the
 * exam (ExamRunner shows the submitted result/review instead of restarting).
 */

interface HistoryRow {
  attemptId: string;
  examId: string;
  examTitle: string;
  score: number;
  totalMarks: number;
  percentage: number;
  submittedAt: Timestamp | null;
  autoSubmitted: boolean;
}

function formatDate(value: Timestamp | null): string {
  if (!value) return '—';
  try {
    return value.toDate().toLocaleString();
  } catch {
    return '—';
  }
}

export default function ExamHistory({ studentId }: { studentId?: string }) {
  const { user } = useAuth();
  const uid = studentId ?? user?.uid ?? '';

  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
        query(collection(db, 'examAttempts'), where('studentId', '==', uid)),
      );
      const submitted = snap.docs
        .map((d) => ({ id: d.id, data: d.data() }))
        .filter((a) => a.data.status === 'submitted');

      // Resolve exam titles (cached per exam id).
      const titles = new Map<string, string>();
      for (const a of submitted) {
        const examId = String(a.data.examId ?? '');
        if (!titles.has(examId)) {
          try {
            const examSnap = await getDoc(doc(db, 'exams', examId));
            titles.set(examId, examSnap.exists() ? String(examSnap.data().title ?? 'Exam') : 'Exam');
          } catch {
            titles.set(examId, 'Exam');
          }
        }
      }

      const mapped: HistoryRow[] = submitted.map((a) => ({
        attemptId: a.id,
        examId: String(a.data.examId ?? ''),
        examTitle: titles.get(String(a.data.examId ?? '')) ?? 'Exam',
        score: Number(a.data.score ?? 0),
        totalMarks: Number(a.data.totalMarks ?? 0),
        percentage: Number(a.data.percentage ?? 0),
        submittedAt: (a.data.submittedAt as Timestamp | null) ?? null,
        autoSubmitted: Boolean(a.data.autoSubmitted),
      }));
      mapped.sort(
        (x, y) => (y.submittedAt?.toMillis() ?? 0) - (x.submittedAt?.toMillis() ?? 0),
      );
      setRows(mapped);
    } catch {
      setError('Could not load exam history. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (!uid) {
    return <EmptyState title="Sign in to view exam history" description="Your submitted exams will appear here." />;
  }

  return (
    <div className="space-y-4">
      <h2 className="flex items-center gap-2 text-xl font-semibold">
        <History className="h-5 w-5" aria-hidden />
        Exam History
      </h2>

      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {rows.length === 0 ? (
        <EmptyState title="No exams taken yet" description="Exams you submit will show up here with your score." />
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.attemptId}>
              <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-medium">{row.examTitle}</p>
                  <p className="mt-0.5 text-xs text-gray-500">{formatDate(row.submittedAt)}</p>
                  {row.autoSubmitted && <Badge>Auto-submitted</Badge>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-right">
                    <span className="block text-lg font-semibold tabular-nums">
                      {row.score} / {row.totalMarks}
                    </span>
                    <span className="block text-xs text-gray-500">{row.percentage.toFixed(1)}%</span>
                  </span>
                  <Link
                    to={`/exams/${row.examId}`}
                    className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    Review
                  </Link>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
