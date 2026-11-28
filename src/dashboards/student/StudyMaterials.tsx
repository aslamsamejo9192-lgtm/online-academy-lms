import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  documentId,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { Download, FileText } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Card, EmptyState, Skeleton } from '../../components/ui';

type MaterialType = 'notes' | 'mcqs' | 'pastpaper' | 'assignment' | 'other';

interface Course {
  id: string;
  title: string;
}

interface Material {
  id: string;
  courseId: string;
  title: string;
  type: MaterialType;
  fileUrl: string;
  fileName: string;
  createdAt: unknown;
}

const TYPE_LABELS: Record<MaterialType, string> = {
  notes: 'Notes',
  mcqs: 'MCQs',
  pastpaper: 'Past Papers',
  assignment: 'Assignments',
  other: 'Other',
};

const TYPE_FILTERS: Array<'all' | MaterialType> = [
  'all',
  'notes',
  'mcqs',
  'pastpaper',
  'assignment',
  'other',
];

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export default function StudyMaterials() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [courses, setCourses] = useState<Record<string, Course>>({});
  const [materials, setMaterials] = useState<Material[]>([]);
  const [filter, setFilter] = useState<'all' | MaterialType>('all');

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
        if (courseIds.length === 0) {
          setCourses({});
          setMaterials([]);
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
        if (cancelled) return;
        setCourses(courseMap);

        const list: Material[] = [];
        for (const ids of chunk(courseIds, 10)) {
          const snap = await getDocs(
            query(collection(db, 'materials'), where('courseId', 'in', ids)),
          );
          snap.docs.forEach((d) =>
            list.push({ id: d.id, ...(d.data() as Omit<Material, 'id'>) }),
          );
        }
        if (cancelled) return;
        setMaterials(list);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load study materials.');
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

  const filtered = useMemo(
    () => (filter === 'all' ? materials : materials.filter((m) => m.type === filter)),
    [materials, filter],
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: materials.length };
    for (const m of materials) c[m.type] = (c[m.type] ?? 0) + 1;
    return c;
  }, [materials]);

  if (loading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-16" />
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

  if (materials.length === 0) {
    return (
      <Card className="p-4">
        <EmptyState
          title="No study materials yet"
          description="Notes, MCQs and past papers for your enrolled courses will appear here once your instructors upload them."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by type">
        {TYPE_FILTERS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilter(t)}
            aria-pressed={filter === t}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              filter === t
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50'
            }`}
          >
            {t === 'all' ? 'All' : TYPE_LABELS[t]} ({counts[t] ?? 0})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            title="Nothing in this category"
            description="No materials of this type have been uploaded for your courses yet."
          />
        </Card>
      ) : (
        <Card className="divide-y divide-gray-100">
          {filtered.map((m) => (
            <div key={m.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50">
                <FileText className="h-5 w-5 text-indigo-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900">{m.title}</p>
                <p className="mt-0.5 truncate text-xs text-gray-500">
                  {courses[m.courseId]?.title ?? ''} · {TYPE_LABELS[m.type]}
                  {m.fileName ? ` · ${m.fileName}` : ''}
                </p>
              </div>
              <a
                href={m.fileUrl}
                target="_blank"
                rel="noreferrer"
                download={m.fileName || true}
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <Download className="h-4 w-4" />
                Download
              </a>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
