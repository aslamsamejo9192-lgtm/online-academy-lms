import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ChevronLeft,
  ChevronRight,
  CircleCheckBig,
  CircleX,
  Clock,
  Flag,
  Timer,
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Badge, Button, Card, EmptyState, Modal, Skeleton } from '../../components/ui';
import type { Timestamp as FirestoreTimestamp } from 'firebase/firestore';

/**
 * Exam taking flow.
 *
 * Phases: loading → instructions → taking → result (with optional review).
 * Correct answers (correctIndex) are loaded for client-side scoring but are
 * NEVER rendered before submission — the review screen only renders after
 * a submitted attempt exists and exam.showResultImmediately is true.
 *
 * Timer: a single interval stored in a ref, driven by an absolute end time,
 * so re-renders never reset it. An in-progress attempt resumes with the
 * remaining time computed from its startedAt.
 */

interface Exam {
  id: string;
  title: string;
  description?: string;
  courseId?: string | null;
  durationMinutes: number;
  totalMarks: number;
  questionCount?: number;
  negativeMarking: number;
  randomize: boolean;
  showResultImmediately: boolean;
  isPublished: boolean;
}

interface Question {
  id: string;
  text: string;
  options: string[];
  correctIndex: number;
  marks: number;
  explanation?: string;
}

interface Attempt {
  id: string;
  answers: Record<string, number>;
  score: number;
  totalMarks: number;
  percentage: number;
  submittedAt?: FirestoreTimestamp | null;
  autoSubmitted?: boolean;
}

type Phase = 'loading' | 'instructions' | 'taking' | 'result';

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function scoreAnswers(
  questions: Question[],
  answers: Record<string, number>,
  negativeMarking: number,
): number {
  let score = 0;
  for (const q of questions) {
    const selected = answers[q.id];
    if (selected === undefined) continue;
    if (selected === q.correctIndex) score += q.marks;
    else score -= negativeMarking;
  }
  return Math.max(0, score);
}

/**
 * Loads the exam's questions. Firestore rules only let a student read
 * questions while they have an attempt for this exam (in progress or
 * submitted), so this must ONLY be called after the attempt doc exists
 * (or a submitted attempt was found) — never on first mount.
 */
async function loadQuestions(
  examId: string,
  randomize: boolean,
): Promise<Question[]> {
  const qSnap = await getDocs(
    query(collection(db, 'questions'), where('examId', '==', examId)),
  );
  const loaded: Question[] = qSnap.docs.map((d) => {
    const q = d.data();
    return {
      id: d.id,
      text: String(q.text ?? ''),
      options: Array.isArray(q.options) ? (q.options as string[]) : [],
      correctIndex: Number(q.correctIndex ?? -1),
      marks: Number(q.marks ?? 1),
      explanation: q.explanation as string | undefined,
    };
  });
  if (randomize) {
    // Fisher-Yates shuffle (client-side).
    for (let i = loaded.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [loaded[i], loaded[j]] = [loaded[j], loaded[i]];
    }
  }
  return loaded;
}

