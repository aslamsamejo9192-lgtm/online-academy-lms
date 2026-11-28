# Online Academy — LMS

A learning management system for online courses: students enrol in courses,
watch lessons, read material, take exams, submit assignments and earn
certificates. Instructors manage their own courses, lessons, exams and
assignments. Admins manage everything.

**Stack:** Vite + React 19 + TypeScript + Tailwind CSS v4, Firebase 13
(Auth + Firestore + Storage), react-router-dom v7, lucide-react.

**Live URL:** https://online-academy-lms.vercel.app

## Architecture

```
src/
  main.tsx                 Entry point (renders <App />)
  App.tsx                  Routes
  index.css                Tailwind v4 import, @theme brand tokens, base styles
  config/
    brand.ts               BRAND — single source for name, tagline, contact
  lib/
    firebase.ts            Firebase init (env vars only), isFirebaseConfigured,
                           auth / db / storage (null when unconfigured)
    auth.tsx               AuthProvider + useAuth()
    utils.ts               cn(), formatDate(), timeAgo(), initials(),
                           slugify(), formatPrice()
  components/
    ui.tsx                 Button, Card, Input, Textarea, Select, Badge,
                           EmptyState, Skeleton, StatCard, Modal, Spinner
    ProtectedRoute.tsx     Role-guarded route wrapper
  pages/ ...               Public pages, student / teacher / admin dashboards
```

### Key contracts

- **Brand:** import `BRAND` from `src/config/brand.ts`. Never hardcode the
  academy name in a page.
- **Auth:** wrap the app in `<AuthProvider>` and use `useAuth()` — it returns
  `{ user, profile, role, loading, signIn, signUp, signInWithGoogle, signOut,
  resetPassword }`. `profile` is the `users/{uid}` document
  (`{ uid, name, email, role: 'student' | 'instructor' | 'admin', phone?,
  photoURL?, createdAt }`). New sign-ups default to role `'student'`.
- **Unconfigured Firebase:** when the env vars are missing,
  `isFirebaseConfigured` is `false`, `auth`/`db`/`storage` are `null`, auth
  functions throw `Error('Firebase is not configured yet.')`, and
  `ProtectedRoute` shows a "Firebase setup pending" card instead of crashing.
- **Document id conventions (enforced by `firestore.rules`):**
  - `users/{uid}` — Firebase Auth uid.
  - `enrollments/{uid}_{courseId}` — one enrollment per student per course.
  - `examAttempts/{uid}_{examId}` — the active attempt, `status:
    'in_progress'` while the exam is being taken.
  - Question documents must carry `examId` and `courseId` fields.
  - **Exam flow:** the ExamRunner must create the attempt document with
    status `'in_progress'` *before* reading the exam's questions — the
    security rules only let an enrolled student read questions while an
    attempt is in progress.
- **UI:** use the components in `src/components/ui.tsx`. `Spinner` is a small
  inline spinner only — there is no full-page "Loading…" screen anywhere.
- **Prices:** `formatPrice(n)` renders PKR (`1500` → `Rs 1,500`, `0` → `Free`).

## Setup

### 1. Firebase project

1. Go to the [Firebase console](https://console.firebase.google.com) and
   create a project (any name, e.g. `online-academy-lms`).
2. **Authentication:** Build → Authentication → Get started → Sign-in method.
   Enable **Email/Password** and **Google**.
   - For Google sign-in, add your site's domain under
     Authentication → Settings → Authorized domains (Vercel adds its domain
     automatically for `*.vercel.app`; add your custom domain if you use one).
3. **Firestore:** Build → Firestore Database → Create database → **Production
   mode** → pick a region (e.g. `asia-south1`).
4. **Storage:** Build → Storage → Get started → Production mode.

### 2. Environment variables

```bash
cp .env.example .env.local
```

Fill in the values from Firebase console → Project settings → Your apps →
Web app (`</>` — register a web app if there is none yet). The six variables
are `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`,
`VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`,
`VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`.

Never commit `.env.local` and never put a real key in code, in the repo, or
in chat. `.env.example` contains placeholders only.

### 3. Deploy the security rules

Install the Firebase CLI once (`npm install -g firebase-tools`), sign in
(`firebase login`), then from the project folder:

```bash
firebase init firestore   # choose "Use an existing project", keep firestore.rules
firebase init storage     # keep storage.rules
firebase deploy --only firestore:rules
firebase deploy --only storage
```

Or paste the contents of `firestore.rules` / `storage.rules` into the
Firebase console (Firestore → Rules → Publish, Storage → Rules → Publish).

### 4. Run / build

```bash
npm install
npm run dev     # local dev server
npm run build   # production build (tsc + vite build)
npm run preview # preview the production build
```

### 5. Vercel deploy

1. Import the repo in Vercel.
2. Add the same six `VITE_FIREBASE_*` variables under
   Project → Settings → Environment Variables (all environments).
3. Deploy. Every push to `main` redeploys automatically.

## First admin

There is no admin account by default — every new registration is a student.

1. Register a normal account on the site (or in the app).
2. Open Firebase console → Firestore Database → `users` collection →
   open the document with your uid.
3. Change its `role` field from `'student'` to `'admin'` and save.
4. Sign out and sign back in — you now have admin access.

To make someone an instructor, set their `role` to `'instructor'` the same way.

## Collections (Firestore)

`users`, `students`, `instructors`, `categories`, `courses`, `lessons`,
`enrollments`, `materials`, `exams`, `questions`, `examAttempts`,
`assignments`, `submissions`, `certificates`, `notifications`, `payments`,
`announcements`, `contactMessages`. See `firestore.rules` for the exact
read/write rules per collection.

## Honest limitations

- **Roles are a Firestore field, not a Firebase Auth custom claim.**
  The rules read `users/{uid}.role`, so a role change takes effect on the
  next read, and any rule that reads the role costs one extra document read.
  True server-side enforcement (e.g. trusted scoring, admin-only Cloud
  Functions) needs Cloud Functions + custom claims — not built yet.
- **Exam answers are not fully hidden from students.** Firestore rules can
  control *who* reads a document, but they cannot hide one field
  (`questions.correctIndex`) inside a document the student is allowed to
  read. The rules therefore only let an enrolled student read questions
  while an attempt is in progress, and the ExamRunner never renders correct
  answers before submit. For high-stakes exams, move answers into a separate
  collection readable only by the exam owner/admin, and score server-side.
- **Exam scores and attempt updates are client-written.** A determined
  student could write their own attempt/score. Server-side scoring via
  Cloud Functions is the fix; it is not built yet.
- **Payment verification is manual admin approval.** No payment provider
  (JazzCash, Easypaisa, Stripe, etc.) is wired in. A student creates a
  `payments` record; an admin verifies it and approves the enrollment.
  Only admins may change a payment record.
- **No loading screens.** The app never shows a generic full-page
  "Loading…" — waits are handled inline (button spinners, skeletons).
