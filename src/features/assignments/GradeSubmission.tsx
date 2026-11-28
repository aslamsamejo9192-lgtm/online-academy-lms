import { useCallback, useEffect, useState } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { FileText, GraduationCap } from 'lucide-react';
import { db } from '../../lib/firebase';
import { Badge, Button, Card, EmptyState, Input, Skeleton, Textarea } from '../../components/ui';
import { notifyUser } from '../notifications/notifications';
import type { Timestamp as FirestoreTimestamp } from 'firebase/firestore';

/**
 * Instructor grading form for one submission.
 * Saves { marks, feedback, status: 'graded' } and notifies the student.
 */

interface LoadedSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  submittedAt: FirestoreTimestamp | null;
  status: string;
  marks?: number;
  feedback?: string;
}

interface LoadedAssignment {
  title: string;
  totalMarks: number;
}

export default function GradeSubmission({
  submissionId,
  onGraded,
}: {
  submissionId: string;
  onGraded?: () => void;
}) {
  const [submission, setSubmission] = useState<LoadedSubmission | null>(null);
  const [assignment, setAssignment] = useState<LoadedAssignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [marks, setMarks] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const snap = await getDoc(doc(db, 'submissions', submissionId));
      if (!snap.exists()) {
        setNotFound(true);
        return;
      }
      const data = snap.data();
      const loaded: LoadedSubmission = {
        id: snap.id,
        assignmentId: String(data.assignmentId ?? ''),
        studentId: String(data.studentId ?? ''),
        text: data.text as string | undefined,
        fileUrl: data.fileUrl as string | undefined,
        fileName: data.fileName as string | undefined,
        submittedAt: (data.submittedAt as FirestoreTimestamp | null) ?? null,
        status: String(data.status ?? 'submitted'),
        marks: data.marks as number | undefined,
        feedback: data.feedback as string | undefined,
      };
      setSubmission(loaded);
      setMarks(loaded.marks !== undefined ? String(loaded.marks) : '');
      setFeedback(loaded.feedback ?? '');

      if (loaded.assignmentId) {
        const aSnap = await getDoc(doc(db, 'assignments', loaded.assignmentId));
        if (aSnap.exists()) {
          const a = aSnap.data();
          setAssignment({
            title: String(a.title ?? 'Assignment'),
            totalMarks: Number(a.totalMarks ?? 0),
          });
        }
      }
    } catch {
      setError('Could not load this submission. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [submissionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalMarks = assignment?.totalMarks ?? 0;
  const marksNumber = marks.trim() === '' ? NaN : Number(marks);
  const marksValid =
    !Number.isNaN(marksNumber) && marksNumber >= 0 && marksNumber <= totalMarks;

  const handleGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submission || !marksValid || saving) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await updateDoc(doc(db, 'submissions', submission.id), {
        marks: marksNumber,
        feedback: feedback.trim(),
        status: 'graded',
      });
      // Notify the student that their assignment has been graded.
      await notifyUser(
        submission.studentId,
        'Your assignment has been graded',
        `Your submission for "${assignment?.title ?? 'an assignment'}" was graded: ${marksNumber} / ${totalMarks} marks.`,
        'assignment',
        '/dashboard/assignments',
      );
      setSubmission((prev) =>
        prev ? { ...prev, marks: marksNumber, feedback: feedback.trim(), status: 'graded' } : prev,
      );
      setSuccess('Grade saved and the student has been notified.');
      onGraded?.();
    } catch {
      setError('Could not save the grade. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (notFound || !submission) {
    return <EmptyState title="Submission not found" description="This submission may have been removed." />;
  }

  return (
    <Card className="mx-auto w-full max-w-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <GraduationCap className="h-5 w-5" aria-hidden />
        <h1 className="text-lg font-semibold">Grade submission</h1>
        <Badge>{submission.status === 'graded' ? 'Graded' : 'Awaiting grade'}</Badge>
      </div>
      <p className="mt-1 text-sm text-gray-600">
        {assignment?.title ?? 'Assignment'}
        {totalMarks > 0 && ` · Total marks: ${totalMarks}`}
      </p>

      <div className="mt-4 rounded-md bg-gray-50 px-3 py-3 text-sm">
        {submission.text ? (
          <p className="whitespace-pre-wrap">{submission.text}</p>
        ) : (
          <p className="text-gray-500">No written answer provided.</p>
        )}
        {submission.fileUrl && (
          <p className="mt-2">
            <a
              href={submission.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-blue-600 underline"
            >
              <FileText className="h-4 w-4" aria-hidden />
              {submission.fileName ?? 'Attached file'}
            </a>
          </p>
        )}
        <p className="mt-2 text-xs text-gray-500">
          Submitted{' '}
          {submission.submittedAt ? submission.submittedAt.toDate().toLocaleString() : '—'}
        </p>
      </div>

      <form onSubmit={handleGrade} className="mt-5 space-y-4">
        <div>
          <label htmlFor="grade-marks" className="mb-1 block text-sm font-medium">
            Marks (0 – {totalMarks})
          </label>
          <Input
            id="grade-marks"
            type="number"
            min={0}
            max={totalMarks}
            step="0.5"
            value={marks}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMarks(e.target.value)}
            placeholder={`0 – ${totalMarks}`}
          />
          {marks.trim() !== '' && !marksValid && (
            <p className="mt-1 text-xs text-red-600">
              Marks must be a number between 0 and {totalMarks}.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="grade-feedback" className="mb-1 block text-sm font-medium">
            Feedback
          </label>
          <Textarea
            id="grade-feedback"
            value={feedback}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFeedback(e.target.value)}
            placeholder="Feedback for the student…"
            rows={4}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="text-sm text-green-700">
            {success}
          </p>
        )}

        <Button type="submit" disabled={saving || !marksValid} className="w-full sm:w-auto">
          {saving ? 'Saving…' : submission.status === 'graded' ? 'Update grade' : 'Save grade'}
        </Button>
      </form>
    </Card>
  );
}
