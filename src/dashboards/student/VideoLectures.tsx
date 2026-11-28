import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  documentId,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CheckCircle2, Clock, PlayCircle } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Badge, Card, EmptyState, Skeleton } from '../../components/ui';
import VideoPlayer from '../../components/VideoPlayer';
import { issueCertificate } from '../../features/certificates/certificate';

interface Course {
  id: string;
  title: string;
  instructorName?: string;
}

interface Enrollment {
  id: string;
  courseId: string;
  progress: number;
  status: string;
  completedLessonIds: string[];
}

interface Lesson {
  id: string;
  courseId: string;
  section?: string;
  title: string;
  type: string;
  videoUrl?: string;
  videoType?: 'youtube' | 'file';
  durationMinutes?: number;
  order: number;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function resumeKey(lessonId: string): string {
  return `academy:resume:${lessonId}`;
}

function readResume(lessonId: string): number {
  try {
    const raw = localStorage.getItem(resumeKey(lessonId));
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function formatPosition(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function VideoLectures() {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resumeSeconds, setResumeSeconds] = useState(0);
  const [resumeMap, setResumeMap] = useState<Record<string, number>>({});
  const [completing, setCompleting] = useState(false);
  const lastSavedRef = useRef(0);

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
        if (courseIds.length === 0) {
          setCourses([]);
          setLessons([]);
          return;
        }

        const courseList: Course[] = [];
        for (const ids of chunk(courseIds, 10)) {
          const snap = await getDocs(
            query(collection(db, 'courses'), where(documentId(), 'in', ids)),
          );
          snap.docs.forEach((d) =>
            courseList.push({ id: d.id, ...(d.data() as Omit<Course, 'id'>) }),
          );
        }
        if (cancelled) return;
        setCourses(courseList);

        const lessonList: Lesson[] = [];
        for (const ids of chunk(courseIds, 10)) {
          const snap = await getDocs(
            query(
              collection(db, 'lessons'),
              where('courseId', 'in', ids),
              where('type', '==', 'video'),
            ),
          );
          snap.docs.forEach((d) =>
            lessonList.push({ id: d.id, ...(d.data() as Omit<Lesson, 'id'>) }),
          );
        }
        lessonList.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        if (cancelled) return;
        setLessons(lessonList);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load video lectures.');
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

  const selected = lessons.find((l) => l.id === selectedId) ?? null;
  const selectedCourse = selected
    ? courses.find((c) => c.id === selected.courseId)
    : null;

  // Saved resume positions are read once per lesson list (not during render).
  useEffect(() => {
    const map: Record<string, number> = {};
    for (const lesson of lessons) {
      const pos = readResume(lesson.id);
      if (pos > 0) map[lesson.id] = pos;
    }
    setResumeMap(map);
  }, [lessons]);

  const handleSelect = (lesson: Lesson) => {
    setSelectedId(lesson.id);
    setResumeSeconds(readResume(lesson.id));
    lastSavedRef.current = 0;
  };

  const handleTimeUpdate = useCallback(
    (seconds: number) => {
      if (!selectedId) return;
      // Throttle localStorage writes to at most one every 5 seconds.
      if (seconds - lastSavedRef.current < 5 && seconds > lastSavedRef.current) return;
      lastSavedRef.current = seconds;
      try {
        localStorage.setItem(resumeKey(selectedId), String(Math.floor(seconds)));
      } catch {
        // Storage unavailable (private mode, quota) — resume is best-effort.
      }
    },
    [selectedId],
  );

  const handleEnded = useCallback(async () => {
    if (!selected || !user?.uid || completing) return;
    const enrollment = enrollments.find((e) => e.courseId === selected.courseId);
    if (!enrollment) return;
    if (enrollment.completedLessonIds.includes(selected.id)) {
      try {
        localStorage.removeItem(resumeKey(selected.id));
      } catch {
        // ignore
      }
      return;
    }

    setCompleting(true);
    try {
      const courseLessons = lessons.filter((l) => l.courseId === selected.courseId);
      const completedIds = [...enrollment.completedLessonIds, selected.id];
      const progress =
        courseLessons.length > 0
          ? Math.round((completedIds.length / courseLessons.length) * 100)
          : 100;
      const finished = progress >= 100;

      await updateDoc(doc(db, 'enrollments', enrollment.id), {
        completedLessonIds: arrayUnion(selected.id),
        progress,
        ...(finished ? { status: 'completed' } : {}),
      });

      setEnrollments((prev) =>
        prev.map((e) =>
          e.id === enrollment.id
            ? {
                ...e,
                completedLessonIds: completedIds,
                progress,
                status: finished ? 'completed' : e.status,
              }
            : e,
        ),
      );

      try {
        localStorage.removeItem(resumeKey(selected.id));
      } catch {
        // ignore
      }

      if (finished) {
        const course = courses.find((c) => c.id === selected.courseId);
        // issueCertificate dedupes (one certificate per student+course).
        await issueCertificate({
          studentId: user.uid,
          studentName:
            profile?.name || user.displayName || user.email?.split('@')[0] || 'Student',
          courseId: selected.courseId,
          courseName: course?.title ?? 'Course',
          instructorName: course?.instructorName ?? '',
        });
        await addDoc(collection(db, 'notifications'), {
          userId: user.uid,
          title: 'Course completed',
          body: `You completed ${course?.title ?? 'a course'}. Your certificate is ready to download.`,
          type: 'certificate',
          link: '/dashboard/certificates',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save lesson progress.');
    } finally {
      setCompleting(false);
    }
  }, [selected, user, completing, enrollments, lessons, courses, profile]);

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="aspect-video w-full" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-14" />
        ))}
      </div>
    );
  }

  if (enrollments.length === 0) {
    return (
      <Card className="p-4">
        <EmptyState
          title="No video lectures yet"
          description="Video lectures appear here for the courses you are enrolled in."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {selected && selected.videoUrl ? (
        <div>
          <VideoPlayer
            videoUrl={selected.videoUrl}
            videoType={selected.videoType ?? 'file'}
            title={selected.title}
            resumeSeconds={resumeSeconds}
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => void handleEnded()}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge className="bg-indigo-50 text-indigo-700">
              {selectedCourse?.title ?? ''}
            </Badge>
            {selected.section && (
              <Badge className="bg-gray-100 text-gray-700">{selected.section}</Badge>
            )}
            {completing && (
              <span className="text-xs text-gray-500">Saving progress…</span>
            )}
          </div>
        </div>
      ) : (
        <Card className="p-4">
          <EmptyState
            title="Select a lesson to watch"
            description="Choose a video lesson from one of your enrolled courses below."
          />
        </Card>
      )}

      {lessons.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            title="No video lessons yet"
            description="Your enrolled courses do not have any video lessons published yet."
          />
        </Card>
      ) : (
        courses.map((course) => {
          const courseLessons = lessons.filter((l) => l.courseId === course.id);
          if (courseLessons.length === 0) return null;
          const enrollment = enrollments.find((e) => e.courseId === course.id);
          const doneIds = new Set(enrollment?.completedLessonIds ?? []);
          return (
            <Card key={course.id} className="overflow-hidden">
              <div className="border-b border-gray-100 px-4 py-3">
                <h3 className="text-sm font-semibold text-gray-900">{course.title}</h3>
                <p className="text-xs text-gray-500">
                  {doneIds.size} of {courseLessons.length} lessons completed
                </p>
              </div>
              <ul className="divide-y divide-gray-100">
                {courseLessons.map((lesson) => {
                  const done = doneIds.has(lesson.id);
                  const saved = resumeMap[lesson.id] ?? 0;
                  const isActive = selectedId === lesson.id;
                  return (
                    <li key={lesson.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(lesson)}
                        className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 ${
                          isActive ? 'bg-indigo-50' : ''
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-green-500" />
                        ) : (
                          <PlayCircle
                            className={`h-5 w-5 shrink-0 ${isActive ? 'text-indigo-600' : 'text-gray-400'}`}
                          />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-gray-900">
                            {lesson.title}
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
                            {lesson.section && <span>{lesson.section}</span>}
                            {lesson.durationMinutes !== undefined && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {lesson.durationMinutes} min
                              </span>
                            )}
                            {!done && saved > 0 && (
                              <span>Resume from {formatPosition(saved)}</span>
                            )}
                          </span>
                        </span>
                        {done && (
                          <Badge className="bg-green-100 text-green-800">Done</Badge>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })
      )}
    </div>
  );
}
