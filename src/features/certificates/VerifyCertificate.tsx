import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { CircleCheckBig, CircleX, ShieldCheck } from 'lucide-react';
import { db } from '../../lib/firebase';
import { Badge, Card, Skeleton } from '../../components/ui';
import type { Timestamp } from 'firebase/firestore';

/**
 * Public certificate verification — no login required.
 * Route: /verify/:certificateId
 */

interface FoundCertificate {
  studentName: string;
  courseName: string;
  instructorName: string;
  completionDate: string;
  certificateId: string;
}

function toDisplayDate(value: unknown): string {
  if (!value) return '—';
  if (value instanceof Date) return value.toLocaleDateString();
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString();
  }
  // Firestore Timestamp
  const ts = value as Timestamp;
  if (typeof ts.toDate === 'function') return ts.toDate().toLocaleDateString();
  return '—';
}

export default function VerifyCertificate() {
  const { certificateId } = useParams<{ certificateId: string }>();
  const [loading, setLoading] = useState(true);
  const [certificate, setCertificate] = useState<FoundCertificate | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!certificateId) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'certificates', certificateId));
        if (cancelled) return;
        if (!snap.exists()) {
          setNotFound(true);
        } else {
          const data = snap.data();
          setCertificate({
            studentName: String(data.studentName ?? ''),
            courseName: String(data.courseName ?? ''),
            instructorName: String(data.instructorName ?? ''),
            completionDate: toDisplayDate(data.completionDate),
            certificateId: String(data.certificateId ?? snap.id),
          });
        }
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [certificateId]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-xl space-y-3 px-4 py-8">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (notFound || !certificate) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-8">
        <Card className="p-6 text-center">
          <CircleX className="mx-auto h-12 w-12 text-red-500" aria-hidden />
          <h1 className="mt-3 text-xl font-semibold">Invalid certificate</h1>
          <p className="mt-2 text-sm text-gray-600">
            No certificate found with this ID
            {certificateId ? ` (“${certificateId}”)` : ''}. Please check the ID and try again.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-8">
      <Card className="p-6">
        <div className="flex items-center gap-3">
          <CircleCheckBig className="h-10 w-10 shrink-0 text-green-600" aria-hidden />
          <div>
            <h1 className="text-xl font-semibold">Valid certificate</h1>
            <p className="text-sm text-gray-600">This certificate was issued by Online Academy.</p>
          </div>
          <Badge>Verified</Badge>
        </div>

        <dl className="mt-6 space-y-3 text-sm">
          <div className="flex justify-between gap-4 border-b pb-2">
            <dt className="text-gray-500">Student</dt>
            <dd className="font-medium">{certificate.studentName}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b pb-2">
            <dt className="text-gray-500">Course</dt>
            <dd className="font-medium">{certificate.courseName}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b pb-2">
            <dt className="text-gray-500">Instructor</dt>
            <dd className="font-medium">{certificate.instructorName}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b pb-2">
            <dt className="text-gray-500">Completion date</dt>
            <dd className="font-medium">{certificate.completionDate}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Certificate ID</dt>
            <dd className="font-medium">{certificate.certificateId}</dd>
          </div>
        </dl>

        <p className="mt-6 flex items-center gap-2 text-xs text-gray-500">
          <ShieldCheck className="h-4 w-4" aria-hidden />
          Verified against the Online Academy certificate records.
        </p>
      </Card>
    </div>
  );
}