export default function ExamRunner({ examId }: { examId: string }) {
  const { user, profile } = useAuth();
  const uid = user?.uid ?? '';

  const [phase, setPhase] = useState<Phase>('loading');
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [submittedAttempt, setSubmittedAttempt] = useState<Attempt | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Timer + submission refs (survive re-renders; no re-created timers).
  const endAtRef = useRef(0);
  const startedAtRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const answersRef = useRef<Record<string, number>>({});
  const submittingRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const stopTimer = clearTimer;

  const submitExam = useCallback(
    async (auto: boolean) => {
      if (submittingRef.current || !exam || !uid) return;
      submittingRef.current = true;
      setSubmitting(true);
      stopTimer();
      try {
        const finalAnswers = answersRef.current;
        const score = scoreAnswers(questions, finalAnswers, exam.negativeMarking);
        const totalMarks = exam.totalMarks;
        const percentage = totalMarks > 0 ? (score / totalMarks) * 100 : 0;
        const submittedAt = Timestamp.now();
        const attemptData = {
          examId,
          studentId: uid,
          answers: finalAnswers,
          score,
          totalMarks,
          percentage,
          startedAt: Timestamp.fromMillis(
            startedAtRef.current || Date.now() - exam.durationMinutes * 60_000,
          ),
          submittedAt,
          status: 'submitted',
          autoSubmitted: auto,
        };
        if (attemptId) {
          await updateDoc(doc(db, 'examAttempts', attemptId), attemptData);
        } else {
          // Fallback (beginExam normally creates it): composite id.
          const fallbackId = `${uid}_${examId}`;
          await setDoc(doc(db, 'examAttempts', fallbackId), attemptData);
          setAttemptId(fallbackId);
        }
        setSubmittedAttempt({
          id: attemptId ?? '',
          answers: finalAnswers,
          score,
          totalMarks,
          percentage,
          submittedAt,
          autoSubmitted: auto,
        });
        setShowConfirm(false);
        setPhase('result');
      } catch {
        setError('Could not submit the exam. Your answers are still on screen — please try again.');
        submittingRef.current = false;
      } finally {
        setSubmitting(false);
      }
    },
    [exam, uid, examId, questions, attemptId, stopTimer],
  );

  const submitRef = useRef(submitExam);
  useEffect(() => {
    submitRef.current = submitExam;
  });

  const startTimer = useCallback(
    (endAtMs: number) => {
      clearTimer();
      endAtRef.current = endAtMs;
      setSecondsLeft(Math.max(0, Math.ceil((endAtMs - Date.now()) / 1000)));
      intervalRef.current = setInterval(() => {
        const remaining = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
        setSecondsLeft(remaining);
        if (remaining <= 0) {
          clearTimer();
          void submitRef.current(true);
        }
      }, 1000);
    },
    [clearTimer],
  );

  // Load the exam + any existing attempt for this student.
  // Questions are NOT loaded here: the rules only allow question reads
  // once an attempt exists, so they load in beginExam (after the attempt
  // is created/resumed) or, for a submitted attempt, right below.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setPhase('loading');
      setError('');
      try {
        const examSnap = await getDoc(doc(db, 'exams', examId));
        if (!examSnap.exists()) {
          if (!cancelled) setNotFound(true);
          return;
        }
        const data = examSnap.data();
        const loadedExam: Exam = {
          id: examSnap.id,
          title: String(data.title ?? 'Untitled exam'),
          description: data.description as string | undefined,
          courseId: (data.courseId as string | null | undefined) ?? null,
          durationMinutes: Number(data.durationMinutes ?? 0),
          totalMarks: Number(data.totalMarks ?? 0),
          questionCount: Number(data.questionCount ?? 0),
          negativeMarking: Number(data.negativeMarking ?? 0),
          randomize: Boolean(data.randomize),
          showResultImmediately: Boolean(data.showResultImmediately),
          isPublished: Boolean(data.isPublished),
        };

        let existingSubmitted: Attempt | null = null;
        let existingInProgress: { id: string; answers: Record<string, number>; startedAtMs: number } | null = null;
        if (uid) {
          // Single-field query (avoids composite indexes); filter by exam client-side.
          const aSnap = await getDocs(
            query(collection(db, 'examAttempts'), where('studentId', '==', uid)),
          );
          for (const d of aSnap.docs) {
            const a = d.data();
            if (a.examId !== examId) continue;
            if (a.status === 'submitted') {
              existingSubmitted = {
                id: d.id,
                answers: (a.answers as Record<string, number>) ?? {},
                score: Number(a.score ?? 0),
                totalMarks: Number(a.totalMarks ?? loadedExam.totalMarks),
                percentage: Number(a.percentage ?? 0),
                submittedAt: (a.submittedAt as FirestoreTimestamp | null) ?? null,
                autoSubmitted: Boolean(a.autoSubmitted),
              };
            } else if (a.status === 'in-progress' && !existingInProgress) {
              const started = a.startedAt as FirestoreTimestamp | undefined;
              existingInProgress = {
                id: d.id,
                answers: (a.answers as Record<string, number>) ?? {},
                startedAtMs: started ? started.toDate().getTime() : Date.now(),
              };
            }
          }
        }

        if (cancelled) return;
        setExam(loadedExam);
        if (existingSubmitted) {
          // A submitted attempt keeps question reads open (for review).
          const loadedQuestions = await loadQuestions(examId, loadedExam.randomize);
          if (cancelled) return;
          setQuestions(loadedQuestions);
          const s = existingSubmitted as Attempt;
          setSubmittedAttempt(s);
          setAnswers(s.answers);
          answersRef.current = s.answers;
          setPhase('result');
        } else if (existingInProgress) {
          const p = existingInProgress as { id: string; answers: Record<string, number>; startedAtMs: number };
          setAttemptId(p.id);
          setAnswers(p.answers);
          answersRef.current = p.answers;
          // Remaining time is recomputed from the original startedAt.
          const endAt = p.startedAtMs + loadedExam.durationMinutes * 60_000;
          endAtRef.current = endAt;
          startedAtRef.current = p.startedAtMs;
          setSecondsLeft(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
          setPhase('instructions');
        } else {
          setPhase('instructions');
        }
      } catch {
        if (!cancelled) setError('Could not load this exam. Please try again.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [examId, uid]);

  const beginExam = async () => {
    if (!exam || !uid || starting) return;
    setStarting(true);
    setError('');
    try {
      const now = Date.now();
      if (attemptId) {
        // Resume an in-progress attempt with its original clock. If the
        // clock already ran out while the student was away, auto-submit
        // the restored answers instead of restarting the timer.
        if (endAtRef.current <= now) {
          setStarting(false);
          void submitRef.current(true);
          return;
        }
        // The attempt already exists, so question reads are allowed.
        setQuestions(await loadQuestions(examId, exam.randomize));
        startTimer(endAtRef.current);
      } else {
        startedAtRef.current = now;
        // Attempt docs use the composite id "{uid}_{examId}" — create it
        // BEFORE reading questions (the rules gate on it).
        const newAttemptId = `${uid}_${examId}`;
        await setDoc(doc(db, 'examAttempts', newAttemptId), {
          examId,
          courseId: exam.courseId ?? null,
          studentId: uid,
          answers: {},
          score: 0,
          totalMarks: exam.totalMarks,
          percentage: 0,
          startedAt: Timestamp.fromMillis(now),
          submittedAt: null,
          status: 'in-progress',
          autoSubmitted: false,
        });
        setAttemptId(newAttemptId);
        setQuestions(await loadQuestions(examId, exam.randomize));
        startTimer(now + exam.durationMinutes * 60_000);
      }
      setPhase('taking');
    } catch {
      setError('Could not start the exam. Please try again.');
    } finally {
      setStarting(false);
    }
  };

  const selectAnswer = (questionId: string, optionIndex: number) => {
    const next = { ...answersRef.current, [questionId]: optionIndex };
    answersRef.current = next;
    setAnswers(next);
    // Persist progress so a refresh can resume.
    if (attemptId) {
      void updateDoc(doc(db, 'examAttempts', attemptId), { answers: next }).catch(() => {
        // Non-fatal: answers still live in local state.
      });
    }
  };

  const answeredCount = Object.keys(answers).length;
  const currentQuestion = questions[current];
  const isLast = current === questions.length - 1;
  const profileName = (profile as { name?: string } | null | undefined)?.name;

  if (phase === 'loading') {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (notFound || !exam) {
    return (
      <EmptyState
        title="Exam not found"
        description="This exam may have been removed, or the link is incorrect."
      />
    );
  }

  if (!uid) {
    return (
      <EmptyState
        title="Sign in to take this exam"
        description="You need to be signed in as a student to start the exam."
      />
    );
  }

  if (error && phase !== 'taking') {
    return (
      <Card className="p-6">
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
        <Button className="mt-4" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </Card>
    );
  }

  /* ------------------------------ Instructions ------------------------------ */
  if (phase === 'instructions') {
    const resuming = attemptId !== null;
    return (
      <Card className="mx-auto w-full max-w-2xl p-6">
        <h1 className="text-xl font-semibold sm:text-2xl">{exam.title}</h1>
        {exam.description && <p className="mt-2 text-sm text-gray-600">{exam.description}</p>}

        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-gray-500">Duration</dt>
            <dd className="mt-1 font-semibold">{exam.durationMinutes} min</dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-gray-500">Questions</dt>
            <dd className="mt-1 font-semibold">
              {exam.questionCount && exam.questionCount > 0 ? exam.questionCount : '—'}
            </dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-gray-500">Total marks</dt>
            <dd className="mt-1 font-semibold">{exam.totalMarks}</dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-gray-500">Negative marking</dt>
            <dd className="mt-1 font-semibold">
              {exam.negativeMarking > 0 ? `−${exam.negativeMarking} per wrong answer` : 'None'}
            </dd>
          </div>
        </dl>

        <ul className="mt-5 list-disc space-y-1 pl-5 text-sm text-gray-700">
          <li>Answer one question at a time. Use the palette to jump between questions.</li>
          <li>The timer starts when you begin and the exam auto-submits when time runs out.</li>
          <li>Answers cannot be changed after submit.</li>
          {exam.negativeMarking > 0 && (
            <li>Wrong answers lose {exam.negativeMarking} mark(s) each. Unanswered questions lose nothing.</li>
          )}
        </ul>

        {error && (
          <p role="alert" className="mt-4 text-sm text-red-600">
            {error}
          </p>
        )}

        <Button className="mt-6 w-full sm:w-auto" onClick={beginExam} disabled={starting}>
          {starting ? 'Starting…' : resuming ? 'Resume exam' : 'Start exam'}
        </Button>
        {resuming && (
          <p className="mt-2 text-xs text-gray-500">
            You have an unfinished attempt — your answers and remaining time are restored.
          </p>
        )}
        {profileName ? (
          <p className="mt-3 text-xs text-gray-500">Taking as {profileName}</p>
        ) : null}
      </Card>
    );
  }

  /* --------------------------------- Result --------------------------------- */
  if (phase === 'result' && submittedAttempt) {
    const a = submittedAttempt;
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <Card className="p-6 text-center">
          <CircleCheckBig className="mx-auto h-12 w-12 text-green-600" aria-hidden />
          <h1 className="mt-3 text-xl font-semibold">{exam.title} — Submitted</h1>
          {a.autoSubmitted && (
            <p className="mt-1 text-sm text-amber-700">Time ran out, so your exam was auto-submitted.</p>
          )}
          {exam.showResultImmediately ? (
            <>
              <p className="mt-4 text-4xl font-bold">
                {a.score} <span className="text-lg font-normal text-gray-500">/ {a.totalMarks}</span>
              </p>
              <p className="mt-1 text-lg font-medium">{a.percentage.toFixed(1)}%</p>
              <Button className="mt-5" onClick={() => setShowReview((v) => !v)}>
                {showReview ? 'Hide review' : 'Review answers'}
              </Button>
            </>
          ) : (
            <p className="mt-4 text-sm text-gray-700">
              Your result will be published by the instructor.
            </p>
          )}
        </Card>

        {exam.showResultImmediately && showReview && (
          <ReviewList questions={questions} answers={a.answers} />
        )}
      </div>
    );
  }

  /* --------------------------------- Taking --------------------------------- */
  if (!currentQuestion) {
    return <EmptyState title="No questions in this exam" description="The instructor has not added questions yet." />;
  }

  const selected = answers[currentQuestion.id];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      {/* Timer + progress header */}
      <Card className="flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold sm:text-lg">{exam.title}</h1>
          <p className="text-xs text-gray-500">
            Question {current + 1} of {questions.length} · {answeredCount} answered
          </p>
        </div>
        <span
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums ${
            secondsLeft <= 60 ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
          }`}
          role="timer"
          aria-label={`Time remaining ${formatClock(secondsLeft)}`}
        >
          <Timer className="h-4 w-4" aria-hidden />
          {formatClock(secondsLeft)}
        </span>
      </Card>

      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* Question palette */}
      <Card className="p-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Question palette">
          {questions.map((q, i) => {
            const answered = answers[q.id] !== undefined;
            const isCurrent = i === current;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`Question ${i + 1}${answered ? ', answered' : ', unanswered'}`}
                aria-current={isCurrent}
                className={`flex h-9 w-9 items-center justify-center rounded-md text-sm font-medium ${
                  isCurrent
                    ? 'bg-blue-600 text-white ring-2 ring-blue-300'
                    : answered
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Current question */}
      <Card className="p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-medium leading-relaxed sm:text-lg">
            <span className="mr-2 text-gray-500">Q{current + 1}.</span>
            {currentQuestion.text}
          </h2>
          <Badge>{currentQuestion.marks} mark{currentQuestion.marks === 1 ? '' : 's'}</Badge>
        </div>

        <div className="mt-4 space-y-2" role="radiogroup" aria-label={`Options for question ${current + 1}`}>
          {currentQuestion.options.map((option, i) => {
            const isSelected = selected === i;
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => selectAnswer(currentQuestion.id, i)}
                className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm sm:text-base ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50 font-medium'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs ${
                    isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300'
                  }`}
                >
                  {String.fromCharCode(65 + i)}
                </span>
                <span>{option}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-between gap-2">
          <Button onClick={() => setCurrent((c) => Math.max(0, c - 1))} disabled={current === 0}>
            <ChevronLeft className="mr-1 h-4 w-4" aria-hidden />
            Prev
          </Button>
          {isLast ? (
            <Button onClick={() => setShowConfirm(true)} disabled={submitting}>
              <Flag className="mr-2 h-4 w-4" aria-hidden />
              Submit exam
            </Button>
          ) : (
            <Button onClick={() => setCurrent((c) => Math.min(questions.length - 1, c + 1))}>
              Next
              <ChevronRight className="ml-1 h-4 w-4" aria-hidden />
            </Button>
          )}
        </div>
      </Card>

      <p className="flex items-center gap-1.5 text-xs text-gray-500">
        <Clock className="h-3.5 w-3.5" aria-hidden />
        {answeredCount} of {questions.length} answered · Answers cannot be changed after submit.
      </p>

      <Modal open={showConfirm} onClose={() => setShowConfirm(false)} title="Submit exam?">
        <p className="text-sm text-gray-700">
          You have answered {answeredCount} of {questions.length} questions.
          {questions.length - answeredCount > 0 && (
            <> {questions.length - answeredCount} question(s) will be left unanswered.</>
          )}{' '}
          Answers cannot be changed after submit.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setShowConfirm(false)} disabled={submitting}>
            Keep answering
          </Button>
          <Button onClick={() => void submitExam(false)} disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit now'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

/** Renders only after submission (and only when showResultImmediately). */
function ReviewList({
  questions,
  answers,
}: {
  questions: Question[];
  answers: Record<string, number>;
}) {
  return (
    <div className="space-y-3">
      {questions.map((q, i) => {
        const selected = answers[q.id];
        const isCorrect = selected === q.correctIndex;
        return (
          <Card key={q.id} className="p-4">
            <p className="text-sm font-medium leading-relaxed">
              <span className="mr-2 text-gray-500">Q{i + 1}.</span>
              {q.text}
            </p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {q.options.map((option, oi) => {
                const isStudent = selected === oi;
                const isAnswer = oi === q.correctIndex;
                return (
                  <li
                    key={oi}
                    className={`flex items-start gap-2 rounded-md px-3 py-2 ${
                      isAnswer
                        ? 'bg-green-50 font-medium text-green-800'
                        : isStudent
                          ? 'bg-red-50 text-red-800'
                          : 'text-gray-700'
                    }`}
                  >
                    {isAnswer ? (
                      <CircleCheckBig className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    ) : isStudent ? (
                      <CircleX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    ) : (
                      <span className="w-4 shrink-0" />
                    )}
                    <span>
                      {option}
                      {isAnswer && ' — Correct answer'}
                      {isStudent && !isAnswer && ' — Your answer'}
                      {isStudent && isAnswer && ' — Your answer'}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-gray-500">
              {selected === undefined
                ? `Not answered · ${q.marks} mark${q.marks === 1 ? '' : 's'}`
                : isCorrect
                  ? `Correct · +${q.marks} mark${q.marks === 1 ? '' : 's'}`
                  : 'Incorrect · 0 marks'}
            </p>
            {q.explanation && (
              <p className="mt-2 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">
                <span className="font-medium">Explanation: </span>
                {q.explanation}
              </p>
            )}
          </Card>
        );
      })}
    </div>
  );
}
