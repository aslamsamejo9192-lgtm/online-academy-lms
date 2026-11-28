import { useCallback, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { CircleCheckBig, FileText, Send, Upload } from 'lucide-react';
import { db, storage } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Badge, Button, Card, EmptyState, Skeleton, Textarea } from '../../components/ui';
import type { Timestamp as FirestoreTimestamp } from 'firebase/firestore';

/**
 * Student assignment submission.
 *
 * Firestore schema — assignments/{id}:
 * { courseId, title, description, instructions?, fileUrl?, dueDate,
 *   totalMarks, createdBy, createdAt }
 * submissions/{id}:
 * { assignmentId, studentId, text?, fileUrl?, fileName?, submittedAt,
 *   status, marks?, feedback? }
 *
 * A submission after dueDate is blocked ("deadline passed"). A graded
 * submission is final; an ungraded one can be updated before the deadline.
 */

interface Assignment {
  id: string;
  title: string;
  courseId: string;
  description?: string;
  instructions?: string;
  fileUrl?: string;
  dueDate: FirestoreTimestamp | null;
  totalMarks: number;
}

interface Submission {
  id: string;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  submittedAt: FirestoreTimestamp | null;
  status: string;
  marks?: number;
  feedback?: string;
}

function formatDate(value: FirestoreTimestamp | null): string {
  if (!value) return '—';
  try {
    return value.toDate().toLocaleString();
  } catch {
    return '—';
  }
}

