import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  Award,
  Bell,
  BookOpen,
  ClipboardList,
  Compass,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Trophy,
  User,
  Video,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { BRAND } from '../../config/brand';
import ProtectedRoute from '../../components/ProtectedRoute';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

const TITLES: Record<string, string> = {
  '/dashboard': 'Overview',
  '/dashboard/my-courses': 'My Courses',
  '/dashboard/explore': 'Explore Courses',
  '/dashboard/videos': 'Video Lectures',
  '/dashboard/materials': 'Study Materials',
  '/dashboard/assignments': 'Assignments',
  '/dashboard/exams': 'Online Exams',
  '/dashboard/results': 'My Results',
  '/dashboard/certificates': 'Certificates',
  '/dashboard/notifications': 'Notifications',
  '/dashboard/profile': 'Profile',
  '/dashboard/settings': 'Settings',
};

function SidebarContent({
  navItems,
  userName,
  userEmail,
  onNavigate,
  onLogout,
}: {
  navItems: NavItem[];
  userName: string;
  userEmail: string;
  onNavigate: () => void;
  onLogout: () => void;
}) {
  const brandName =
    typeof BRAND === 'object' && BRAND !== null && 'name' in BRAND
      ? String((BRAND as { name: unknown }).name)
      : 'Online Academy';

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-lg font-bold text-white">
          {brandName.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-gray-900">{brandName}</p>
          <p className="text-xs text-gray-500">Student Dashboard</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Student navigation">
        <ul className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/dashboard'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-gray-700 hover:bg-gray-100'
                    }`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-gray-100 p-3">
        <div className="mb-2 flex items-center gap-3 px-2 py-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
            {userName.charAt(0).toUpperCase() || 'S'}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-gray-900">{userName}</p>
            <p className="truncate text-xs text-gray-500">{userEmail}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          <LogOut className="h-5 w-5 shrink-0" />
          Logout
        </button>
      </div>
    </div>
  );
}

function StudentShell() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Live unread notification count for the sidebar badge.
  useEffect(() => {
    if (!user?.uid) return;
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid),
      where('isRead', '==', false),
    );
    const unsubscribe = onSnapshot(q, (snap) => setUnreadCount(snap.size));
    return unsubscribe;
  }, [user?.uid]);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    try {
      await signOut();
    } finally {
      navigate('/login');
    }
  };

  const userName =
    profile?.name || user?.displayName || user?.email?.split('@')[0] || 'Student';
  const userEmail = user?.email || '';

  const navItems: NavItem[] = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/dashboard/my-courses', label: 'My Courses', icon: BookOpen },
    { to: '/dashboard/explore', label: 'Explore Courses', icon: Compass },
    { to: '/dashboard/videos', label: 'Video Lectures', icon: Video },
    { to: '/dashboard/materials', label: 'Study Materials', icon: FileText },
    { to: '/dashboard/assignments', label: 'Assignments', icon: ClipboardList },
    { to: '/dashboard/exams', label: 'Online Exams', icon: Trophy },
    { to: '/dashboard/results', label: 'My Results', icon: Award },
    { to: '/dashboard/certificates', label: 'Certificates', icon: Award },
    {
      to: '/dashboard/notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadCount,
    },
    { to: '/dashboard/profile', label: 'Profile', icon: User },
    { to: '/dashboard/settings', label: 'Settings', icon: Settings },
  ];

  // Exam detail pages (e.g. /dashboard/exams/:id) fall back to the exams title.
  const title =
    TITLES[location.pathname] ??
    (location.pathname.startsWith('/dashboard/exams') ? 'Online Exams' : 'Dashboard');

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-gray-200 lg:block">
        <SidebarContent
          navItems={navItems}
          userName={userName}
          userEmail={userEmail}
          onNavigate={() => undefined}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-gray-200 transition-transform duration-200 lg:hidden ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-hidden={!drawerOpen}
      >
        <div className="relative h-full">
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close menu"
            className="absolute -right-11 top-3 rounded-lg bg-white p-2 text-gray-700 shadow"
          >
            <X className="h-5 w-5" />
          </button>
          <SidebarContent
            navItems={navItems}
            userName={userName}
            userEmail={userEmail}
            onNavigate={() => setDrawerOpen(false)}
            onLogout={handleLogout}
          />
        </div>
      </aside>

      <div className="lg:pl-72">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="rounded-lg p-2 text-gray-700 hover:bg-gray-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-bold text-gray-900">
            {title}
          </h1>
          <span className="hidden max-w-48 truncate text-sm text-gray-600 sm:block">
            {userName}
          </span>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
            {userName.charAt(0).toUpperCase() || 'S'}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function StudentLayout(): ReactNode {
  return (
    <ProtectedRoute allowedRoles={['student']}>
      <StudentShell />
    </ProtectedRoute>
  );
}
