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
    title: '1. Acceptance of these terms',
    paragraphs: [
      `These Terms of Service ("Terms") govern your use of ${BRAND.name} ("we", "us", "our"), including the website, your account, and all courses and learning services offered through it. By creating an account, enrolling in a course, or otherwise using the academy, you agree to these Terms.`,
      'If you do not agree to these Terms, please do not use the academy.',
    ],
  },
  {
    title: '2. Accounts',
    paragraphs: [
      'To enroll in courses and track your progress you need an account. When you register, you agree to:',
    ],
    bullets: [
      'Provide accurate information — your real name and a working email address.',
      'Keep your password private and not share your account with anyone else.',
      'Tell us promptly if you believe your account has been accessed without your permission.',
      'Use only one account for yourself, and not create accounts for other people.',
    ],
  },
  {
    title: '3. Student accounts and instructor accounts',
    paragraphs: [
      'Registration on the website creates a student account. Instructor accounts are created by an admin only, after the instructor has been approved. Students may not present themselves as instructors, and instructors may not share their instructor access with anyone else.',
    ],
  },
  {
    title: '4. Courses and enrollment',
    paragraphs: [
      'Courses are published by instructors and listed on the academy with a description, curriculum, level, duration and price. Course content, lesson availability and pricing may change over time, and instructors may update their courses to correct or improve them.',
      'When you enroll in a course, you receive access to its lessons for your own learning. Enrollment does not transfer any ownership of the course content to you.',
    ],
  },
  {
    title: '5. Free and paid courses',
    paragraphs: [
      'Free courses are free forever — there is no charge to enroll or to complete them. Paid courses are priced per course by the instructor, and the price is shown on the course page before you enroll. Each paid course is a one-time payment; there is no subscription.',
      'There is no payment gateway connected to the academy yet. When you enroll in a paid course, your enrollment is recorded with payment status "pending". An admin will contact you with the payment details and will verify your payment manually before confirming your enrollment. Do not send any payment until the admin contacts you.',
      'Because payment is handled manually, the exact accepted payment methods are confirmed by the admin when they contact you.',
    ],
  },
  {
    title: '6. Certificates',
    paragraphs: [
      'When you complete all the lessons of a course, you become eligible for a certificate for that course. A certificate confirms that you completed the course on the academy; it is not a government qualification, a degree, or a professional licence, and we make no promise about how any employer or institution will treat it.',
    ],
  },
  {
    title: '7. Acceptable use',
    paragraphs: ['You agree not to:'],
    bullets: [
      'Share your account, your login details, or your access to paid courses with anyone else.',
      'Copy, record, redistribute, resell or publish course content — including videos, PDFs, text lessons, questions and answers — without the instructor’s permission.',
      'Use the academy to harass, abuse, impersonate, or mislead anyone.',
      'Upload or share content that is illegal, harmful, or infringes anyone’s rights.',
      'Try to access accounts, data or systems you are not authorised to access, or interfere with the security or operation of the academy.',
      'Use automated tools to scrape, copy or download the academy’s content or data.',
    ],
  },
  {
    title: '8. Instructor content',
    paragraphs: [
      'Instructors are responsible for the content they publish. Instructors agree that their course content is their own work or that they have the right to use it, and that it does not infringe anyone else’s rights or contain false or misleading claims.',
      'We may remove or unpublish any course or lesson that breaches these Terms, breaks the law, or is reported to us as inaccurate or harmful.',
    ],
  },
  {
    title: '9. Intellectual property',
    paragraphs: [
      'Course content — including videos, documents, text, images and questions — belongs to the instructor who created it or to the academy where stated. You may view and use it for your own learning, but you may not copy, share or reuse it outside the academy without permission.',
      'The academy’s name, logo and website design belong to us and may not be used without our permission.',
    ],
  },
  {
    title: '10. Refunds',
    paragraphs: [
      'Because paid enrollments are verified manually by an admin, please confirm the price and the course details before you pay. If a payment was made by mistake, or a course is withdrawn before you could access it, contact us and we will review the case fairly. Refunds, where agreed, are returned through the same method you used to pay, and any confirmed enrollment linked to a refunded payment will be cancelled.',
    ],
  },
  {
    title: '11. Suspension and termination',
    paragraphs: [
      'We may suspend or close an account that breaches these Terms, misuses the academy, or fails to complete a required payment for a paid enrollment. You may close your own account at any time by contacting us. When an account is closed, access to its enrolled courses ends, although certificates already issued remain valid.',
    ],
  },
  {
    title: '12. Availability and liability',
    paragraphs: [
      'We aim to keep the academy available and working, but we cannot guarantee that it will always be uninterrupted or error-free. The academy and its courses are provided "as is". To the fullest extent allowed by law, we are not liable for any loss arising from your use of the academy, including loss of data, loss of progress, or inability to access a course, except where the law does not allow us to exclude liability.',
      'Nothing in these Terms limits any rights you have under the law that cannot be limited by agreement.',
    ],
  },
  {
    title: '13. Changes to these terms',
    paragraphs: [
      'We may update these Terms from time to time. When we make a significant change, we will let you know through the academy or by email. Continuing to use the academy after a change means you accept the updated Terms.',
    ],
  },
  {
    title: '14. Contact us',
    paragraphs: [
      `If you have any questions about these Terms, contact us at ${BRAND.email} or through the contact page.`,
    ],
  },
]

export default function Terms() {
  return (
    <PublicLayout>
      <section className="bg-slate-50">
        <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Terms of Service</h1>
          <p className="mt-3 text-slate-600">
            Last updated: November 2026. Please read these terms carefully — they
            set out the rules for using {BRAND.name}.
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
        </div>
      </section>
    </PublicLayout>
  )
}
