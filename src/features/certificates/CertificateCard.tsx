import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Download, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card } from '../../components/ui';
import { generateCertificatePDF } from './certificate';
import type { CertificateData } from './certificate';

export type CertificateCardProps = {
  certificate: CertificateData & { id: string };
};

function formatDate(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

export default function CertificateCard({ certificate }: CertificateCardProps) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const handleDownload = async () => {
    setDownloading(true);
    setError('');
    try {
      await generateCertificatePDF(certificate);
    } catch {
      setError('Could not generate the PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <Award className="h-6 w-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="font-semibold leading-snug">{certificate.courseName}</h3>
          <p className="mt-0.5 text-sm text-gray-600">
            {certificate.studentName} · Completed {formatDate(certificate.completionDate)}
          </p>
          <p className="mt-1 text-xs text-gray-500">Instructor: {certificate.instructorName}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge>{certificate.certificateId}</Badge>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={handleDownload} disabled={downloading}>
          <Download className="mr-2 h-4 w-4" aria-hidden />
          {downloading ? 'Preparing…' : 'Download PDF'}
        </Button>
        <Link to={`/verify/${certificate.certificateId}`}>
          <Button>
            <ShieldCheck className="mr-2 h-4 w-4" aria-hidden />
            Verify
          </Button>
        </Link>
      </div>
    </Card>
  );
}
