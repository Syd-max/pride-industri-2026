'use client';

import { useState, useEffect, useRef, useContext } from 'react';
import { SmoothScrollContext } from '@/components/SmoothScrolling';
import Link from 'next/link';
import Image from 'next/image';
import { EVENT_CONFIG } from '@/config/event';

const NAV_LINKS = [
  { label: 'Tentang', href: '#about' },
  { label: 'Program', href: '#program' },
  { label: 'Kompetisi', href: '#competitions' },
  { label: 'Lokasi', href: '#location' },
  { label: 'FAQ', href: '#faq' },
  { label: 'Partner', href: '#partners' },
];

const REGISTRATION_LINKS = [
  {
    label: 'Daftar Video',
    mobileLabel: 'Video',
    href: '/competition/video-lokal',
    color: 'blue',
  },
  {
    label: 'Daftar Desain',
    mobileLabel: 'Desain',
    href: '/competition/desain-kemasan',
    color: 'emerald',
  },
] as const;

// Follow the configured opening time for attendance.
const CHECK_IN_VISIBLE_AT = EVENT_CONFIG.checkin.windowStart.getTime();

export default function Navbar() {
  const smoothScroll = useContext(SmoothScrollContext);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [checkInAvailable, setCheckInAvailable] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let lastScrolled = false;
    let ticking = false;
    let rafId: number | null = null;

    const onScroll = () => {
      if (!ticking) {
        rafId = window.requestAnimationFrame(() => {
          const isScrolled = window.scrollY > 20;
          if (isScrolled !== lastScrolled) {
            lastScrolled = isScrolled;
            setScrolled(isScrolled);
          }
          ticking = false;
          rafId = null;
        });
        ticking = true;
      }
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    let timerId: number | undefined;

    const updateCheckInAvailability = () => {
      const remaining = CHECK_IN_VISIBLE_AT - Date.now();
      if (remaining <= 0) {
        setCheckInAvailable(true);
        return;
      }

      timerId = window.setTimeout(
        updateCheckInAvailability,
        Math.min(remaining, 2_147_483_647),
      );
    };

    updateCheckInAvailability();
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, []);

  // Close menu on outside click (excluding the toggle button)
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        buttonRef.current &&
        !buttonRef.current.contains(target)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  // Prevent body scroll when menu open
  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  const handleNavClick = (href: string) => {
    setMenuOpen(false);
    if (href.startsWith('#')) {
      setTimeout(() => {
        const el = document.querySelector(href);
        if (!el) return;
        if (smoothScroll?.current) smoothScroll.current.scrollTo(el);
        else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  return (
    <>
      <header
        role="banner"
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'bg-white/95 backdrop-blur-md shadow-sm border-b border-slate-200 py-3'
            : 'bg-slate-950/40 backdrop-blur-md border-b border-white/10 py-3.5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          {/* Logo & Brand Identity (Gambar 2: HD Pop-Art PRIDE INDUSTRI Title) */}
          <Link
            href="/"
            aria-label="PRIDE Industri 2026 - Beranda"
            className="flex items-center group text-decoration-none min-w-0"
          >
            <div
              className={`relative h-9 sm:h-10 md:h-12 w-36 sm:w-44 md:w-52 transition-all duration-200 group-hover:scale-105 shrink-0 ${
                scrolled
                  ? 'filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.2)]'
                  : 'filter drop-shadow-[0_0_14px_rgba(255,255,255,0.25)] drop-shadow-[0_3px_10px_rgba(0,0,0,0.7)]'
              }`}
            >
              <Image
                src="/LOGO_PRIDE_TITLE.png"
                alt="PRIDE Industri 2026"
                fill
                style={{ objectFit: 'contain', objectPosition: 'left' }}
                sizes="(max-width: 640px) 150px, (max-width: 768px) 180px, 210px"
                priority
                className="object-contain object-left"
              />
            </div>
          </Link>

          {/* Desktop Navigation & Action */}
          <div className="hidden lg:flex items-center gap-6 lg:gap-8">
            <nav
              aria-label="Navigasi utama"
              className="flex items-center gap-6 lg:gap-7"
            >
              {NAV_LINKS.map((link) => (
                <button
                  key={link.href}
                  onClick={() => handleNavClick(link.href)}
                  className={`text-sm font-semibold transition-colors cursor-pointer py-1.5 px-1 border-b-2 border-transparent ${
                    scrolled
                      ? 'text-slate-700 hover:text-blue-600 hover:border-blue-600'
                      : 'text-slate-200 hover:text-amber-300 hover:border-amber-300'
                  }`}
                >
                  {link.label}
                </button>
              ))}
            </nav>

            {/* Vertical Divider */}
            <div
              className={`w-px h-5 ${
                scrolled ? 'bg-slate-300' : 'bg-white/25'
              }`}
            />

            {/* Registration CTAs become check-in access when attendance opens. */}
            {!EVENT_CONFIG.registration.isOpen ? (
              <span className={`text-xs font-semibold ${scrolled ? 'text-slate-500' : 'text-white/80'}`}>Pendaftaran Ditutup</span>
            ) : checkInAvailable ? (
              <Link
                href="/check-in"
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-full transition-all hover:-translate-y-0.5 shadow-sm ${
                  scrolled
                    ? 'text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300'
                    : 'text-white bg-white/20 hover:bg-white/30 border border-white/30 backdrop-blur-md'
                }`}
              >
                <svg className={`w-4 h-4 ${scrolled ? 'text-blue-600' : 'text-emerald-300'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
                <span>Scan Barcode</span>
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                {REGISTRATION_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white rounded-full transition-all hover:-translate-y-0.5 shadow-sm border ${
                      link.color === 'blue'
                        ? 'bg-blue-600 hover:bg-blue-500 border-blue-400/60'
                        : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400/60'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-white/90" />
                    <span>{link.label}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Registration choices stay visible on mobile without opening the drawer. */}
          <div className="lg:hidden ml-auto flex items-center gap-1.5">
            {!EVENT_CONFIG.registration.isOpen ? (
              <span className={`whitespace-nowrap text-[10px] font-semibold ${scrolled ? 'text-slate-500' : 'text-white/80'}`} title="Pendaftaran Ditutup"><span className="hidden min-[390px]:inline">Pendaftaran </span>Ditutup</span>
            ) : checkInAvailable ? (
              <Link
                href="/check-in"
                aria-label="Scan Barcode Check-In"
                className={`h-9 px-2.5 min-[390px]:px-3 rounded-xl border flex items-center gap-1.5 text-[10px] font-bold transition-colors ${
                  scrolled
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white/15 border-white/25 text-white backdrop-blur-md'
                }`}
              >
                <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4h5v5H4zM15 4h5v5h-5zM4 15h5v5H4zM15 15h2v2h-2zM19 15h1v5h-5v-1" />
                </svg>
                <span className="hidden min-[390px]:inline">Check-In</span>
              </Link>
            ) : (
              REGISTRATION_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-label={link.label}
                  className={`h-9 px-2 min-[390px]:px-2.5 rounded-xl flex items-center gap-1 text-[10px] font-bold text-white shadow-sm transition-colors ${
                    link.color === 'blue'
                      ? 'bg-blue-600 hover:bg-blue-500'
                      : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {link.color === 'blue' ? (
                    <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.6-2.3A1 1 0 0121 8.6v6.8a1 1 0 01-1.4.9L15 14M4 6h9a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2z" />
                    </svg>
                  ) : (
                    <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 16V8l-9-5-9 5v8l9 5 9-5zM3.3 7.7L12 13l8.7-5.3M12 13v8" />
                    </svg>
                  )}
                  <span className="hidden min-[390px]:inline">{link.mobileLabel}</span>
                </Link>
              ))
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            ref={buttonRef}
            type="button"
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`lg:hidden w-10 h-10 flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl border transition-colors cursor-pointer ${
              scrolled
                ? 'border-slate-200 text-slate-700 hover:bg-slate-50'
                : 'border-white/20 text-white hover:bg-white/10'
            }`}
          >
            <span
              className={`w-5 h-0.5 transition-transform duration-200 ${
                scrolled ? 'bg-slate-800' : 'bg-white'
              } ${menuOpen ? 'rotate-45 translate-y-2' : ''}`}
            />
            <span
              className={`w-5 h-0.5 transition-opacity duration-200 ${
                scrolled ? 'bg-slate-800' : 'bg-white'
              } ${menuOpen ? 'opacity-0' : 'opacity-100'}`}
            />
            <span
              className={`w-5 h-0.5 transition-transform duration-200 ${
                scrolled ? 'bg-slate-800' : 'bg-white'
              } ${menuOpen ? '-rotate-45 -translate-y-2' : ''}`}
            />
          </button>
        </div>
      </header>

      {/* Mobile Drawer Menu (Elegant, Creative, Anti-AI-Slop) */}
      <div
        id="mobile-menu"
        ref={menuRef}
        aria-hidden={!menuOpen}
        className={`fixed inset-x-0 top-[60px] sm:top-[68px] bottom-0 z-40 bg-white/98 backdrop-blur-2xl transition-all duration-300 lg:hidden flex flex-col justify-between p-5 sm:p-6 overflow-y-auto overscroll-contain max-h-[calc(100dvh-60px)] shadow-2xl ${
          menuOpen ? 'opacity-100 pointer-events-auto translate-y-0' : 'opacity-0 pointer-events-none -translate-y-2'
        }`}
      >
        <div className="space-y-4">
          {/* Navigation Links with Clean Typography */}
          <div className="space-y-1">
            {NAV_LINKS.map((link, idx) => (
              <button
                key={link.href}
                type="button"
                onClick={() => handleNavClick(link.href)}
                className="w-full text-left min-h-[46px] py-2.5 px-3.5 rounded-xl text-base font-bold text-slate-800 hover:bg-slate-50 hover:text-blue-600 active:bg-slate-100 transition-all flex items-center justify-between cursor-pointer group"
              >
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-mono font-bold text-slate-400 group-hover:text-blue-600">
                    {`0${idx + 1}`}
                  </span>
                  <span>{link.label}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Drawer Actions */}
        <div className="space-y-3 pt-4 border-t border-slate-100">
          {!EVENT_CONFIG.registration.isOpen ? (
            <p className="text-center text-sm font-semibold text-slate-500">Pendaftaran Ditutup</p>
          ) : checkInAvailable ? (
            <Link
              href="/check-in"
              onClick={() => setMenuOpen(false)}
              className="w-full min-h-[46px] py-3 px-4 text-center text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 active:scale-[0.98] rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all"
            >
              <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
              </svg>
              <span>Scan Barcode Check-In</span>
            </Link>
          ) : (
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
              {REGISTRATION_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className={`min-h-[46px] py-3 px-4 text-center text-xs sm:text-sm font-bold text-white active:scale-[0.98] rounded-xl flex items-center justify-center shadow-sm transition-all ${
                    link.color === 'blue'
                      ? 'bg-blue-600 hover:bg-blue-500'
                      : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          )}

          <div className="text-center text-[11px] text-slate-400">
            {EVENT_CONFIG.venue.name} · {EVENT_CONFIG.venue.city}
          </div>
        </div>
      </div>
    </>
  );
}
