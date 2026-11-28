import { BRAND } from '../config/brand'
import { Card } from '../components/ui'
import PublicLayout from '../components/PublicLayout'

interface Section {
  title: string
  paragraphs: string[]
  bullets?: string[]
}

const SECTIONS: Section[] = [
  {
    title: '1. Introduction',
    paragraphs: [
      `${BRAND.name} ("we", "us", "our") operates an online learning academy. This Privacy Policy explains what personal information we collect, how we use it, and the choices you have. By creating an account or using the academy, you agree to the practices described here.`,
      'If you do not agree with this policy, please do not create an account or use the academy.',
    ],
  },
  {
    title: '2. Information we collect',
    paragraphs: [
      'We collect only the information needed to run the academy and provide learning services:',
    ],
    bullets: [
      'Account information: your full name and email address when you register, and the password you choose (stored securely by our authentication provider, never in plain text).',
      'Profile information: any additional details you add to your student or instructor profile, such as a bio or photo.',
      'Learning activity: the courses you enroll in, the lessons you complete, your progress, quiz or test results, and certificates you earn.',
      'Messages you send us: the name, email address and content of messages sent through the contact form.',
      'Payment records: for paid courses, the fact that an enrollment is pending or confirmed, and the payment reference an admin records after manual verification. We do not collect or store card numbers or bank details on this site.',
      'Technical information: basic usage data such as the pages you visit and the device and browser you use, collected to keep the service working and secure.',
    ],
  },
  {
    title: '3. How we use your information',
    paragraphs: ['We use your information to:'],
    bullets: [
      'Create and manage your account and let you log in.',
      'Enroll you in courses, track your progress, and issue certificates.',
      'Respond to your messages and support requests.',
      'Verify payments for paid courses and manage enrollments.',
      'Keep the academy secure, detect misuse, and fix problems.',
      'Send you service messages about your account, your courses, or changes to this policy. We do not send marketing emails unless you have agreed to receive them.',
    ],
  },
  {
    title: '4. How we share your information',
    paragraphs: [
      'We do not sell your personal information to anyone. We share it only where necessary to run the academy:',
    ],
    bullets: [
      'With instructors, so they can see who is enrolled in their courses and how students are progressing.',
      'With our service providers — authentication, database and hosting services — who process data on our behalf and only as instructed by us.',
      'With an admin, when a payment needs to be verified or a support request needs to be handled.',
      'Where required by law, or to protect the safety and rights of our students, instructors, and the academy.',
    ],
  },
  {
    title: '5. Data storage and security',
    paragraphs: [
      'Your data is stored with reputable cloud providers using industry-standard security, including encrypted connections and access controls. Passwords are handled by our authentication provider and are never stored in plain text by us.',
      'No system is completely secure, so we cannot guarantee absolute security. If you believe your account has been accessed without your permission, contact us immediately and change your password.',
    ],
  },
  {
    title: '6. Cookies and similar technologies',
    paragraphs: [
      'We use cookies and browser storage where needed for the academy to work — for example, to keep you logged in and to remember your preferences. We do not use advertising cookies and we do not track you across other websites for advertising.',
    ],
  },
  {
    title: '7. Your rights',
    paragraphs: ['You have the right to:'],
    bullets: [
      'See the personal information we hold about you.',
      'Ask us to correct information that is wrong or out of date.',
      'Ask us to delete your account and the personal information linked to it, subject to records we must keep for legal or payment verification reasons.',
      'Ask us to stop sending you non-essential messages.',
      'Withdraw consent where we rely on your consent to process your information.',
    ],
  },
  {
    title: '8. Children',
    paragraphs: [
      'The academy is intended for users who are able to create an account under the laws of their country. If you are under 18, please only use the academy with the permission and supervision of a parent or guardian. We do not knowingly collect personal information from children under 13 without parental consent.',
    ],
  },
  {
    title: '9. Data retention',
    paragraphs: [
      'We keep your account and learning records for as long as your account is active and for a reasonable period afterwards, so you can return to your courses and certificates. Contact messages are kept until the request is resolved and for a reasonable period after that. When information is no longer needed, it is deleted or anonymised.',
    ],
  },
  {
    title: '10. Changes to this policy',
    paragraphs: [
      'We may update this Privacy Policy from time to time, for example when we add a feature or change how we handle data. When we make a significant change, we will let you know through the academy or by email. The date below shows when this policy was last updated.',
    ],
  },
  {
    title: '11. Contact us',
    paragraphs: [
      `If you have any questions about this Privacy Policy, or you want to exercise any of your rights, contact us at ${BRAND.email} or through the contact page. We will respond as soon as we reasonably can.`,
    ],
  },
]

export default function Privacy() {
  return (
    <PublicLayout>
      <section className="bg-slate-50">
        <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Privacy Policy</h1>
          <p className="mt-3 text-slate-600">
            Last updated: November 2026. This policy explains how {BRAND.name}{' '}
            collects, uses and protects your personal information.
          </p>

          <div className="mt-10 space-y-6">
            {SECTIONS.map((section) => (
              <Card key={section.title} className="p-6 sm:p-8">
                <h2 className="text-xl font-bold text-slate-900">{section.title}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 40)} className="mt-3 leading-relaxed text-slate-700">
                    {paragraph}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
                    {section.bullets.map((bullet) => (
                      <li key={bullet.slice(0, 40)} className="leading-relaxed">
                        {bullet}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>

          <p className="mt-10 text-center text-sm text-slate-500">
            Privacy • Security • Transparency • Student Trust
          </p>
        </div>
      </section>
    </PublicLayout>
  )
}
