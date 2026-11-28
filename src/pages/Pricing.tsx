import { Link } from 'react-router-dom'
import { BadgeCheck, BookOpen, CreditCard, Info, ShieldCheck, Wallet } from 'lucide-react'
import { BRAND } from '../config/brand'
import { Card } from '../components/ui'
import PublicLayout from '../components/PublicLayout'

export default function Pricing() {
  return (
    <PublicLayout>
      <section className="bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-500 text-white">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold sm:text-4xl">Pricing</h1>
          <p className="mt-4 max-w-2xl text-lg text-white/90">
            Simple, honest pricing. There are no subscription plans and no hidden
            tiers — you pay per course, only for the courses you choose.
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="p-6 sm:p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-100 text-green-700">
              <BadgeCheck className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-2xl font-bold text-slate-900">Free courses</h2>
            <p className="mt-3 leading-relaxed text-slate-600">
              Many courses on {BRAND.name} are completely free. A free course costs
              nothing to enroll in and nothing afterwards — free forever, with full
              access to its lessons and progress tracking, just like a paid course.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">
              <li className="flex items-start gap-2">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                Enroll instantly — no payment step at all.
              </li>
              <li className="flex items-start gap-2">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                Full lesson access and progress tracking.
              </li>
              <li className="flex items-start gap-2">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                Certificate on completion, same as paid courses.
              </li>
            </ul>
          </Card>

          <Card className="p-6 sm:p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
              <CreditCard className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-2xl font-bold text-slate-900">Paid courses</h2>
            <p className="mt-3 leading-relaxed text-slate-600">
              Some courses have a price, set by the instructor who created the
              course. Each paid course is priced individually and paid for once —
              there is no monthly subscription and no bundle you are forced to buy.
              The price is shown on the course page before you enroll.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">
              <li className="flex items-start gap-2">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
                One-time payment per course — pay once, keep access to the course.
              </li>
              <li className="flex items-start gap-2">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
                The price is set by the instructor, so it varies from course to course.
              </li>
              <li className="flex items-start gap-2">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
                No subscription is charged and no card is stored on this site.
              </li>
            </ul>
          </Card>
        </div>

        <Card className="mt-6 p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-violet-600" />
            <div>
              <h2 className="text-xl font-bold text-slate-900">How payment works</h2>
              <p className="mt-2 leading-relaxed text-slate-600">
                There is no payment gateway connected to the academy yet, so no
                payment is taken online and there is no checkout page. When you
                enroll in a paid course, your enrollment is recorded with the
                payment status &ldquo;pending&rdquo;. An admin will then contact
                you with the payment details and will verify your payment manually
                before your enrollment is confirmed. Please do not send any payment
                until the admin contacts you.
              </p>
              <p className="mt-3 leading-relaxed text-slate-600">
                Because payment is handled manually, we cannot show a fixed list of
                payment methods here — the admin will confirm the accepted methods
                when they contact you.
              </p>
            </div>
          </div>
        </Card>

        <Card className="mt-6 p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-6 w-6 shrink-0 text-blue-600" />
            <div>
              <h2 className="text-xl font-bold text-slate-900">What you get with every course</h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                <li className="flex items-start gap-2">
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  Lessons organised into sections — video, PDF and text.
                </li>
                <li className="flex items-start gap-2">
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  Progress saved lesson by lesson, so you can continue where you left off.
                </li>
                <li className="flex items-start gap-2">
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  A certificate when you complete the course.
                </li>
              </ul>
            </div>
          </div>
        </Card>

        <div className="mt-10 text-center">
          <Link
            to="/courses"
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-700"
          >
            <BookOpen className="h-4 w-4" />
            Browse courses and prices
          </Link>
          <p className="mt-4 text-sm text-slate-500">
            Questions about pricing?{' '}
            <Link to="/contact" className="font-semibold text-violet-700 hover:underline">
              Contact us
            </Link>
            .
          </p>
        </div>
      </section>
    </PublicLayout>
  )
}
