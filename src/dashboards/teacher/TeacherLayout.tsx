import { useState } from 'react'
import type { ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  BookOpen,
  PlayCircle,
  FileText,
  ClipboardList,
  Inbox,
  Users,
  LogOut,
  Menu,
  X,
} from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { BRAND } from '../../config/brand'
import ProtectedRoute from '../../components/ProtectedRoute'
import { Button } from '../../components/ui'

const NAV = [
  { to: '/teacher', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/teacher/courses', label: 'My Courses', icon: BookOpen },
  { to: '/teacher/lessons', label: 'Lessons', icon: PlayCircle },
  { to: '/teacher/materials', label: 'Study Materials', icon: FileText },
  { to: '/teacher/exams', label: 'Examinations', icon: ClipboardList },
  { to: '/teacher/assignments', label: 'Assignments', icon: FileText },
  { to: '/teacher/submissions', label: 'Submissions', icon: Inbox },
  { to: '/teacher/students', label: 'My Students', icon: Users },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await signOut()
    navigate('/')
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 py-4">
        <p className="text-base font-bold text-gray-900">{BRAND.name}</p>
        <p className="text-xs text-gray-500">Teacher Dashboard</p>
        {profile && (
          <p className="mt-2 truncate text-sm font-medium text-gray-700">{profile.name}</p>
        )}
        {profile?.email && <p className="truncate text-xs text-gray-500">{profile.email}</p>}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                isActive ? 'bg-indigo-50 text-indigo-700' : 'text-gray-700 hover:bg-gray-100'
              }`
            }
          >
            <item.icon className="h-5 w-5 shrink-0" />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t p-3">
        <Button variant="outline" className="w-full justify-start" onClick={handleLogout}>
          <LogOut className="mr-2 h-4 w-4" /> Logout
        </Button>
      </div>
    </div>
  )
}

function TeacherShell({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  return (
    <div className="flex min-h-screen bg-gray-50">
      <aside className="hidden w-64 shrink-0 border-r bg-white lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="absolute left-0 top-0 h-full w-72 max-w-[85vw] bg-white shadow-xl">
            <div className="flex justify-end p-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="h-[calc(100%-48px)]">
              <SidebarContent onNavigate={() => setDrawerOpen(false)} />
            </div>
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="rounded-lg p-2 text-gray-700 hover:bg-gray-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-gray-900">{BRAND.name} · Teacher</span>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
      </div>
    </div>
  )
}

export default function TeacherLayout() {
  return (
    <ProtectedRoute allowedRoles={['instructor', 'admin']}>
      <TeacherShell>
        <Outlet />
      </TeacherShell>
    </ProtectedRoute>
  )
}