export default function AssignmentSubmit({ assignmentId }: { assignmentId: string }) {
  const { user } = useAuth();
  const uid = user?.uid ?? '';

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deadlinePassed, setDeadlinePassed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const snap = await getDoc(doc(db, 'assignments', assignmentId));
      if (!snap.exists()) {
        setNotFound(true);
        return;
      }
      const data = snap.data();
      const dueDate = (data.dueDate as FirestoreTimestamp | null) ?? null;
      setDeadlinePassed(Boolean(dueDate && dueDate.toDate().getTime() < Date.now()));
      setAssignment({
        id: snap.id,
        title: String(data.title ?? 'Assignment'),
        courseId: String(data.courseId ?? ''),
        description: data.description as string | undefined,
        instructions: data.instructions as string | undefined,
        fileUrl: data.fileUrl as string | undefined,
        dueDate,
        totalMarks: Number(data.totalMarks ?? 0),
      });
      if (uid) {
        // Single-field query (avoids composite indexes); filter by student client-side.
        const sSnap = await getDocs(
          query(collection(db, 'submissions'), where('assignmentId', '==', assignmentId)),
        );
        const own = sSnap.docs.find((d) => d.data().studentId === uid);
        if (own) {
          const d = own;
          const s = d.data();
          setSubmission({
            id: d.id,
            text: s.text as string | undefined,
            fileUrl: s.fileUrl as string | undefined,
            fileName: s.fileName as string | undefined,
            submittedAt: (s.submittedAt as FirestoreTimestamp | null) ?? null,
            status: String(s.status ?? 'submitted'),
            marks: s.marks as number | undefined,
            feedback: s.feedback as string | undefined,
          });
          setText(String(s.text ?? ''));
        }
      }
    } catch {
      setError('Could not load this assignment. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [assignmentId, uid]);

  useEffect(() => {
    void load();
  }, [load]);

  const isGraded = submission?.status === 'graded';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignment || !uid || deadlinePassed || isGraded || submitting) return;
    if (!text.trim() && !file && !submission?.fileUrl) {
      setError('Write an answer or attach a file before submitting.');
      return;
    }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      let fileUrl = submission?.fileUrl;
      let fileName = submission?.fileName;
      if (file) {
        const storageRef = ref(storage, `assignments/${assignmentId}/${uid}/${file.name}`);
        await uploadBytes(storageRef, file);
        fileUrl = await getDownloadURL(storageRef);
        fileName = file.name;
      }
      // Firestore rejects undefined values, so only include set fields.
      const payload: Record<string, unknown> = {
        assignmentId,
        courseId: assignment?.courseId ?? '',
        studentId: uid,
        submittedAt: Timestamp.now(),
        status: 'submitted',
      };
      const trimmedText = text.trim();
      if (trimmedText) payload.text = trimmedText;
      if (fileUrl) payload.fileUrl = fileUrl;
      if (fileName) payload.fileName = fileName;
      if (submission) {
        await updateDoc(doc(db, 'submissions', submission.id), payload);
      } else {
        const refDoc = await addDoc(collection(db, 'submissions'), payload);
        setSubmission({
          id: refDoc.id,
          text: trimmedText || undefined,
          fileUrl,
          fileName,
          submittedAt: Timestamp.now(),
          status: 'submitted',
        });
      }
      setFile(null);
      setSuccess('Assignment submitted successfully.');
    } catch {
      setError('Could not submit the assignment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (notFound || !assignment) {
    return <EmptyState title="Assignment not found" description="This assignment may have been removed." />;
  }

  if (!uid) {
    return <EmptyState title="Sign in to submit" description="You need to be signed in as a student to submit this assignment." />;
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <Card className="p-5 sm:p-6">
        <h1 className="text-xl font-semibold">{assignment.title}</h1>
        {assignment.description && <p className="mt-2 text-sm text-gray-600">{assignment.description}</p>}
        {assignment.instructions && (
          <div className="mt-3 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">
            <span className="font-medium">Instructions: </span>
            {assignment.instructions}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <Badge>Total marks: {assignment.totalMarks}</Badge>
          <Badge>Due: {formatDate(assignment.dueDate)}</Badge>
          {assignment.fileUrl && (
            <a
              href={assignment.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-blue-600 underline"
            >
              <FileText className="h-4 w-4" aria-hidden />
              Assignment file
            </a>
          )}
        </div>
      </Card>

      {submission && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            <CircleCheckBig className="h-5 w-5 text-green-600" aria-hidden />
            <h2 className="font-semibold">Your submission</h2>
            <Badge>{submission.status === 'graded' ? 'Graded' : 'Submitted'}</Badge>
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Submitted {formatDate(submission.submittedAt)}
          </p>
          {submission.fileUrl && (
            <p className="mt-2 text-sm">
              <a href={submission.fileUrl} target="_blank" rel="noreferrer" className="text-blue-600 underline">
                {submission.fileName ?? 'Attached file'}
              </a>
            </p>
          )}
          {isGraded && (
            <div className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm">
              <p>
                <span className="font-medium">Marks: </span>
                {submission.marks ?? '—'} / {assignment.totalMarks}
              </p>
              {submission.feedback && (
                <p className="mt-1">
                  <span className="font-medium">Feedback: </span>
                  {submission.feedback}
                </p>
              )}
            </div>
          )}
        </Card>
      )}

      {deadlinePassed ? (
        <Card className="p-5">
          <p role="alert" className="text-sm font-medium text-red-600">
            The deadline has passed — submissions are closed for this assignment.
          </p>
        </Card>
      ) : isGraded ? (
        <p className="text-sm text-gray-600">
          This submission has been graded and can no longer be changed.
        </p>
      ) : (
        <Card className="p-5 sm:p-6">
          <h2 className="font-semibold">{submission ? 'Update your submission' : 'Submit your work'}</h2>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="assignment-text" className="mb-1 block text-sm font-medium">
                Your answer
              </label>
              <Textarea
                id="assignment-text"
                value={text}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value)}
                placeholder="Write your answer here…"
                rows={6}
              />
            </div>
            <div>
              <label htmlFor="assignment-file" className="mb-1 block text-sm font-medium">
                Attach a file (optional)
              </label>
              <label
                htmlFor="assignment-file"
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-4 py-3 text-sm text-gray-600 hover:border-gray-400"
              >
                <Upload className="h-4 w-4 shrink-0" aria-hidden />
                <span className="truncate">{file ? file.name : 'Choose a file to upload'}</span>
              </label>
              <input
                id="assignment-file"
                type="file"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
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

            <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
              <Send className="mr-2 h-4 w-4" aria-hidden />
              {submitting ? 'Submitting…' : submission ? 'Update submission' : 'Submit assignment'}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
