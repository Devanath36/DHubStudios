import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  FolderKanban,
  Kanban,
  Lightbulb,
} from 'lucide-react';
import { DHubLogo } from './DHubLogo';
import { FooterCopyright } from './FooterCopyright';
import { FuturisticBackdrop } from './FuturisticBackdrop';
import { PWAInstallButton } from './PWAInstallButton';

interface WelcomeScreenProps {
  onGetStarted: () => void;
  withBackdrop?: boolean;
}

const FEATURE_CARDS = [
  {
    title: 'Projects',
    description: 'Organize and manage your projects.',
    icon: FolderKanban,
    iconBg: 'bg-blue-50 dark:bg-blue-950/50 border-blue-200/80 dark:border-blue-800/70',
    iconTint: 'text-blue-600 dark:text-blue-400',
    delayMs: 120,
  },
  {
    title: 'Ideas',
    description: 'Capture and develop your ideas.',
    icon: Lightbulb,
    iconBg: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70',
    iconTint: 'text-amber-600 dark:text-amber-400',
    delayMs: 190,
  },
  {
    title: 'Workflow Board',
    description: 'Track your progress.',
    icon: Kanban,
    iconBg: 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/80 dark:border-indigo-800/70',
    iconTint: 'text-indigo-600 dark:text-indigo-400',
    delayMs: 260,
  },
  {
    title: 'Timeline & Calendar',
    description: 'Plan schedules and deadlines.',
    icon: CalendarDays,
    iconBg: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70',
    iconTint: 'text-rose-600 dark:text-rose-400',
    delayMs: 330,
  },
];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onGetStarted,
  withBackdrop = true,
}) => {
  const [exiting, setExiting] = useState(false);

  const handleContinue = () => {
    if (exiting) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      onGetStarted();
      return;
    }
    setExiting(true);
    window.setTimeout(() => {
      onGetStarted();
    }, 200);
  };

  return (
    <div
      className={`min-h-[100dvh] w-full flex flex-col relative overflow-x-clip text-slate-900 dark:text-slate-100 transition-all duration-200 ${
        exiting ? 'opacity-0 -translate-y-1.5' : 'opacity-100 translate-y-0'
      }`}
    >
      {withBackdrop && <FuturisticBackdrop variant="adaptive" />}

      {/* Compact App Top Utility Bar */}
      <header className="relative z-10 w-full px-3.5 sm:px-8 h-10 sm:h-12 flex items-center justify-between gap-2 shrink-0 max-w-6xl mx-auto">
        <DHubLogo size="sm" showWordmark />
        <PWAInstallButton variant="compact" />
      </header>

      {/* Main Welcome Stage */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-3 sm:px-6 lg:px-8 pt-1 pb-4 sm:pt-2 sm:pb-6">
        <div className="w-full max-w-xl md:max-w-2xl mx-auto flex flex-col items-center text-center gap-2 sm:gap-3.5 lg:gap-4">
          {/* D Hub Logo + Hero Typography */}
          <div className="flex flex-col items-center gap-1 sm:gap-2 motion-safe:animate-[dhubSplashFade_420ms_cubic-bezier(0.16,1,0.3,1)_both]">
            <div className="relative p-0.5 sm:p-1 rounded-2xl bg-gradient-to-br from-rose-500/25 via-purple-500/20 via-blue-500/20 to-amber-400/25 shadow-[0_10px_28px_rgba(37,99,235,0.18)]">
              <DHubLogo
                size="lg"
                iconClassName="w-9 h-9 sm:w-12 sm:h-12 lg:w-14 lg:h-14"
              />
            </div>

            <div className="space-y-0.5 sm:space-y-1 max-w-lg">
              <h1 className="text-lg sm:text-3xl lg:text-[2rem] font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance]">
                Welcome to D Hub Studios
              </h1>
              <p className="text-[11px] sm:text-xs italic font-medium text-slate-500 dark:text-slate-400">
                A Nexora Labs Creation
              </p>
              <p className="text-[11px] sm:text-sm lg:text-[15px] text-slate-600 dark:text-slate-400 leading-tight sm:leading-snug max-w-md mx-auto">
                <span className="font-semibold text-slate-800 dark:text-slate-200">Plan. Build. Innovate.</span>{' '}
                Your digital workspace for projects, ideas, and structured development.
              </p>
            </div>
          </div>

          {/* 4 Animated Feature Cards in a Compact 2x2 Grid */}
          <section
            aria-label="Workspace features"
            className="w-full grid grid-cols-2 gap-1.5 sm:gap-3 text-left"
          >
            {FEATURE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  style={{ animationDelay: `${card.delayMs}ms` }}
                  className="group relative bg-white/88 dark:bg-slate-900/85 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl sm:rounded-2xl p-2 sm:p-3 lg:p-3.5 shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:shadow-none transition-all duration-200 hover:-translate-y-0.5 motion-safe:animate-[dhubCardRise_480ms_cubic-bezier(0.16,1,0.3,1)_both]"
                >
                  <div className="flex items-center gap-1.5 sm:gap-2.5 mb-0.5 sm:mb-1">
                    <div
                      className={`w-6 h-6 sm:w-8 sm:h-8 rounded-lg border flex items-center justify-center shrink-0 ${card.iconBg}`}
                    >
                      <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${card.iconTint}`} />
                    </div>
                    <h2 className="text-xs sm:text-sm lg:text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                      {card.title}
                    </h2>
                  </div>
                  <p className="text-[10.5px] sm:text-xs lg:text-[13px] text-slate-600 dark:text-slate-400 leading-tight sm:leading-snug">
                    {card.description}
                  </p>
                </div>
              );
            })}
          </section>

          {/* Primary Get Started Action */}
          <div
            style={{ animationDelay: '380ms' }}
            className="flex flex-col items-center gap-1 sm:gap-1.5 w-full sm:w-auto motion-safe:animate-[dhubCardRise_480ms_cubic-bezier(0.16,1,0.3,1)_both]"
          >
            <button
              type="button"
              onClick={handleContinue}
              className="w-full max-w-[240px] sm:w-auto sm:min-w-[220px] inline-flex items-center justify-center gap-2 px-6 min-h-[38px] sm:min-h-[44px] text-xs sm:text-sm lg:text-[15px] font-semibold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 shadow-[0_10px_28px_rgba(79,70,229,0.34)] active:scale-[0.985] rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <p className="text-[10.5px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 tracking-wide">
              Innovation • Technology • Development
            </p>
          </div>
        </div>
      </main>

      {/* Separate Footer Section */}
      <FooterCopyright variant="glass" compact />
    </div>
  );
};
