import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, GraduationCap, Phone, Mail, MapPin, Clock } from 'lucide-react';
import { ContentPage, PageHero, Callout } from '../../components/public/index.jsx';
import { PageLoader } from '../../components/ui/index.jsx';
import { UNIVERSITY } from '../../utils/constants.js';

export function About() {
  return <ContentPage pageKey="about" eyebrow="About Us" fallbackTitle="About WBBVET University" />;
}

export function History() {
  return <ContentPage pageKey="history" eyebrow="About Us" fallbackTitle="University History" />;
}

export function VisionMission() {
  return <ContentPage pageKey="vision-mission" eyebrow="About Us" fallbackTitle="Vision & Mission" />;
}

export function Admissions() {
  return (
    <ContentPage pageKey="admission" eyebrow="Admissions 2026–27" fallbackTitle="Admission Information">
      <div className="mt-10 flex flex-wrap gap-3">
        <Link to="/courses" className="btn-primary"><BookOpen className="h-4 w-4" />Browse Courses</Link>
        <Link to="/centres" className="btn-outline">Find a Study Centre <ArrowRight className="h-4 w-4" /></Link>
        <Link to="/downloads" className="btn-outline">Download Forms</Link>
      </div>
    </ContentPage>
  );
}

export function Examinations() {
  return (
    <ContentPage pageKey="examination" eyebrow="Examination" fallbackTitle="Examination Information">
      <div className="mt-10 flex flex-wrap gap-3">
        <Link to="/results" className="btn-primary">Check Examination Result <ArrowRight className="h-4 w-4" /></Link>
        <Link to="/verify-result" className="btn-outline">Verify a Marksheet</Link>
        <Link to="/academic-calendar" className="btn-outline">Academic Calendar</Link>
      </div>
    </ContentPage>
  );
}

export function Contact() {
  return (
    <ContentPage pageKey="contact" eyebrow="Get in touch" fallbackTitle="Contact Us">
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {[
          { icon: MapPin, title: 'Campus Address', lines: ['NH-12 (Old NH-34)', 'Dist. Murshidabad, West Bengal', 'Pin-742165'] },
          { icon: Phone, title: 'Phone', lines: ['+91 3482 000 000', 'Admissions: +91 3482 000 001', 'Examinations: +91 3482 000 002'] },
          { icon: Mail, title: 'Email', lines: ['info@wbbvet.ac.in', 'admissions@wbbvet.ac.in', 'examinations@wbbvet.ac.in'] },
          { icon: Clock, title: 'Office Hours', lines: ['Monday – Saturday', '10:00 AM – 5:00 PM', 'Closed on University holidays'] },
        ].map(({ icon: Icon, title, lines }) => (
          <div key={title} className="card p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><Icon className="h-5 w-5" /></span>
            <h3 className="mt-3 font-display text-lg font-bold text-ink">{title}</h3>
            <div className="mt-1.5 space-y-0.5 text-sm text-ink-light">
              {lines.map((l) => <p key={l}>{l}</p>)}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6">
        <Callout title="Looking for a study centre near you?">
          Admission enquiries are handled by affiliated study centres. Visit the{' '}
          <Link to="/centres" className="link-underline">Affiliated Study Centres</Link> page to find contact details for a centre in your district.
        </Callout>
      </div>
      <div className="mt-8 rounded-xl border border-line bg-cream-100 p-5 text-sm text-ink-light">
        <p className="font-semibold text-ink">{UNIVERSITY.name}</p>
        <p className="mt-0.5">{UNIVERSITY.boardName}</p>
        <p className="mt-0.5">{UNIVERSITY.address}</p>
      </div>
    </ContentPage>
  );
}

export function NotFound() {
  return (
    <>
      <PageHero eyebrow="Error 404" title="Page not found" subtitle="The page you are looking for does not exist or may have been moved." />
      <div className="container-page flex flex-col items-center py-16 text-center">
        <GraduationCap className="h-10 w-10 text-maroon-700" />
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary">Back to Home</Link>
          <Link to="/notices" className="btn-outline">View Notices</Link>
          <Link to="/contact" className="btn-outline">Contact Us</Link>
        </div>
      </div>
    </>
  );
}

export { PageLoader };
