import Link from 'next/link';
import { EVENT_CONFIG } from '@/config/event';

export default function RegistrationClosed() {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900 sm:py-20">
      <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-10">
        <p className="text-sm font-semibold text-blue-700">PRIDE Industri 2026</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">Pendaftaran Ditutup</h1>
        <p className="mt-4 leading-relaxed text-slate-600">{EVENT_CONFIG.registration.closedMessage}</p>
        <Link href="/" className="mt-7 inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800">Kembali ke Beranda</Link>
      </section>
    </div>
  );
}
