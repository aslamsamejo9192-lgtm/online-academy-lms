# Online Academy — Setup Guide (Roman Urdu)

Ye guide aap ko phone se bhi follow karne ke liye likhi gayi hai. Har step
number-wise hai — aik step complete karein, phir agla.

## 1. Firebase project banayein

1. Phone ya computer par [Firebase console](https://console.firebase.google.com)
   kholein aur Google account se sign in karein.
2. **Add project** par tap karein, project ka naam likhein
   (masalan `online-academy-lms`), phir **Continue** karein.
3. Google Analytics ka option aaye to usay **off** kar dein (zaroori nahi),
   phir **Create project** karein. Project banne mein 1–2 minute lagte hain.

## 2. Authentication on karein (login ka system)

1. Left menu mein **Build → Authentication** kholein, **Get started** karein.
2. **Sign-in method** tab mein **Email/Password** par tap karein, **Enable**
   karein, phir **Save**.
3. Wapas list mein **Google** par tap karein, **Enable** karein, support email
   select karein, phir **Save**.
4. Google sign-in ke liye apni website ka domain **Authentication →
   Settings → Authorized domains** mein add karein. Vercel ka domain
   (`*.vercel.app`) khud hi add hota hai.

## 3. Firestore Database banayein (data ka store)

1. Left menu mein **Build → Firestore Database** kholein, **Create database**
   karein.
2. **Start in production mode** select karein, phir **Next**.
3. Location select karein (masalan `asia-south1` — Pakistan ke qareeb),
   phir **Enable** karein.

## 4. Storage on karein (files / PDFs / videos ke liye)

1. Left menu mein **Build → Storage** kholein, **Get started** karein.
2. **Start in production mode** select karein, phir **Done** karein.

## 5. Web app register karein aur keys lein

1. Project ke top par **gear icon (Project settings)** kholein.
2. Neeche **Your apps** section mein **Web app** (`</>` icon) par tap karein,
   app ka nickname likhein (masalan `online-academy-web`), phir
   **Register app** karein.
3. Jo config dikhai de (apiKey, authDomain, projectId, storageBucket,
   messagingSenderId, appId) — ye **6 values** aap ko chahiye. Inhein kisi
   ko chat mein mat bhejein, ye sirf aap ki Vercel settings mein jayengi.

## 6. Security rules lagayein

1. **Firestore rules:** Firestore Database → **Rules** tab kholein. Is repo
   ki file `firestore.rules` ka poora text copy karke wahan paste karein,
   phir **Publish** karein.
2. **Storage rules:** Storage → **Rules** tab kholein. Is repo ki file
   `storage.rules` ka poora text copy karke wahan paste karein, phir
   **Publish** karein.

> Agar aap computer par Firebase CLI use kar rahe hain to ye commands
> bhi chal sakti hain:
> `firebase deploy --only firestore:rules` aur `firebase deploy --only storage`

## 7. Vercel par env vars lagayein (website live karne ke liye)

1. Vercel dashboard kholein, project **online-academy-lms** select karein.
2. **Settings → Environment Variables** mein jayein.
3. Step 5 wali 6 values aik aik karke add karein:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
4. Har variable ke liye **Production**, **Preview** aur **Development**
   teeno select karein, phir **Save** karein.
5. **Deployments** tab mein latest deployment par **Redeploy** karein
   taake nayi values lag jayein.

## 8. Pehla admin account banayein

Shuru mein har naya account **student** hota hai. Admin is tarah banayein:

1. Website par ja kar aik normal account register karein.
2. Firebase console → **Firestore Database** → `users` collection kholein.
3. Apni uid wala document kholein.
4. `role` field ko `'student'` se badal kar `'admin'` likhein, phir save karein.
5. Website se sign out karke dobara sign in karein — ab aap admin hain.

Kisi ko instructor banana ho to usi tarah `role` ko `'instructor'` kar dein.

## 9. Computer par chalana ho to (optional)

```bash
cp .env.example .env.local
# .env.local mein step 5 wali 6 values likhein — ye file kabhi GitHub par mat bhejein
npm install
npm run dev
```

## Ahem baatein (limitations)

- **Role Firestore mein aik field hai**, Firebase Auth ka custom claim
  nahi. Is liye role change agle read par lagta hai.
- **Exam ke sahi jawab (`correctIndex`) poori tarah chhupaye nahi ja sakte.**
  Student sirf tabhi questions parh sakta hai jab us ka exam attempt chal
  raha ho, aur ExamRunner submit se pehle sahi jawab kabhi nahi dikhata.
  Bari / important exams ke liye jawab alag collection mein rakhne aur
  server-side scoring ki zaroorat hogi.
- **Payment manual hai.** Koi payment provider (JazzCash, Easypaisa, Stripe)
  connect nahi hai. Student payment record banata hai, admin check karke
  approve karta hai. Payment record sirf admin change kar sakta hai.
- **Koi key kabhi chat, repo ya code mein mat likhein.** Keys sirf
  `.env.local` (computer) ya Vercel Environment Variables mein rakhein.
