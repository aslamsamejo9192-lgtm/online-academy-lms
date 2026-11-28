import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { Camera, Mail } from 'lucide-react';
import { db, storage } from '../../lib/firebase';
import { useAuth } from '../../lib/auth';
import { Button, Card, Skeleton } from '../../components/ui';

export default function Profile() {
  const { user, profile } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setName(profile?.name || user?.displayName || '');
    setPhone(profile?.phone || '');
    setPhotoURL(profile?.photoURL || user?.photoURL || '');
  }, [profile?.name, profile?.phone, profile?.photoURL, user?.displayName, user?.photoURL]);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.uid) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file for your profile photo.');
      return;
    }
    setError('');
    setMessage('');
    setUploading(true);
    // Local preview while the upload runs.
    const previewUrl = URL.createObjectURL(file);
    setPhotoPreview(previewUrl);
    try {
      const photoRef = ref(storage, `avatars/${user.uid}/${Date.now()}-${file.name}`);
      await uploadBytes(photoRef, file);
      const url = await getDownloadURL(photoRef);
      await updateDoc(doc(db, 'users', user.uid), {
        photoURL: url,
        updatedAt: serverTimestamp(),
      });
      await updateProfile(user, { photoURL: url });
      setPhotoURL(url);
      setPhotoPreview('');
      setMessage('Profile photo updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
      setPhotoPreview('');
    } finally {
      setUploading(false);
      URL.revokeObjectURL(previewUrl);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter your name.');
      return;
    }
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name: trimmedName,
        phone: phone.trim(),
        updatedAt: serverTimestamp(),
      });
      await updateProfile(user, { displayName: trimmedName });
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your profile.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  const displayPhoto = photoPreview || photoURL;
  const initial = (name || user.email || 'S').charAt(0).toUpperCase();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card className="p-4 sm:p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          {displayPhoto ? (
            <img
              src={displayPhoto}
              alt="Profile"
              className="h-24 w-24 rounded-full object-cover ring-2 ring-indigo-100"
            />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-indigo-100 text-3xl font-bold text-indigo-700">
              {initial}
            </div>
          )}
          <div>
            <p className="text-base font-semibold text-gray-900">{name || 'Student'}</p>
            <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-gray-500">
              <Mail className="h-4 w-4" />
              {user.email}
            </p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handlePhotoChange(e)}
          />
          <Button
            variant="outline"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            <Camera className="mr-1.5 h-4 w-4" />
            {uploading ? 'Uploading…' : 'Change Photo'}
          </Button>
          <p className="text-xs text-gray-400">
            Stored in Storage under avatars/{user.uid}/
          </p>
        </div>
      </Card>

      <Card className="p-4 sm:p-6">
        <h2 className="text-base font-semibold text-gray-900">Personal Details</h2>
        <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="profile-name"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div>
            <label
              htmlFor="profile-phone"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Phone
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="03xx-xxxxxxx"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div>
            <label
              htmlFor="profile-email"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Email
            </label>
            <input
              id="profile-email"
              type="email"
              value={user.email ?? ''}
              disabled
              className="w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-500"
            />
            <p className="mt-1 text-xs text-gray-400">
              Email cannot be changed here.
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              {message}
            </div>
          )}

          <Button type="submit" disabled={saving} className="w-full sm:w-auto">
            {saving ? 'Saving…' : 'Save Changes'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
