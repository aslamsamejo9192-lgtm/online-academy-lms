import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { updatePassword } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Button, Card } from '../../components/ui';

interface NotificationPrefs {
  announcements: boolean;
  assignmentReminders: boolean;
  examReminders: boolean;
  resultsPublished: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  announcements: true,
  assignmentReminders: true,
  examReminders: true,
  resultsPublished: true,
};

const PREF_LABELS: Array<{ key: keyof NotificationPrefs; label: string; hint: string }> = [
  {
    key: 'announcements',
    label: 'Course announcements',
    hint: 'Updates posted by your instructors.',
  },
  {
    key: 'assignmentReminders',
    label: 'Assignment reminders',
    hint: 'Reminders before an assignment is due.',
  },
  {
    key: 'examReminders',
    label: 'Exam reminders',
    hint: 'Reminders about upcoming exams.',
  },
  {
    key: 'resultsPublished',
    label: 'Results published',
    hint: 'Let me know when an exam result is ready.',
  },
];

export default function Settings() {
  const { user, profile, signIn, signOut } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [prefsBusy, setPrefsBusy] = useState(false);
  const [prefsMessage, setPrefsMessage] = useState('');
  const [prefsError, setPrefsError] = useState('');

  useEffect(() => {
    const saved = (profile as { notificationPrefs?: Partial<NotificationPrefs> } | null)
      ?.notificationPrefs;
    if (saved) setPrefs({ ...DEFAULT_PREFS, ...saved });
  }, [profile]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    setPasswordError('');
    setPasswordMessage('');
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    setPasswordBusy(true);
    try {
      // Re-authenticate with the current password, then update it.
      await signIn(user.email, currentPassword);
      await updatePassword(user, newPassword);
      setPasswordMessage('Password changed.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordError(
        err instanceof Error
          ? err.message
          : 'Could not change your password. Check your current password and try again.',
      );
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleSavePrefs = async () => {
    if (!user?.uid) return;
    setPrefsError('');
    setPrefsMessage('');
    setPrefsBusy(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        notificationPrefs: prefs,
        updatedAt: serverTimestamp(),
      });
      setPrefsMessage('Notification preferences saved.');
    } catch (err) {
      setPrefsError(
        err instanceof Error ? err.message : 'Could not save your preferences.',
      );
    } finally {
      setPrefsBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } finally {
      navigate('/login');
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card className="p-4 sm:p-6">
        <h2 className="text-base font-semibold text-gray-900">Change Password</h2>
        <form onSubmit={(e) => void handleChangePassword(e)} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="current-password"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Current Password
            </label>
            <input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div>
            <label
              htmlFor="new-password"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              New Password
            </label>
            <input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div>
            <label
              htmlFor="confirm-password"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Confirm New Password
            </label>
            <input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          {passwordError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {passwordError}
            </div>
          )}
          {passwordMessage && (
            <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              {passwordMessage}
            </div>
          )}
          <Button type="submit" disabled={passwordBusy}>
            {passwordBusy ? 'Changing…' : 'Change Password'}
          </Button>
        </form>
      </Card>

      <Card className="p-4 sm:p-6">
        <h2 className="text-base font-semibold text-gray-900">
          Notification Preferences
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Choose which notifications you want to receive.
        </p>
        <div className="mt-4 divide-y divide-gray-100">
          {PREF_LABELS.map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-start justify-between gap-3 py-3"
            >
              <span>
                <span className="block text-sm font-medium text-gray-900">
                  {item.label}
                </span>
                <span className="mt-0.5 block text-xs text-gray-500">{item.hint}</span>
              </span>
              <input
                type="checkbox"
                checked={prefs[item.key]}
                onChange={(e) =>
                  setPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                }
                className="mt-0.5 h-5 w-5 shrink-0 accent-indigo-600"
              />
            </label>
          ))}
        </div>
        {prefsError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {prefsError}
          </div>
        )}
        {prefsMessage && (
          <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            {prefsMessage}
          </div>
        )}
        <Button onClick={() => void handleSavePrefs()} disabled={prefsBusy}>
          {prefsBusy ? 'Saving…' : 'Save Preferences'}
        </Button>
      </Card>

      <Card className="p-4 sm:p-6">
        <h2 className="text-base font-semibold text-gray-900">Session</h2>
        <p className="mt-1 text-sm text-gray-500">
          Signed in as {user?.email ?? '—'}.
        </p>
        <div className="mt-4">
          <Button variant="outline" onClick={() => void handleSignOut()}>
            <LogOut className="mr-1.5 h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </Card>
    </div>
  );
}
