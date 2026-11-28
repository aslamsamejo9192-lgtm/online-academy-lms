import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import AssignmentSubmit from './features/assignments/AssignmentSubmit';
import VerifyCertificate from './features/certificates/VerifyCertificate';

// Public pages
import Home from './pages/Home';
import About from './pages/About';
import Courses from './pages/Courses';
import CourseDetails from './pages/CourseDetails';
import Teachers from './pages/Teachers';
import Pricing from './pages/Pricing';
import Contact from './pages/Contact';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';

// Student dashboard
import StudentLayout from './dashboards/student/StudentLayout';
import StudentOverview from './dashboards/student/Overview';
import MyCourses from './dashboards/student/MyCourses';
import ExploreCourses from './dashboards/student/ExploreCourses';
import VideoLectures from './dashboards/student/VideoLectures';
import StudyMaterials from './dashboards/student/StudyMaterials';
import StudentAssignments from './dashboards/student/Assignments';
import StudentExams from './dashboards/student/Exams';
import ExamTake from './dashboards/student/ExamTake';
import Results from './dashboards/student/Results';
import Certificates from './dashboards/student/Certificates';
import Notifications from './dashboards/student/Notifications';
import Profile from './dashboards/student/Profile';
import Settings from './dashboards/student/Settings';

// Teacher dashboard
import TeacherLayout from './dashboards/teacher/TeacherLayout';
import TeacherOverview from './dashboards/teacher/TeacherOverview';
import TeacherCourses from './dashboards/teacher/TeacherCourses';
import CourseForm from './dashboards/teacher/CourseForm';
import LessonManager from './dashboards/teacher/LessonManager';
import MaterialUpload from './dashboards/teacher/MaterialUpload';
import ExamBuilder from './dashboards/teacher/ExamBuilder';
import AssignmentManager from './dashboards/teacher/AssignmentManager';
import SubmissionsReview from './dashboards/teacher/SubmissionsReview';
import TeacherStudents from './dashboards/teacher/TeacherStudents';

// Admin dashboard
import AdminLayout from './dashboards/admin/AdminLayout';
import AdminOverview from './dashboards/admin/AdminOverview';
import ManageStudents from './dashboards/admin/ManageStudents';
import ManageInstructors from './dashboards/admin/ManageInstructors';
import ManageCourses from './dashboards/admin/ManageCourses';
import ManageCategories from './dashboards/admin/ManageCategories';
import ManageLessons from './dashboards/admin/ManageLessons';
import ManageExams from './dashboards/admin/ManageExams';
import ManageAssignments from './dashboards/admin/ManageAssignments';
import ManageCertificates from './dashboards/admin/ManageCertificates';
import ManageAnnouncements from './dashboards/admin/ManageAnnouncements';
import ManagePayments from './dashboards/admin/ManagePayments';
import AdminSettings from './dashboards/admin/AdminSettings';

/** Single-assignment submit page (used by notification links). */
function AssignmentSubmitRoute() {
  const { id } = useParams<{ id: string }>();
  if (!id) return <Navigate to="/dashboard/assignments" replace />;
  return <AssignmentSubmit assignmentId={id} />;
}

/** ExamHistory links here; the student exam runner lives under /dashboard. */
function ExamRedirect() {
  const { examId } = useParams<{ examId: string }>();
  return <Navigate to={`/dashboard/exams/${examId ?? ''}`} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public website */}
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/courses" element={<Courses />} />
          <Route path="/courses/:id" element={<CourseDetails />} />
          <Route path="/teachers" element={<Teachers />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/verify/:certificateId" element={<VerifyCertificate />} />

          {/* Student dashboard */}
          <Route path="/dashboard" element={<StudentLayout />}>
            <Route index element={<StudentOverview />} />
            <Route path="my-courses" element={<MyCourses />} />
            <Route path="explore" element={<ExploreCourses />} />
            <Route path="videos" element={<VideoLectures />} />
            <Route path="materials" element={<StudyMaterials />} />
            <Route path="assignments" element={<StudentAssignments />} />
            <Route path="assignments/:id" element={<AssignmentSubmitRoute />} />
            <Route path="exams" element={<StudentExams />} />
            <Route path="exams/:id" element={<ExamTake />} />
            <Route path="results" element={<Results />} />
            <Route path="certificates" element={<Certificates />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="profile" element={<Profile />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="/exams/:examId" element={<ExamRedirect />} />

          {/* Teacher dashboard */}
          <Route path="/teacher" element={<TeacherLayout />}>
            <Route index element={<TeacherOverview />} />
            <Route path="courses" element={<TeacherCourses />} />
            <Route path="courses/new" element={<CourseForm />} />
            <Route path="courses/:id" element={<CourseForm />} />
            <Route path="lessons" element={<LessonManager />} />
            <Route path="materials" element={<MaterialUpload />} />
            <Route path="exams" element={<ExamBuilder />} />
            <Route path="assignments" element={<AssignmentManager />} />
            <Route path="submissions" element={<SubmissionsReview />} />
            <Route path="students" element={<TeacherStudents />} />
          </Route>

          {/* Admin dashboard */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="students" element={<ManageStudents />} />
            <Route path="instructors" element={<ManageInstructors />} />
            <Route path="courses" element={<ManageCourses />} />
            <Route path="categories" element={<ManageCategories />} />
            <Route path="lessons" element={<ManageLessons />} />
            <Route path="exams" element={<ManageExams />} />
            <Route path="assignments" element={<ManageAssignments />} />
            <Route path="certificates" element={<ManageCertificates />} />
            <Route path="announcements" element={<ManageAnnouncements />} />
            <Route path="payments" element={<ManagePayments />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
