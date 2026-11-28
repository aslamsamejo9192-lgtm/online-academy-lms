import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { db } from '../../lib/firebase'
import { Badge, Button, Card, EmptyState, Input, Modal, Select, Skeleton, Textarea } from '../../components/ui'

interface Course {
  id: string
  title: string
}

interface Exam {
  id: string
  courseId?: string
  title: string
  description?: string
  durationMinutes?: number
  totalMarks?: number
  negativeMarking?: number
  randomize?: boolean
  showResultImmediately?: boolean
  isPublished?: boolean
}

interface Question {
  id: string
  examId: string
  text: string
  options: string[]
  correctIndex: number
  marks: number
  explanation?: string
}

const EMPTY_EXAM = {
  courseId: '',
  title: '',
  description: '',
  durationMinutes: '60',
  negativeMarking: '0',
  randomize: false,
  showResultImmediately: true,
  isPublished: false,
}

const EMPTY_QUESTION = {
  text: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  marks: '1',
  explanation: '',
}

export default function ExamBuilder() {
  const { user } = useAuth()
  const [courses, setCourses] = useState<Course[]>([])
  const [exams, setExams] = useState<Exam[]>([])
  const [loading, setLoading] = useState(true)
  const [examFormOpen, setExamFormOpen] = useState(false)
  const [editingExam, setEditingExam] = useState<Exam | null>(null)
  const [examForm, setExamForm] = useState(EMPTY_EXAM)
  const [savingExam, setSavingExam] = useState(false)
  const [examError, setExamError] = useState('')
  const [deleteExamTarget, setDeleteExamTarget] = useState<Exam | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  // Question editor state (selected exam)
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [loadingQuestions, setLoadingQuestions] = useState(false)
  const [questionFormOpen, setQuestionFormOpen] = useState(false)
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null)
  const [questionForm, setQuestionForm] = useState(EMPTY_QUESTION)
  const [savingQuestion, setSavingQuestion] = useState(false)
  const [questionError, setQuestionError] = useState('')
  const [deleteQuestionTarget, setDeleteQuestionTarget] = useState<Question | null>(null)

  const loadExams = async (uid: string) => {
    const snap = await getDocs(query(collection(db, 'exams'), where('createdBy', '==', uid)))
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Exam, 'id'>) }))
    rows.sort((a, b) => String(a.title).localeCompare(String(b.title)))
    setExams(rows)
  }

  useEffect(() => {
    if (!user) return
    let cancelled = false
    const load = async () => {
      try {
        const courseSnap = await getDocs(query(collection(db, 'courses'), where('instructorId', '==', user.uid)))
        if (!cancelled) setCourses(courseSnap.docs.map((d) => ({ id: d.id, ...(d.data() as { title: string }) })))
        await loadExams(user.uid)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  const loadQuestions = async (examId: string) => {
    setLoadingQuestions(true)
    try {
      const snap = await getDocs(query(collection(db, 'questions'), where('examId', '==', examId)))
      setQuestions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Question, 'id'>) })))
    } finally {
      setLoadingQuestions(false)
    }
  }

  const recomputeTotalMarks = async (examId: string) => {
    const snap = await getDocs(query(collection(db, 'questions'), where('examId', '==', examId)))
    const total = snap.docs.reduce((sum, d) => sum + Number((d.data() as { marks?: number }).marks ?? 0), 0)
    // Keep the question count on the exam doc too — the instructions
    // screen shows it before questions are loaded.
    await updateDoc(doc(db, 'exams', examId), { totalMarks: total, questionCount: snap.size })
    if (user) await loadExams(user.uid)
    return total
  }

  const openNewExam = () => {
    setEditingExam(null)
    setExamForm(EMPTY_EXAM)
    setExamError('')
    setExamFormOpen(true)
  }

  const openEditExam = (exam: Exam) => {
    setEditingExam(exam)
    setExamForm({
      courseId: exam.courseId ?? '',
      title: exam.title,
      description: exam.description ?? '',
      durationMinutes: String(exam.durationMinutes ?? 60),
      negativeMarking: String(exam.negativeMarking ?? 0),
      randomize: Boolean(exam.randomize),
      showResultImmediately: exam.showResultImmediately !== false,
      isPublished: Boolean(exam.isPublished),
    })
    setExamError('')
    setExamFormOpen(true)
  }

  const handleSaveExam = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!examForm.title.trim()) {
      setExamError('A title is required.')
      return
    }
    setSavingExam(true)
    setExamError('')
    try {
      const payload = {
        courseId: examForm.courseId || null,
        instructorId: user.uid,
        title: examForm.title.trim(),
        description: examForm.description.trim(),
        durationMinutes: Number(examForm.durationMinutes) || 0,
        negativeMarking: Number(examForm.negativeMarking) || 0,
        randomize: examForm.randomize,
        showResultImmediately: examForm.showResultImmediately,
        isPublished: examForm.isPublished,
        createdBy: user.uid,
      }
      if (editingExam) {
        await updateDoc(doc(db, 'exams', editingExam.id), payload)
      } else {
        await addDoc(collection(db, 'exams'), { ...payload, totalMarks: 0, createdAt: serverTimestamp() })
      }
      setExamFormOpen(false)
      await loadExams(user.uid)
    } catch {
      setExamError('Could not save the exam. Please try again.')
    } finally {
      setSavingExam(false)
    }
  }

  const togglePublish = async (exam: Exam) => {
    setBusyId(exam.id)
    try {
      await updateDoc(doc(db, 'exams', exam.id), { isPublished: !exam.isPublished })
      if (user) await loadExams(user.uid)
    } finally {
      setBusyId(null)
    }
  }

  const confirmDeleteExam = async () => {
    if (!deleteExamTarget || !user) return
    const qSnap = await getDocs(query(collection(db, 'questions'), where('examId', '==', deleteExamTarget.id)))
    await Promise.all(qSnap.docs.map((d) => deleteDoc(doc(db, 'questions', d.id))))
    await deleteDoc(doc(db, 'exams', deleteExamTarget.id))
    if (selectedExam?.id === deleteExamTarget.id) {
      setSelectedExam(null)
      setQuestions([])
    }
    setDeleteExamTarget(null)
    await loadExams(user.uid)
  }

  const openQuestions = (exam: Exam) => {
    setSelectedExam(exam)
    void loadQuestions(exam.id)
  }

  const openNewQuestion = () => {
    setEditingQuestion(null)
    setQuestionForm(EMPTY_QUESTION)
    setQuestionError('')
    setQuestionFormOpen(true)
  }

  const openEditQuestion = (q: Question) => {
    setEditingQuestion(q)
    setQuestionForm({
      text: q.text,
      options: [...q.options, '', '', '', ''].slice(0, 4),
      correctIndex: q.correctIndex,
      marks: String(q.marks),
      explanation: q.explanation ?? '',
    })
    setQuestionError('')
    setQuestionFormOpen(true)
  }

  const handleSaveQuestion = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedExam) return
    const cleanOptions = questionForm.options.map((o) => o.trim())
    if (!questionForm.text.trim() || cleanOptions.some((o) => !o)) {
      setQuestionError('Question text and all four options are required.')
      return
    }
    setSavingQuestion(true)
    setQuestionError('')
    try {
      const payload = {
        examId: selectedExam.id,
        courseId: selectedExam.courseId ?? '',
        instructorId: user?.uid ?? '',
        text: questionForm.text.trim(),
        options: cleanOptions,
        correctIndex: questionForm.correctIndex,
        marks: Number(questionForm.marks) || 0,
        explanation: questionForm.explanation.trim(),
      }
      if (editingQuestion) {
        await updateDoc(doc(db, 'questions', editingQuestion.id), payload)
      } else {
        await addDoc(collection(db, 'questions'), payload)
      }
      await recomputeTotalMarks(selectedExam.id)
      setQuestionFormOpen(false)
      await loadQuestions(selectedExam.id)
      // Refresh selected exam's total marks display
      const snap = await getDoc(doc(db, 'exams', selectedExam.id))
      if (snap.exists()) setSelectedExam({ id: snap.id, ...(snap.data() as Omit<Exam, 'id'>) })
    } catch {
      setQuestionError('Could not save the question. Please try again.')
    } finally {
      setSavingQuestion(false)
    }
  }

  const confirmDeleteQuestion = async () => {
    if (!deleteQuestionTarget || !selectedExam) return
    await deleteDoc(doc(db, 'questions', deleteQuestionTarget.id))
    await recomputeTotalMarks(selectedExam.id)
    setDeleteQuestionTarget(null)
    await loadQuestions(selectedExam.id)
  }

  const courseName = (courseId?: string) =>
    courses.find((c) => c.id === courseId)?.title ?? 'No course linked'

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Examinations</h1>
          <p className="text-sm text-gray-500">Create exams and add questions. Total marks are auto-summed.</p>
        </div>
        <Button onClick={openNewExam}>
          <Plus className="mr-2 h-4 w-4" /> New Exam
        </Button>
      </div>

      {exams.length === 0 ? (
        <EmptyState title="No exams yet" description="Create your first exam to start testing students." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {exams.map((exam) => (
            <Card key={exam.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">{exam.title}</h2>
                  <p className="mt-1 text-xs text-gray-500">{courseName(exam.courseId)}</p>
                  <p className="mt-1 text-sm text-gray-700">
                    {Number(exam.durationMinutes ?? 0)} min · {Number(exam.totalMarks ?? 0)} marks
                    {exam.negativeMarking ? ` · Negative ${exam.negativeMarking}` : ''}
                  </p>
                </div>
                <Badge>{exam.isPublished ? 'Published' : 'Draft'}</Badge>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => openQuestions(exam)}>
                  Questions
                </Button>
                <Button variant="outline" onClick={() => openEditExam(exam)}>
                  <Pencil className="mr-1 h-4 w-4" /> Edit
                </Button>
                <Button variant="outline" onClick={() => void togglePublish(exam)} disabled={busyId === exam.id}>
                  {exam.isPublished ? <EyeOff className="mr-1 h-4 w-4" /> : <Eye className="mr-1 h-4 w-4" />}
                  {exam.isPublished ? 'Unpublish' : 'Publish'}
                </Button>
                <Button variant="outline" onClick={() => setDeleteExamTarget(exam)}>
                  <Trash2 className="mr-1 h-4 w-4" /> Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {selectedExam && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Questions — {selectedExam.title}</h2>
              <p className="text-sm text-gray-500">
                {questions.length} question{questions.length === 1 ? '' : 's'} · Total {Number(selectedExam.totalMarks ?? 0)} marks
              </p>
            </div>
            <Button onClick={openNewQuestion}>
              <Plus className="mr-2 h-4 w-4" /> Add Question
            </Button>
          </div>
          {loadingQuestions ? (
            <div className="mt-4 space-y-3">
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </div>
          ) : questions.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No questions yet" description="Add questions to this exam." />
            </div>
          ) : (
            <ol className="mt-4 list-decimal space-y-4 pl-5">
              {questions.map((q, idx) => (
                <li key={q.id} className="text-sm">
                  <p className="font-medium text-gray-900">{q.text}</p>
                  <ul className="mt-1 space-y-1">
                    {q.options.map((opt, i) => (
                      <li key={i} className={i === q.correctIndex ? 'font-medium text-green-700' : 'text-gray-600'}>
                        {String.fromCharCode(65 + i)}. {opt}
                        {i === q.correctIndex ? ' ✓' : ''}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-xs text-gray-500">
                    {q.marks} mark{q.marks === 1 ? '' : 's'}
                    {q.explanation ? ` · ${q.explanation}` : ''}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Button variant="outline" onClick={() => openEditQuestion(q)}>
                      <Pencil className="mr-1 h-4 w-4" /> Edit
                    </Button>
                    <Button variant="outline" onClick={() => setDeleteQuestionTarget(q)}>
                      <Trash2 className="mr-1 h-4 w-4" /> Delete
                    </Button>
                  </div>
                  {idx < questions.length - 1 && <hr className="mt-4" />}
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}

      <Modal open={examFormOpen} onClose={() => setExamFormOpen(false)} title={editingExam ? 'Edit Exam' : 'New Exam'}>
        <form onSubmit={handleSaveExam} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="exam-course">Course (optional)</label>
            <Select id="exam-course" value={examForm.courseId} onChange={(e) => setExamForm({ ...examForm, courseId: e.target.value })}>
              <option value="">No course linked</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="exam-title">Title</label>
            <Input id="exam-title" value={examForm.title} onChange={(e) => setExamForm({ ...examForm, title: e.target.value })} placeholder="e.g. Biology — Mid Term" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="exam-desc">Description</label>
            <Textarea id="exam-desc" value={examForm.description} onChange={(e) => setExamForm({ ...examForm, description: e.target.value })} placeholder="What does this exam cover?" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="exam-duration">Duration (min)</label>
              <Input id="exam-duration" type="number" min="0" value={examForm.durationMinutes} onChange={(e) => setExamForm({ ...examForm, durationMinutes: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="exam-negative">Negative marking</label>
              <Input id="exam-negative" type="number" min="0" step="0.25" value={examForm.negativeMarking} onChange={(e) => setExamForm({ ...examForm, negativeMarking: e.target.value })} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={examForm.randomize} onChange={(e) => setExamForm({ ...examForm, randomize: e.target.checked })} className="h-4 w-4" />
            Randomize question order
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={examForm.showResultImmediately} onChange={(e) => setExamForm({ ...examForm, showResultImmediately: e.target.checked })} className="h-4 w-4" />
            Show result immediately after submission
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={examForm.isPublished} onChange={(e) => setExamForm({ ...examForm, isPublished: e.target.checked })} className="h-4 w-4" />
            Published
          </label>
          {examError && <p className="text-sm text-red-600">{examError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setExamFormOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={savingExam}>{savingExam ? 'Saving…' : 'Save exam'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={questionFormOpen} onClose={() => setQuestionFormOpen(false)} title={editingQuestion ? 'Edit Question' : 'New Question'}>
        <form onSubmit={handleSaveQuestion} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="q-text">Question</label>
            <Textarea id="q-text" value={questionForm.text} onChange={(e) => setQuestionForm({ ...questionForm, text: e.target.value })} placeholder="Question text" />
          </div>
          {questionForm.options.map((opt, i) => (
            <div key={i}>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor={`q-opt-${i}`}>
                Option {String.fromCharCode(65 + i)}
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id={`q-opt-${i}`}
                  value={opt}
                  onChange={(e) =>
                    setQuestionForm({
                      ...questionForm,
                      options: questionForm.options.map((o, idx) => (idx === i ? e.target.value : o)),
                    })
                  }
                  placeholder={`Option ${String.fromCharCode(65 + i)}`}
                />
                <label className="flex shrink-0 items-center gap-1 text-xs text-gray-700">
                  <input
                    type="radio"
                    name="correct-option"
                    checked={questionForm.correctIndex === i}
                    onChange={() => setQuestionForm({ ...questionForm, correctIndex: i })}
                  />
                  Correct
                </label>
              </div>
            </div>
          ))}
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="q-marks">Marks</label>
            <Input id="q-marks" type="number" min="0" value={questionForm.marks} onChange={(e) => setQuestionForm({ ...questionForm, marks: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="q-explanation">Explanation (optional)</label>
            <Textarea id="q-explanation" value={questionForm.explanation} onChange={(e) => setQuestionForm({ ...questionForm, explanation: e.target.value })} placeholder="Why is this the correct answer?" />
          </div>
          {questionError && <p className="text-sm text-red-600">{questionError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setQuestionFormOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={savingQuestion}>{savingQuestion ? 'Saving…' : 'Save question'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteExamTarget !== null} onClose={() => setDeleteExamTarget(null)} title="Delete exam?">
        <p className="text-sm text-gray-600">
          This will permanently delete “{deleteExamTarget?.title}” and all its questions. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteExamTarget(null)}>Cancel</Button>
          <Button onClick={() => void confirmDeleteExam()}>Delete</Button>
        </div>
      </Modal>

      <Modal open={deleteQuestionTarget !== null} onClose={() => setDeleteQuestionTarget(null)} title="Delete question?">
        <p className="text-sm text-gray-600">This will permanently delete this question and update the exam total marks.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteQuestionTarget(null)}>Cancel</Button>
          <Button onClick={() => void confirmDeleteQuestion()}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
