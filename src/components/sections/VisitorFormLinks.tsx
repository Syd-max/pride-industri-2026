import Link from 'next/link';
import { EVENT_CONFIG } from '@/config/event';
import { ChefHatIcon, SewingMachineIcon } from '@/components/ui/CompetitionWelcomeBanner';
import './visitor-form-links.css';

export default function VisitorFormLinks() {
  if (!EVENT_CONFIG.registration.isOpen) {
    return <section id="visitor-forms" className="px-4 py-5 text-center text-sm text-slate-600">Pendaftaran visitor telah ditutup.</section>;
  }
  return (
    <section id="visitor-forms" aria-label="Form visitor PRIDE Industri 2026" className="visitor-form-links">
      <div className="visitor-form-links-grid">
        <Link href="/visitor-booth" className="visitor-form-card visitor-form-card-booth">
          <span className="visitor-form-card-content">
            <span className="visitor-form-card-title">Visitor Booth</span>
            <span className="visitor-form-card-action">Isi Form</span>
          </span>
          <span aria-hidden="true" className="visitor-form-card-art"><SewingMachineIcon /></span>
        </Link>
        <Link href="/visitor-umum" className="visitor-form-card visitor-form-card-umum">
          <span className="visitor-form-card-content">
            <span className="visitor-form-card-title">Visitor Umum</span>
            <span className="visitor-form-card-action">Isi Form</span>
          </span>
          <span aria-hidden="true" className="visitor-form-card-art"><ChefHatIcon /></span>
        </Link>
      </div>
    </section>
  );
}
