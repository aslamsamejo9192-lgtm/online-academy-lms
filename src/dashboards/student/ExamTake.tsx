import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Card, EmptyState } from '../../components/ui';
import ExamRunner from '../../features/exams/ExamRunner';

export default function ExamTake() {
  const { id } = useParams<{ id: string }>();

  if (!id) {
    return (
      <Card className="p-4">
        <EmptyState
          title="Exam not found"
          description="No exam was selected. Go back to the exams list and choose an exam to start."
        />
        <div className="mt-4 text-center">
          <Link
            to="/dashboard/exams"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Exams
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <Link
        to="/dashboard/exams"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Exams
      </Link>
      {/* Timer, questions, submission and results are handled by ExamRunner. */}
      <ExamRunner examId={id} />
    </div>
  );
}
