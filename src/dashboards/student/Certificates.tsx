import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  getDocs,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { Award, Download, ExternalLink } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Button, Card, EmptyState, Skeleton } from '../../components/ui';
import { generateCertificatePDF } from '../../features/certificates/certificate';

interface Certificate {
  id: string;
  studentName: string;
  courseName: string;
  instructorName: string;
  completionDate: unknown;
  certificateId: string;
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

export default function Certificates() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const snap = await getDocs(
          query(
            collection(db, 'certificates'),
            where('studentId', '==', user.uid),
            orderBy('createdAt', 'desc'),
          ),
        );
        if (cancelled) return;
        setCertificates(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Certificate, 'id'>),
          })),
        );
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load your certificates.');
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

  const handleDownload = async (cert: Certificate) => {
    setDownloadingId(cert.id);
    setError('');
    try {
      await generateCertificatePDF({
        studentName: cert.studentName,
        courseName: cert.courseName,
        instructorName: cert.instructorName,
        completionDate: toDate(cert.completionDate) ?? new Date(),
        certificateId: cert.certificateId,
      });
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not generate the certificate PDF.',
      );
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-40" />
        ))}
      </div>
    );
  }

  if (certificates.length === 0) {
    return (
      <Card className="p-4">
        <EmptyState
          title="No certificates yet"
          description="Complete all video lessons of a course to earn your certificate. It will appear here ready to download."
        />
        {!error && (
          <div className="mt-4 text-center">
            <Link to="/dashboard/videos">
              <Button>Continue Learning</Button>
            </Link>
          </div>
        )}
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
      <div className="grid gap-4 sm:grid-cols-2">
        {certificates.map((cert) => (
          <Card key={cert.id} className="p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100">
                <Award className="h-6 w-6 text-amber-600" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-gray-900">
                  {cert.courseName}
                </h3>
                {cert.instructorName && (
                  <p className="mt-0.5 text-sm text-gray-500">
                    Instructor: {cert.instructorName}
                  </p>
                )}
                <p className="mt-0.5 text-xs text-gray-500">
                  Completed{' '}
                  {toDate(cert.completionDate)?.toLocaleDateString() ?? '—'}
                </p>
                <p className="mt-1 font-mono text-xs text-gray-500">
                  ID: {cert.certificateId}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                onClick={() => void handleDownload(cert)}
                disabled={downloadingId === cert.id}
              >
                <Download className="mr-1.5 h-4 w-4" />
                {downloadingId === cert.id ? 'Generating…' : 'Download PDF'}
              </Button>
              <Link to={`/verify/${cert.certificateId}`}>
                <Button variant="outline">
                  <ExternalLink className="mr-1.5 h-4 w-4" />
                  Verify
                </Button>
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
