import { jsPDF } from 'jspdf';
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { BRAND } from '../../config/brand';

/**
 * Certificates.
 *
 * Firestore schema — certificates/{certificateId}:
 * { studentId, studentName, courseId, courseName, instructorName,
 *   completionDate, certificateId, createdAt }
 *
 * The document id IS the certificate id, so /verify/:certificateId is a
 * direct document lookup.
 */

export interface CertificateData {
  studentName: string;
  courseName: string;
  instructorName: string;
  completionDate: Date | string;
  certificateId: string;
}

const ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** Format: 'OA-' + year + '-' + 6-char uppercase alphanumeric, e.g. OA-2026-X7K2Q9 */
export function buildCertificateId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (const b of bytes) suffix += ID_ALPHABET[b % ID_ALPHABET.length];
  return `OA-${new Date().getFullYear()}-${suffix}`;
}

function formatCompletionDate(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function brandName(): string {
  const b = BRAND as unknown as { name?: string } | undefined;
  return typeof b?.name === 'string' && b.name.length > 0 ? b.name : 'Online Academy';
}

/**
 * Generates the certificate PDF and triggers a browser download named
 * `${certificateId}.pdf`. Landscape A4, drawn border, no external assets.
 */
export async function generateCertificatePDF(data: CertificateData): Promise<void> {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = 297;
  const pageH = 210;
  const cx = pageW / 2;

  // Gradient-ish border: layered rects, deep blue outer, gold inner.
  pdf.setFillColor(30, 58, 138);
  pdf.rect(0, 0, pageW, pageH, 'F');
  pdf.setFillColor(255, 255, 255);
  pdf.rect(6, 6, pageW - 12, pageH - 12, 'F');
  pdf.setDrawColor(180, 140, 40);
  pdf.setLineWidth(1.2);
  pdf.rect(10, 10, pageW - 20, pageH - 20, 'S');
  pdf.setDrawColor(30, 58, 138);
  pdf.setLineWidth(0.4);
  pdf.rect(13, 13, pageW - 26, pageH - 26, 'S');

  pdf.setTextColor(30, 58, 138);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text(brandName().toUpperCase(), cx, 32, { align: 'center' });

  pdf.setFontSize(30);
  pdf.text('Certificate of Completion', cx, 52, { align: 'center' });

  pdf.setDrawColor(180, 140, 40);
  pdf.setLineWidth(0.8);
  pdf.line(cx - 35, 60, cx + 35, 60);

  pdf.setTextColor(80, 80, 80);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(12);
  pdf.text('This certificate is proudly presented to', cx, 74, { align: 'center' });

  pdf.setTextColor(17, 24, 39);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(28);
  pdf.text(data.studentName, cx, 92, { align: 'center' });

  pdf.setTextColor(80, 80, 80);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(12);
  pdf.text('for successfully completing the course', cx, 106, { align: 'center' });

  pdf.setTextColor(30, 58, 138);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.text(data.courseName, cx, 120, { align: 'center' });

  pdf.setTextColor(80, 80, 80);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  pdf.text(`Instructor: ${data.instructorName}`, cx, 136, { align: 'center' });
  pdf.text(`Completed on ${formatCompletionDate(data.completionDate)}`, cx, 144, { align: 'center' });

  pdf.setFontSize(10);
  pdf.setTextColor(120, 120, 120);
  pdf.text(`Certificate ID: ${data.certificateId}`, cx, 162, { align: 'center' });
  pdf.text(`Verify at /verify/${data.certificateId}`, cx, 169, { align: 'center' });

  pdf.save(`${data.certificateId}.pdf`);
}

/**
 * Issues a certificate for a student+course. If one already exists for that
 * student and course, returns the existing certificate id (no duplicates).
 */
export async function issueCertificate(input: {
  studentId: string;
  studentName: string;
  courseId: string;
  courseName: string;
  instructorName: string;
}): Promise<string> {
  // Single-field query (avoids composite indexes); filter by course client-side.
  const existing = await getDocs(
    query(collection(db, 'certificates'), where('studentId', '==', input.studentId)),
  );
  const match = existing.docs.find((d) => d.data().courseId === input.courseId);
  if (match) {
    const data = match.data();
    return String(data.certificateId ?? match.id);
  }

  const certificateId = buildCertificateId();
  await setDoc(doc(db, 'certificates', certificateId), {
    studentId: input.studentId,
    studentName: input.studentName,
    courseId: input.courseId,
    courseName: input.courseName,
    instructorName: input.instructorName,
    completionDate: Timestamp.now(),
    certificateId,
    createdAt: Timestamp.now(),
  });
  return certificateId;
}
